/**
 * Phase 0 composition switch.
 *
 * One flag per surface, independent by design:
 *
 *   cover  →  lumen.compose.v1
 *   main   →  lumen.compose.main.v1
 *
 * Absent key reads as OFF; nothing is written until someone sets it, and the
 * flag is deliberately not part of `Settings` v1, so an existing settings
 * payload never migrates just to carry it. Rollback is removing the key (or
 * writing `off`); the shell then renders the legacy surface again.
 *
 * `composeEntry` is the one entry point the shell calls. A flag is honoured only
 * when something in this build paints that surface: a `CompositionRenderer`
 * that declares it, or a surface painter registered for it (the ported cover
 * face paints `lumen.cover.v1`, not a `LayoutDoc`). A surface with neither
 * resolves to an explicit fallback: the shell keeps its own painter and
 * Settings → Diagnostics & platform shows the flag, path, reason and painter. A
 * blank surface is never an accepted outcome, and `composeEntry` never names a
 * painter that does not paint the surface it reports on.
 *
 * `?legacy=1` is the shell's explicit rollback and wins over a stored flag. On
 * that alias the shell mounts the legacy screen, which paints the surface's
 * layout document itself when the flag is on; the cover face is not mounted, so
 * a flag-on cover must not report `cover-face` there.
 */
import type { CompositionRenderer } from './contracts/render'
import type { Surface } from './types'

export const COMPOSE_FLAGS = {
  cover: 'lumen.compose.v1',
  main: 'lumen.compose.main.v1',
} as const satisfies Record<Surface, string>

export type ComposeStatus = 'legacy' | 'fallback' | 'rendered' | 'not-loaded'

export interface ComposeState {
  surface: Surface
  key: string
  flag: boolean
  path: 'legacy' | 'compose'
  status: ComposeStatus
  reason: string
  renderer: string | null
  at: number | null
}

const ON_VALUES = new Set(['on', 'true', '1'])

let renderer: CompositionRenderer | null = null
let rendererId: string | null = null
const surfacePainters = new Map<Surface, string>()
const recorded = new Map<Surface, ComposeState>()

export function composeKey(surface: Surface): string {
  return COMPOSE_FLAGS[surface]
}

/** An absent or unreadable key is off; a stored value only opts in explicitly. */
export function readComposeFlag(surface: Surface): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = window.localStorage.getItem(composeKey(surface))
    if (raw == null) return false
    return ON_VALUES.has(raw.trim().replace(/^"|"$/g, '').toLowerCase())
  } catch {
    return false
  }
}

/**
 * The shell's explicit rollback, read from the URL it already owns.
 *
 * `OsRoot` and `composeEntry` read it here so the mode the shell renders and the
 * painter diagnostics report cannot diverge.
 */
export function legacyAliasActive(): boolean {
  if (typeof window === 'undefined') return false
  return isLegacyAlias(window.location?.search ?? '')
}

function isLegacyAlias(search: string): boolean {
  return new URLSearchParams(search).get('legacy') === '1'
}

/** The surface the shell mounts: the old launcher, the cover launcher, the cover editor, or Folio. */
export type SurfaceMode = 'legacy' | 'face' | 'editor' | 'editorial'

/** What the shell has been asked for: the rollback alias, and whether the cover's editor is open. */
export interface SurfaceChoice {
  legacy?: boolean
  editing?: boolean
}

/**
 * Which surface the shell paints.
 *
 * `?legacy=1` is the explicit rollback and wins on both surfaces. Without it the cover paints its
 * launcher by default (P5 step 7 — no `?compose=1` and no stored flag needed) and the editor is a
 * surface of its own, reached through the launcher's control; the inner display keeps the editorial
 * launcher. The stored compose flag no longer gates the cover; the alias is its rollback.
 */
export function surfaceMode(surface: Surface, choice: SurfaceChoice = {}): SurfaceMode {
  if (choice.legacy) return 'legacy'
  if (surface !== 'cover') return 'editorial'
  return choice.editing ? 'editor' : 'face'
}

/** Turn the surface on, or roll back by removing the key entirely. */
export function writeComposeFlag(surface: Surface, enabled: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (enabled) window.localStorage.setItem(composeKey(surface), 'on')
    else window.localStorage.removeItem(composeKey(surface))
  } catch {
    // Storage can be unavailable (private windows, quota); the flag stays off.
  }
}

/**
 * Phase 2 hands the composition renderer over here. The shell does not change:
 * the same entry point starts resolving `path: 'compose'` for the surfaces the
 * renderer declares. `id` is only used by diagnostics.
 */
export function registerCompositionRenderer(id: string, next: CompositionRenderer): void {
  renderer = next
  rendererId = id
}

/**
 * A painter that is not a `CompositionRenderer`.
 *
 * The ported cover face paints `lumen.cover.v1` rather than a `LayoutDoc`, so it
 * has no render function to register; it declares its surface here instead. The
 * cover is then reported as painted by the face, never by the layout renderer —
 * which paints the inner display and used to be credited for the cover.
 */
export function registerSurfacePainter(surface: Surface, id: string): void {
  surfacePainters.set(surface, id)
}

export function registeredRenderer(): string | null {
  return rendererId
}

function surfacesLabel(surfaces: readonly Surface[]): string {
  if (surfaces.length === 0) return 'no surface'
  return surfaces.map((surface) => `the ${surface} surface`).join(' and ')
}

/** The single documented entry point the shell calls for its own surface. */
export function composeEntry(surface: Surface): ComposeState {
  const key = composeKey(surface)
  const flag = readComposeFlag(surface)
  if (!flag) {
    return remember({
      surface,
      key,
      flag,
      path: 'legacy',
      status: 'legacy',
      reason: 'Flag is off; the legacy surface renders unchanged.',
      renderer: null,
      at: Date.now(),
    })
  }
  /* ?legacy=1 keeps the legacy screens, and a legacy screen paints the surface's
     layout document through the registered renderer however that renderer declares
     its own surfaces; the cover face is not mounted there. With no renderer the
     fallback below is the honest answer for the alias too. */
  if (legacyAliasActive() && renderer) {
    const face = surfacePainters.get(surface)
    return remember({
      surface,
      key,
      flag,
      path: 'compose',
      status: 'rendered',
      reason: `?legacy=1 keeps the legacy screen on this surface; it paints the layout document through ${rendererId}${face ? `, so ${face} is not mounted` : ''}.`,
      renderer: rendererId,
      at: Date.now(),
    })
  }
  const painter = surfacePainters.get(surface)
  if (painter) {
    return remember({
      surface,
      key,
      flag,
      path: 'compose',
      status: 'rendered',
      reason: rendererId
        ? `${painter} paints this surface from its own document; ${rendererId} paints ${surfacesLabel(renderer?.surfaces ?? [])}.`
        : `${painter} paints this surface from its own document.`,
      renderer: painter,
      at: Date.now(),
    })
  }
  if (!renderer) {
    return remember({
      surface,
      key,
      flag,
      path: 'compose',
      status: 'fallback',
      reason: 'No composition renderer is registered yet (Phase 2), so the shell keeps the surface it already paints.',
      renderer: null,
      at: Date.now(),
    })
  }
  if (renderer.surfaces.includes(surface)) {
    return remember({
      surface,
      key,
      flag,
      path: 'compose',
      status: 'rendered',
      reason: `Composition renderer ${rendererId} paints this surface.`,
      renderer: rendererId,
      at: Date.now(),
    })
  }
  return remember({
    surface,
    key,
    flag,
    path: 'compose',
    status: 'fallback',
    reason: `${rendererId} paints ${surfacesLabel(renderer.surfaces)} and does not declare ${surfacesLabel([surface])}, so no composition renderer paints it.`,
    renderer: null,
    at: Date.now(),
  })
}

/** Last evaluated state, or an honest "not opened in this window" reading. */
export function composeState(surface: Surface): ComposeState {
  const state = recorded.get(surface)
  if (state) return state
  const flag = readComposeFlag(surface)
  return {
    surface,
    key: composeKey(surface),
    flag,
    path: flag ? 'compose' : 'legacy',
    status: 'not-loaded',
    reason: flag
      ? 'Flag is on, but this surface has not been opened in this window.'
      : 'Flag is off; this surface has not been opened in this window.',
    renderer: null,
    at: null,
  }
}

export interface ComposeSnapshot {
  keys: Readonly<Record<Surface, string>>
  renderer: string | null
  /** The surfaces the registered renderer declares; empty when none is registered. */
  rendererSurfaces: readonly Surface[]
  surfaces: Readonly<Record<Surface, ComposeState>>
}

export function composeSnapshot(): ComposeSnapshot {
  return {
    keys: COMPOSE_FLAGS,
    renderer: rendererId,
    rendererSurfaces: renderer?.surfaces ?? [],
    surfaces: { cover: composeState('cover'), main: composeState('main') },
  }
}

function remember(state: ComposeState): ComposeState {
  recorded.set(state.surface, state)
  return state
}
