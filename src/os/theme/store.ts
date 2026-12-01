/**
 * Persistence and resolution for ThemeDoc v2.
 *
 * Three layers: the OS document, an optional per-surface (user) override, and
 * an optional per-app override. Resolution is OS -> user -> app, so the most
 * specific layer wins and a cleared layer falls back to the one beneath it.
 *
 * Writes are mirrored into Settings v1 (`settingsFromTheme`) so the legacy
 * settings and the theme document cannot disagree after a theme write. Settings
 * changed from the existing screens are fed back through `themeFromSettings`
 * by the hook, which closes the other direction.
 *
 * Persistence rules, from §6.4 of `docs/ux-os-plan.md`:
 *   - a valid stored document is used untouched, unknown fields included;
 *   - a missing document is derived from settings and saved once;
 *   - an invalid document is left untouched in storage, derived in memory, and
 *     reported through `problems` so a bad write can never blank the launcher.
 */
import type { ThemeDoc } from '../contracts/documents'
import type { StorageDriver } from '../contracts/persist'
import { clearDocument, readDocument, writeDocument } from '../persist/documentStore'
import { themeDefaults, validateTheme } from '../schema/theme'
import { themeFromSettings } from './migrate'
import type { Settings, Surface } from '../types'

export type AppThemeScope = `app:${string}`
export type ThemeScope = 'global' | Surface | AppThemeScope

/** The cascade order, least specific first. */
export type ThemeLayer = 'os' | 'user' | 'app'
export const THEME_LAYERS: readonly ThemeLayer[] = ['os', 'user', 'app']

export const THEME_KEYS: Record<'global' | Surface, string> = {
  global: 'lumen.theme.v1',
  cover: 'lumen.theme.cover.v1',
  main: 'lumen.theme.main.v1',
}

/** Every app override is listed here so a reload knows which keys to read. */
export const APP_THEME_INDEX = 'lumen.theme.apps.v1'

export function appScope(appId: string): AppThemeScope {
  return `app:${appId}`
}

export function isAppScope(scope: ThemeScope): scope is AppThemeScope {
  return scope.startsWith('app:')
}

export function appIdFromScope(scope: AppThemeScope): string {
  return scope.slice('app:'.length)
}

export function appThemeKey(appId: string): string {
  return `lumen.theme.app.${encodeURIComponent(appId)}.v1`
}

/** Each surface owns a Settings v1 key; cross-scope writes mirror into them. */
export const SETTINGS_KEYS: Record<Surface, string> = {
  cover: 'lumen.settings.v1',
  main: 'lumen.settings.main.v1',
}

/**
 * Marks the one-time adoption of layout tokens that existed in Settings before
 * they were bound to the theme document. Without this, a stored document's
 * untouched default would overwrite the layout the user has actually seen.
 */
export const THEME_LAYOUT_BINDING = 'lumen.theme.layout.v1'

export interface ThemeStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface ThemeState {
  global: ThemeDoc
  overrides: Partial<Record<Surface, ThemeDoc>>
  /** Per-app documents, keyed by app id; each is a complete resolved doc. */
  apps: Record<string, ThemeDoc>
  /** Stored documents that failed validation; their bytes are left untouched. */
  problems: string[]
}

/** A partial document: nested objects merge, arrays and scalars replace. */
export type ThemePatch = { [K in keyof ThemeDoc]?: unknown }

export function memoryThemeStorage(): ThemeStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function deepMerge(base: unknown, patch: unknown): unknown {
  if (patch === undefined) return base
  if (!isRecord(base) || !isRecord(patch)) return patch
  const out: Record<string, unknown> = { ...base }
  for (const [key, value] of Object.entries(patch)) out[key] = deepMerge(base[key], value)
  return out
}

/** Merge a patch into a document without dropping untouched tokens. */
export function mergeTheme(base: ThemeDoc, patch: unknown): ThemeDoc {
  return deepMerge(base, patch) as ThemeDoc
}

function diffValue(base: unknown, next: unknown): unknown {
  if (isRecord(base) && isRecord(next)) {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(next)) {
      const value = diffValue(base[key], next[key])
      if (value !== undefined) out[key] = value
    }
    return Object.keys(out).length > 0 ? out : undefined
  }
  return JSON.stringify(base) === JSON.stringify(next) ? undefined : next
}

/**
 * The tokens that differ between two settings-derived documents. A Settings
 * edit is partial, so writing only this patch keeps authored tokens (a custom
 * radius, tracking, an imported material) that the edit did not mention.
 *
 * Radii are not a Settings field: `themeFromSettings` seeds them from corner,
 * but a corner edit must not overwrite a radius authored in Studio. Drop them
 * from the derived diff so the document stays authoritative for that token.
 */
export function themeDiff(base: ThemeDoc, next: ThemeDoc): ThemePatch {
  const patch = (diffValue(base, next) ?? {}) as ThemePatch
  if (isRecord(patch.geometry)) {
    delete patch.geometry.radii
    if (Object.keys(patch.geometry).length === 0) delete patch.geometry
  }
  return patch
}

/** The cascade: a surface override wins over the global document. */
export function cascadeTheme(global: ThemeDoc, override: ThemeDoc): ThemeDoc {
  return mergeTheme(global, override)
}

export interface AppearanceLayers {
  os: ThemeDoc
  user?: ThemeDoc
  app?: ThemeDoc
}

/** The three layers for one app on one surface, least specific first. */
export function appearanceLayers(state: ThemeState, surface?: Surface, appId?: string): AppearanceLayers {
  return {
    os: state.global,
    ...(surface && state.overrides[surface] ? { user: state.overrides[surface] } : {}),
    ...(appId && state.apps[appId] ? { app: state.apps[appId] } : {}),
  }
}

/** Merge OS -> user -> app; later layers win token by token. */
export function cascadeAppearance(layers: AppearanceLayers): ThemeDoc {
  let doc = layers.os
  if (layers.user) doc = mergeTheme(doc, layers.user)
  if (layers.app) doc = mergeTheme(doc, layers.app)
  return doc
}

/**
 * Resolve one scope. A surface stops at the user layer; an app scope also
 * applies that app's override, over the user layer of the surface it is on.
 */
export function resolveTheme(state: ThemeState, scope: ThemeScope, surface?: Surface): ThemeDoc {
  if (scope === 'global') return state.global
  if (isAppScope(scope)) {
    return cascadeAppearance(appearanceLayers(state, surface, appIdFromScope(scope)))
  }
  return cascadeAppearance(appearanceLayers(state, scope))
}

/*
 * Every theme document now travels through the shared document store: same keys
 * as before, same bare JSON on disk (so an existing install keeps reading), but
 * writes stage to a temporary key and keep a last-good copy, and a corrupt
 * value recovers instead of blanking the theme.
 */
const driverFor = (storage: ThemeStorage): StorageDriver => ({
  get: (key) => storage.getItem(key),
  set: (key, value) => storage.setItem(key, value),
  remove: (key) => storage.removeItem(key),
})

const THEME_DOCUMENT = { kind: 'theme', surface: 'cover', format: 'bare' } as const

function readTheme(storage: ThemeStorage, key: string) {
  return readDocument<ThemeDoc>({ ...THEME_DOCUMENT, key, driver: driverFor(storage), validate: validateTheme })
}

function writeTheme(storage: ThemeStorage, key: string, doc: ThemeDoc): void {
  const result = writeDocument({ ...THEME_DOCUMENT, key, driver: driverFor(storage), validate: validateTheme }, doc)
  if (!result.ok) throw new Error(`theme write refused: ${result.errors[0]}`)
}

function dropTheme(storage: ThemeStorage, key: string): void {
  clearDocument('theme', 'cover', driverFor(storage), key)
}

export function loadThemeState(storage: ThemeStorage, settings: Settings): ThemeState {
  const problems: string[] = []
  const storedGlobal = readTheme(storage, THEME_KEYS.global)
  let global: ThemeDoc
  if (storedGlobal.doc && storedGlobal.source !== 'last-good') {
    global = storedGlobal.doc
  } else if (storedGlobal.doc) {
    global = storedGlobal.doc
    problems.push(storedGlobal.problems[0] ?? `${THEME_KEYS.global}: recovered from last good copy`)
  } else {
    global = themeFromSettings(settings)
    // A missing document is saved once; an invalid one is derived in memory
    // only, so a bad write can never be silently replaced on disk.
    if (storedGlobal.source === 'empty') writeTheme(storage, THEME_KEYS.global, global)
    else problems.push(storedGlobal.problems[0] ?? `${THEME_KEYS.global}: invalid document`)
  }

  const overrides: Partial<Record<Surface, ThemeDoc>> = {}
  for (const scope of ['cover', 'main'] as const) {
    const entry = readTheme(storage, THEME_KEYS[scope])
    if (entry.doc) overrides[scope] = entry.doc
    if (entry.problems.length > 0) problems.push(entry.problems[0] as string)
  }

  const apps: Record<string, ThemeDoc> = {}
  let appIds: string[] = []
  try {
    const parsed = JSON.parse(storage.getItem(APP_THEME_INDEX) ?? 'null') as unknown
    if (Array.isArray(parsed)) appIds = parsed.filter((id): id is string => typeof id === 'string')
  } catch {
    appIds = []
  }
  for (const appId of appIds) {
    const entry = readTheme(storage, appThemeKey(appId))
    if (entry.doc) apps[appId] = entry.doc
    if (entry.problems.length > 0) problems.push(entry.problems[0] as string)
  }

  return { global, overrides, apps, problems }
}

function writeAppIndex(storage: ThemeStorage, apps: Record<string, ThemeDoc>): void {
  storage.setItem(APP_THEME_INDEX, JSON.stringify(Object.keys(apps).sort()))
}

export function writeThemeDoc(
  state: ThemeState,
  scope: ThemeScope,
  patch: ThemePatch | ThemeDoc,
  storage: ThemeStorage,
  surface?: Surface,
): ThemeState {
  const next = mergeTheme(resolveTheme(state, scope, surface), patch)
  const result = validateTheme(next)
  if (!result.ok) throw new Error(`theme rejected: ${result.errors[0]}`)
  if (isAppScope(scope)) {
    const appId = appIdFromScope(scope)
    writeTheme(storage, appThemeKey(appId), next)
    const apps = { ...state.apps, [appId]: next }
    writeAppIndex(storage, apps)
    return { ...state, apps }
  }
  writeTheme(storage, THEME_KEYS[scope], next)
  if (scope === 'global') return { ...state, global: next }
  return { ...state, overrides: { ...state.overrides, [scope]: next } }
}

/**
 * Reset one scope. A surface drops its override and inherits the global
 * document again; the global scope returns to the defaults for its mode and is
 * saved, so "reset" always lands on a complete, valid document.
 */
export function resetThemeState(
  state: ThemeState,
  scope: ThemeScope,
  storage: ThemeStorage,
  mode: Settings['theme'],
): ThemeState {
  if (isAppScope(scope)) {
    const appId = appIdFromScope(scope)
    if (!state.apps[appId]) return state
    dropTheme(storage, appThemeKey(appId))
    const apps = { ...state.apps }
    delete apps[appId]
    writeAppIndex(storage, apps)
    return { ...state, apps }
  }
  if (scope !== 'global') {
    if (!state.overrides[scope]) return state
    dropTheme(storage, THEME_KEYS[scope])
    const overrides = { ...state.overrides }
    delete overrides[scope]
    return { ...state, overrides }
  }
  const global = themeDefaults(mode)
  writeTheme(storage, THEME_KEYS.global, global)
  return { ...state, global }
}

const FONTS: readonly Settings['font'][] = ['sans', 'display', 'mono']
const CORNERS: readonly Settings['corner'][] = ['soft', 'round', 'square']

/**
 * Mirror a document onto the legacy Settings fields it replaced. The fallback
 * supplies values for optional tokens a stored document predates (currently
 * Home layout), so loading an older document never resets the live layout.
 */
export function settingsFromTheme(theme: ThemeDoc, fallback?: Partial<Settings>): Partial<Settings> {
  const font = theme.type.families.sans
  const corner = theme.geometry.corner
  const icon = typeof theme.icons === 'string' ? theme.icons : 'soft'
  return {
    theme: theme.mode,
    accent: theme.color.accent,
    accent2: theme.color.accentAlt,
    wallpaper: theme.wallpaper.id,
    ...(theme.wallpaper.custom ? { customWallpaper: theme.wallpaper.custom } : {}),
    wallDim: Math.round(theme.wallpaper.dim),
    font: FONTS.includes(font as Settings['font']) ? (font as Settings['font']) : 'sans',
    fontScale: theme.type.scale,
    corner: CORNERS.includes(corner as Settings['corner']) ? (corner as Settings['corner']) : 'soft',
    iconStyle: icon === 'pixel' ? 'pixel' : 'soft',
    gridCols: theme.principles.grid.cols <= 2 ? 2 : theme.principles.grid.cols === 3 ? 3 : 4,
    gridGap: theme.density === 'compact' ? 8 : Math.round(theme.spacing.gutter),
    iconSize: theme.layout?.iconSize ?? fallback?.iconSize ?? 'medium',
    iconShape: theme.layout?.iconShape ?? fallback?.iconShape ?? 'auto',
    appLabelScale: theme.layout?.appLabelScale ?? fallback?.appLabelScale ?? 1.4,
    appLabels: theme.layout?.appLabels ?? fallback?.appLabels ?? true,
    motion: !theme.motion.reduced && theme.motion.speed > 0,
    contrast: theme.principles.contrast === 'high' ? 'high' : 'standard',
    themePreset: 'custom',
  }
}

/**
 * The Settings a Home screen actually renders with: its own layout fields plus
 * every appearance token the document owns. Previews call this instead of
 * merging their own subset, so an artboard cannot drift from the shell.
 */
export function effectiveSettings(settings: Settings, theme: ThemeDoc): Settings {
  return {
    ...settings,
    ...settingsFromTheme(theme, settings),
    customWallpaper: theme.wallpaper.custom,
  }
}

/** The persisted Settings a surface's own OSProvider mounts with, if present. */
export function readSurfaceSettings(storage: ThemeStorage, surface: Surface): Partial<Settings> | null {
  const raw = storage.getItem(SETTINGS_KEYS[surface])
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw)
    return isRecord(parsed) ? (parsed as Partial<Settings>) : null
  } catch {
    return null
  }
}

/**
 * Adopt the live Settings grid once for documents written before the grid was
 * bound. Until this fix `principles.grid.cols` never reached Home, so its
 * stored value is a default rather than a choice. After this one migration the
 * document is authoritative again, like every other token.
 */
export function adoptLegacyLayout(
  state: ThemeState,
  storage: ThemeStorage,
  settings: Settings,
  surface: Surface,
): ThemeState {
  if (storage.getItem(THEME_LAYOUT_BINDING) !== null) return state
  storage.setItem(THEME_LAYOUT_BINDING, '1')
  if (resolveTheme(state, surface).principles.grid.cols === settings.gridCols) return state
  const scope: ThemeScope = state.overrides[surface] ? surface : 'global'
  return writeThemeDoc(state, scope, { principles: { grid: { cols: settings.gridCols } } }, storage)
}

/**
 * Mirror a theme-derived patch into another surface's settings key. Used when
 * Studio edits the other screen's override: that screen's React state is not
 * mounted here, but its persisted settings must still agree with its document.
 */
export function mirrorSurfaceSettings(
  storage: ThemeStorage,
  surface: Surface,
  patch: Partial<Settings>,
): void {
  const key = SETTINGS_KEYS[surface]
  const raw = storage.getItem(key)
  if (raw === null) {
    storage.setItem(key, JSON.stringify(patch))
    return
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    storage.setItem(key, JSON.stringify({ ...parsed, ...patch }))
  } catch {
    storage.setItem(key, JSON.stringify(patch))
  }
}

const sameColour = (a?: string, b?: string) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase()

/** True when the document and the legacy settings describe the same appearance. */
export function themeMatchesSettings(theme: ThemeDoc, settings: Settings): boolean {
  const patch = settingsFromTheme(theme, settings)
  return (
    patch.theme === settings.theme &&
    sameColour(patch.accent, settings.accent) &&
    sameColour(patch.accent2, settings.accent2) &&
    patch.wallpaper === settings.wallpaper &&
    (patch.customWallpaper ?? null) === (settings.customWallpaper ?? null) &&
    patch.wallDim === settings.wallDim &&
    patch.font === settings.font &&
    Math.abs((patch.fontScale ?? 1) - settings.fontScale) < 1e-6 &&
    patch.corner === settings.corner &&
    patch.iconStyle === settings.iconStyle &&
    patch.gridCols === settings.gridCols &&
    patch.gridGap === settings.gridGap &&
    patch.iconSize === settings.iconSize &&
    patch.iconShape === settings.iconShape &&
    Math.abs((patch.appLabelScale ?? 1.4) - settings.appLabelScale) < 1e-6 &&
    patch.appLabels === settings.appLabels &&
    patch.motion === settings.motion &&
    patch.contrast === settings.contrast
  )
}
