/**
 * Derive ThemeDoc v2 from the v1 `Settings` object, and decide whether a stored
 * document can be used as-is.
 *
 * The migration is non-destructive: it never rewrites `Settings`, and the first
 * run derives a document that renders visually identically to today's values
 * (§6.3 of `docs/ux-os-plan.md`). An invalid stored document is kept untouched by
 * the caller; this module simply reports why it could not be used.
 */
import type { ThemeDoc } from '../contracts/documents'
import { THEME_LIMITS, themeDefaults, validateTheme } from '../schema/theme'
import type { Settings } from '../types'

const RADII: Record<Settings['corner'], ThemeDoc['geometry']['radii']> = {
  soft: { tile: 30, card: 38, sheet: 46 },
  round: { tile: 46, card: 50, sheet: 58 },
  square: { tile: 14, card: 18, sheet: 26 },
}

const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min

/** The radii that belong to a corner style, shared with the preset documents. */
export function radiiFor(corner: Settings['corner']): ThemeDoc['geometry']['radii'] {
  return { ...RADII[corner] }
}

/** Seed a complete document from the legacy settings, preserving their look. */
export function themeFromSettings(settings: Settings): ThemeDoc {
  const theme = themeDefaults(settings.theme)
  const high = settings.contrast === 'high'

  theme.color.accent = settings.accent
  theme.color.accentAlt = settings.accent2
  if (high) {
    theme.color.line = theme.mode === 'dark' ? 'rgba(255, 255, 255, 0.28)' : 'rgba(20, 22, 30, 0.28)'
    theme.color.inkMuted = theme.mode === 'dark' ? '#C9CED8' : '#3F4550'
  }

  /* `font` selects the UI text family; display and mono stay available for roles. */
  theme.type.families.sans = settings.font
  theme.type.scale = clamp(settings.fontScale, THEME_LIMITS.scale.min, THEME_LIMITS.scale.max)

  theme.geometry.corner = settings.corner
  theme.geometry.radii = { ...RADII[settings.corner] }
  theme.geometry.ruleOpacity = high ? 0.2 : theme.mode === 'light' ? 0.16 : 0.12

  theme.density = settings.gridGap <= 9 ? 'compact' : 'airy'
  theme.spacing.gutter = clamp(settings.gridGap, THEME_LIMITS.gutter.min, THEME_LIMITS.gutter.max)
  theme.principles.contrast = settings.contrast
  theme.principles.grid.cols = settings.gridCols
  theme.principles.grid.gutter = theme.spacing.gutter

  theme.motion = { speed: settings.motion ? 1 : 0, spring: 'soft', reduced: !settings.motion }

  theme.icons = settings.iconStyle
  theme.layout = {
    iconSize: settings.iconSize,
    iconShape: settings.iconShape,
    appLabelScale: clamp(settings.appLabelScale, THEME_LIMITS.labelScale.min, THEME_LIMITS.labelScale.max),
    appLabels: settings.appLabels,
  }
  theme.wallpaper = {
    id: settings.wallpaper,
    dim: clamp(settings.wallDim, THEME_LIMITS.wallpaperDim.min, THEME_LIMITS.wallpaperDim.max),
    grain: 0,
    ...(settings.customWallpaper ? { custom: settings.customWallpaper } : {}),
  }

  return theme
}

export interface ThemeMigration {
  theme: ThemeDoc
  /** True when the value came from settings rather than a valid stored document. */
  migrated: boolean
  source: 'stored' | 'derived'
  /** The first validator error when a stored document was rejected. */
  error?: string
}

/**
 * Use a stored v2 document when it validates, otherwise derive one. Unknown
 * fields on a valid document survive untouched because it is returned as-is.
 */
export function migrateTheme(stored: unknown, settings: Settings): ThemeMigration {
  if (typeof stored === 'object' && stored !== null && !Array.isArray(stored)) {
    const result = validateTheme(stored)
    if (result.ok) return { theme: stored as ThemeDoc, migrated: false, source: 'stored' }
    return { theme: themeFromSettings(settings), migrated: true, source: 'derived', error: result.errors[0] }
  }
  return { theme: themeFromSettings(settings), migrated: true, source: 'derived' }
}
