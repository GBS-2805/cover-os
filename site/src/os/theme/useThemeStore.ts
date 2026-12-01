/**
 * React binding for the theme store. The document lives in state, so a write
 * updates the shell on the next render; both persistence keys and the legacy
 * Settings object are kept in step in the same turn.
 *
 * The two directions are reconciled by comparison rather than by events:
 *   - when the document stops matching settings, the document is mirrored into
 *     settings (a theme write);
 *   - when settings stop matching the document, the document is re-derived from
 *     settings (an edit from the existing Settings screens).
 * Because each derivation is the fixed point of the other mapping, the two
 * effects settle after at most one extra pass and never oscillate.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ThemeDoc } from '../contracts/documents'
import type { Settings, Surface } from '../types'
import { themeFromSettings } from './migrate'
import {
  THEME_KEYS,
  adoptLegacyLayout,
  isAppScope,
  loadThemeState,
  memoryThemeStorage,
  mirrorSurfaceSettings,
  readSurfaceSettings,
  resetThemeState,
  resolveTheme,
  settingsFromTheme,
  themeDiff,
  themeMatchesSettings,
  writeThemeDoc,
  type ThemePatch,
  type ThemeScope,
  type ThemeState,
  type ThemeStorage,
} from './store'

export interface ThemeStoreHandle {
  theme: ThemeDoc
  setTheme: (patch: ThemePatch | ThemeDoc, scope?: ThemeScope) => ThemeDoc
  resetTheme: (scope?: ThemeScope) => ThemeDoc
  resolve: (scope: ThemeScope) => ThemeDoc
  /** Resolve the OS -> user -> app cascade for one app. */
  themeForApp: (appId: string) => ThemeDoc
  problems: string[]
  /** Surfaces that currently own a document instead of inheriting global. */
  overrides: Surface[]
  /** App ids that currently own a document instead of inheriting user/OS. */
  appOverrides: string[]
}

export function useThemeStore(
  surface: Surface,
  settings: Settings,
  update: (patch: Partial<Settings>) => void,
): ThemeStoreHandle {
  const storage = useMemo<ThemeStorage>(
    () => (typeof window === 'undefined' ? memoryThemeStorage() : window.localStorage),
    [],
  )
  const [state, setState] = useState<ThemeState>(() =>
    adoptLegacyLayout(loadThemeState(storage, settings), storage, settings, surface),
  )
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  /** The Settings snapshot the document was last reconciled with. */
  const syncedSettingsRef = useRef(settings)
  const stateRef = useRef(state)
  stateRef.current = state
  const theme = resolveTheme(state, surface)
  const themeRef = useRef(theme)
  themeRef.current = theme

  /* A stored document is authoritative over the settings it predates: mirror it
     once on load so the two agree. It must not run reactively, or a theme
     derived from one settings snapshot would overwrite edits made in the next.
     Explicit writes mirror in `setTheme` / `resetTheme` instead. */
  useEffect(() => {
    if (themeMatchesSettings(themeRef.current, settingsRef.current)) return
    const mirrored = settingsFromTheme(themeRef.current, settingsRef.current)
    /* The settings write is ours, not a later user edit: move the baseline
       with it so the Settings -> document effect does not echo it back. */
    syncedSettingsRef.current = { ...settingsRef.current, ...mirrored }
    update(mirrored)
    // Load-time reconciliation only: later settings edits are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* Settings -> document: the existing Appearance screens keep working. Only
     the tokens whose Settings values changed are written, so editing the grid
     cannot reset a radius or another token authored in Studio. The diff is
     computed even when the mapped fields currently agree, because optional
     tokens (Home layout) still need to be written into a document that
     predates them when the user edits one from Settings. */
  useEffect(() => {
    const patch = themeDiff(themeFromSettings(syncedSettingsRef.current), themeFromSettings(settings))
    syncedSettingsRef.current = settings
    if (Object.keys(patch).length === 0) return
    setState((prev) => writeThemeDoc(prev, surface, patch, storage))
  }, [settings, storage, surface])

  /** Mirror the edited scope into the settings key that owns it. An app layer
      has no Settings v1 key of its own: it overrides the resolved document and
      must never rewrite the user's surface settings. */
  const syncSettings = useCallback(
    (next: ThemeState, scope: ThemeScope) => {
      if (isAppScope(scope)) return
      if (scope === 'global' || scope === surface) {
        const resolved = resolveTheme(next, surface)
        if (!themeMatchesSettings(resolved, settingsRef.current)) {
          const mirrored = settingsFromTheme(resolved, settingsRef.current)
          /* This settings change was caused by a theme write or reset. Advance
             the reconciliation baseline so it is not mistaken for a legacy
             Settings edit and written back as a new surface override. */
          syncedSettingsRef.current = { ...settingsRef.current, ...mirrored }
          update(mirrored)
        }
        return
      }
      const stored = readSurfaceSettings(storage, scope)
      mirrorSurfaceSettings(storage, scope, settingsFromTheme(resolveTheme(next, scope), stored ?? undefined))
    },
    [surface, storage, update],
  )

  const setTheme = useCallback(
    (patch: ThemePatch | ThemeDoc, scope: ThemeScope = surface) => {
      const next = writeThemeDoc(stateRef.current, scope, patch, storage)
      stateRef.current = next
      setState(next)
      syncSettings(next, scope)
      return resolveTheme(next, surface)
    },
    [surface, storage, syncSettings],
  )

  const resetTheme = useCallback(
    (scope: ThemeScope = surface) => {
      const next = resetThemeState(stateRef.current, scope, storage, settingsRef.current.theme)
      stateRef.current = next
      setState(next)
      syncSettings(next, scope)
      return resolveTheme(next, surface)
    },
    [surface, storage, syncSettings],
  )

  const resolve = useCallback((scope: ThemeScope) => resolveTheme(stateRef.current, scope, surface), [surface])

  const themeForApp = useCallback(
    (appId: string) => resolveTheme(stateRef.current, `app:${appId}`, surface),
    [surface],
  )

  /* A small inspection surface for the browser harness and ad-hoc diagnosis. */
  useEffect(() => {
    const api = {
      get: () => resolveTheme(stateRef.current, surface),
      resolve,
      app: themeForApp,
      set: setTheme,
      reset: resetTheme,
      keys: THEME_KEYS,
    }
    const target = window as unknown as { __lumenTheme?: typeof api }
    target.__lumenTheme = api
    return () => {
      if (target.__lumenTheme === api) delete target.__lumenTheme
    }
  }, [resolve, resetTheme, setTheme, surface, themeForApp])

  return {
    theme,
    setTheme,
    resetTheme,
    resolve,
    themeForApp,
    problems: state.problems,
    overrides: Object.keys(state.overrides) as Surface[],
    appOverrides: Object.keys(state.apps),
  }
}
