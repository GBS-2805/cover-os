import type { CornerStyle, Folder, IconShape, IconStyle, Settings, Surface, ThemeMode, UiFont } from '../types'

/**
 * A theme file is deliberately a snapshot of the tokens Lumen already renders
 * from. It is not a second store: importing returns a patch for `update()`.
 */
export const THEME_FORMAT = 'lumen-theme'
export const THEME_VERSION = 1

export interface ThemeDocument {
  format: typeof THEME_FORMAT
  version: typeof THEME_VERSION
  surface: Surface
  appearance: {
    theme: ThemeMode
    accent: string
    accent2: string
    wallpaper: string
    customWallpaper: string | null
    wallDim: number
    clockFace: string
    clockSeconds: boolean
    time24: boolean
    aod: boolean
    corner: CornerStyle
    font: UiFont
    iconStyle: IconStyle
    iconShape: IconShape
  }
  home: {
    gridCols: Settings['gridCols']
    gridGap: number
    iconSize: Settings['iconSize']
    appLabels: boolean
    homeWidgets: string[]
    lockWidgets: string[]
    dock: string[]
    home: string[]
    folders: Folder[]
  }
}

/** Fixed key order and folder field order keep repeated exports byte-identical. */
export function buildTheme(s: Settings, surface: Surface): ThemeDocument {
  return {
    format: THEME_FORMAT,
    version: THEME_VERSION,
    surface,
    appearance: {
      theme: s.theme,
      accent: s.accent,
      accent2: s.accent2,
      wallpaper: s.wallpaper,
      customWallpaper: s.wallpaper === 'custom' ? s.customWallpaper ?? null : null,
      wallDim: s.wallDim,
      clockFace: s.clockFace,
      clockSeconds: s.clockSeconds,
      time24: s.time24,
      aod: s.aod,
      corner: s.corner,
      font: s.font,
      iconStyle: s.iconStyle,
      iconShape: s.iconShape,
    },
    home: {
      gridCols: s.gridCols,
      gridGap: s.gridGap,
      iconSize: s.iconSize,
      appLabels: s.appLabels,
      homeWidgets: [...s.homeWidgets],
      lockWidgets: [...s.lockWidgets],
      dock: [...s.dock],
      home: [...s.home],
      folders: s.folders.map((folder) => ({ id: folder.id, name: folder.name, apps: [...folder.apps] })),
    },
  }
}

export function serializeTheme(s: Settings, surface: Surface): string {
  return `${JSON.stringify(buildTheme(s, surface), null, 2)}\n`
}

function fail(message: string): never {
  throw new Error(message)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function color(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) fail(`${field} must be a six-digit hex colour.`)
  return value
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], field: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(`${field} is not a supported value.`)
  return value as T
}

function compactString(value: unknown, field: string, max = 120): string {
  if (typeof value !== 'string' || !value.length || value.length > max) fail(`${field} must be a short string.`)
  return value
}

function idList(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || value.length > 200) fail(`${field} must be a list of app ids.`)
  return value.map((entry, index) => compactString(entry, `${field}[${index}]`, 160))
}

function folderList(value: unknown): Folder[] {
  if (!Array.isArray(value) || value.length > 100) fail('home.folders must be a list.')
  return value.map((entry, index) => {
    if (!isRecord(entry)) fail(`home.folders[${index}] must be an object.`)
    return {
      id: compactString(entry.id, `home.folders[${index}].id`, 80),
      name: compactString(entry.name, `home.folders[${index}].name`, 80),
      apps: idList(entry.apps, `home.folders[${index}].apps`),
    }
  })
}

export interface ParsedTheme {
  surface: Surface
  patch: Partial<Settings>
}

/** Parse and validate a theme file before anything is applied. */
export function parseTheme(text: string): ParsedTheme {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    fail('That file is not valid JSON.')
  }
  if (!isRecord(raw)) fail('That file is not a Lumen theme.')
  if (raw.format !== THEME_FORMAT || raw.version !== THEME_VERSION) {
    fail('That is not a version 1 Lumen theme file.')
  }
  const appearance = raw.appearance
  const home = raw.home
  if (!isRecord(appearance) || !isRecord(home)) fail('The theme is missing its appearance or layout section.')

  const wallpaper = compactString(appearance.wallpaper, 'appearance.wallpaper', 240)
  const customRaw = appearance.customWallpaper
  if (customRaw !== null && customRaw !== undefined) {
    if (typeof customRaw !== 'string' || !customRaw.startsWith('data:image/') || customRaw.length > 4_500_000) {
      fail('appearance.customWallpaper is not a supported image data URL.')
    }
  }

  const wallDim = Number(appearance.wallDim)
  if (!Number.isFinite(wallDim) || wallDim < 0 || wallDim > 60) fail('appearance.wallDim must be between 0 and 60.')
  const gridGap = Number(home.gridGap)
  if (!Number.isFinite(gridGap) || gridGap < 0 || gridGap > 40) fail('home.gridGap must be between 0 and 40.')
  if (typeof home.appLabels !== 'boolean') fail('home.appLabels must be true or false.')
  if (typeof appearance.clockSeconds !== 'boolean' || typeof appearance.time24 !== 'boolean' || typeof appearance.aod !== 'boolean') {
    fail('The theme clock flags must be true or false.')
  }
  const gridCols = Number(home.gridCols)
  if (gridCols !== 2 && gridCols !== 3 && gridCols !== 4) fail('home.gridCols must be 2, 3 or 4.')

  return {
    surface: raw.surface === 'main' ? 'main' : 'cover',
    patch: {
      theme: oneOf(appearance.theme, ['dark', 'light'] as const, 'appearance.theme'),
      accent: color(appearance.accent, 'appearance.accent'),
      accent2: color(appearance.accent2, 'appearance.accent2'),
      wallpaper,
      customWallpaper: typeof customRaw === 'string' ? customRaw : undefined,
      wallDim,
      clockFace: compactString(appearance.clockFace, 'appearance.clockFace', 80),
      clockSeconds: appearance.clockSeconds,
      time24: appearance.time24,
      aod: appearance.aod,
      corner: oneOf(appearance.corner, ['soft', 'round', 'square'] as const, 'appearance.corner'),
      font: oneOf(appearance.font, ['sans', 'display', 'mono'] as const, 'appearance.font'),
      iconStyle: oneOf(appearance.iconStyle, ['soft', 'pixel'] as const, 'appearance.iconStyle'),
      iconShape: oneOf(appearance.iconShape, ['auto', 'rounded', 'circle', 'square'] as const, 'appearance.iconShape'),
      gridCols,
      gridGap,
      iconSize: oneOf(home.iconSize, ['small', 'medium', 'large'] as const, 'home.iconSize'),
      appLabels: home.appLabels,
      homeWidgets: idList(home.homeWidgets, 'home.homeWidgets'),
      lockWidgets: idList(home.lockWidgets, 'home.lockWidgets'),
      dock: idList(home.dock, 'home.dock'),
      home: idList(home.home, 'home.home'),
      folders: folderList(home.folders),
      themePreset: 'custom',
    },
  }
}
