import type { CornerStyle, IconStyle, Settings, SystemState, ThemeMode, UiFont } from './types'

export interface ThemePreset {
  id: string
  name: string
  detail: string
  theme: ThemeMode
  accent: string
  accent2: string
  wallpaper: string
  wallDim: number
  font: UiFont
  corner: CornerStyle
  iconStyle: IconStyle
}

/** Complete looks, not just accent swaps. Applying one updates every visual
 * token so the whole launcher changes together. */
export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'mono',
    name: 'Mono',
    detail: 'Graphite surfaces, white signal, no colour',
    theme: 'dark',
    accent: '#EDEDED',
    accent2: '#9C9C9C',
    wallpaper: 'mono',
    wallDim: 12,
    font: 'mono',
    corner: 'square',
    iconStyle: 'pixel',
  },
  {
    id: 'abyss',
    name: 'Abyss Pixel',
    detail: 'Deep teal, cyan glow, pixel icons',
    theme: 'dark',
    accent: '#78B7FF',
    accent2: '#7FF2D0',
    wallpaper: 'abyss',
    wallDim: 10,
    font: 'mono',
    corner: 'square',
    iconStyle: 'pixel',
  },
  {
    id: 'bloom',
    name: 'Bloom Glass',
    detail: 'Violet bloom, soft glass, rounded icons',
    theme: 'dark',
    accent: '#8B7BFF',
    accent2: '#FF7BC4',
    wallpaper: 'bloom',
    wallDim: 24,
    font: 'display',
    corner: 'round',
    iconStyle: 'soft',
  },
  {
    id: 'ember',
    name: 'Ember Dusk',
    detail: 'Warm sunset, coral light, editorial type',
    theme: 'dark',
    accent: '#FF7A59',
    accent2: '#FFC46B',
    wallpaper: 'dusk',
    wallDim: 16,
    font: 'display',
    corner: 'round',
    iconStyle: 'soft',
  },
  {
    id: 'paper',
    name: 'Paper Mono',
    detail: 'Warm paper, ink type, quiet icons',
    theme: 'light',
    accent: '#3B3A33',
    accent2: '#8B826D',
    wallpaper: 'paper',
    wallDim: 2,
    font: 'mono',
    corner: 'square',
    iconStyle: 'soft',
  },
  {
    id: 'terminal',
    name: 'Mint Terminal',
    detail: 'Black grid, mint signal, pixel icons',
    theme: 'dark',
    accent: '#62F3C3',
    accent2: '#8FE9FF',
    wallpaper: 'grid',
    wallDim: 20,
    font: 'mono',
    corner: 'square',
    iconStyle: 'pixel',
  },
]

export const ACCENTS = [
  { id: 'violet', name: 'Violet', accent: '#8B7BFF', accent2: '#FF7BC4' },
  { id: 'mint', name: 'Mint', accent: '#4BE0A8', accent2: '#8FE9FF' },
  { id: 'coral', name: 'Coral', accent: '#FF7A59', accent2: '#FFC46B' },
  { id: 'sky', name: 'Sky', accent: '#54AEFF', accent2: '#9C8CFF' },
  { id: 'rose', name: 'Rose', accent: '#FF6B94', accent2: '#FFB36B' },
  { id: 'amber', name: 'Amber', accent: '#FFC24A', accent2: '#FF8A5B' },
  { id: 'lime', name: 'Lime', accent: '#C6F24A', accent2: '#5AE0A8' },
  { id: 'ice', name: 'Ice', accent: '#DCE3EF', accent2: '#8FB6FF' },
]

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  themePreset: 'mono',
  themeUpgrade: 'done',
  monoEra: '1.7',
  accent: '#EDEDED',
  accent2: '#9C9C9C',
  wallpaper: 'mono',
  wallDim: 12,
  clockFace: 'orbit',
  clockSeconds: true,
  corner: 'square',
  font: 'mono',
  iconStyle: 'pixel',
  iconShape: 'auto',
  motion: true,
  haptics: true,
  time24: false,
  gridCols: 3,
  gridGap: 12,
  appLabelScale: 1.4,
  iconSize: 'medium',
  appLabels: true,
  showBatteryPct: true,
  suggestions: true,
  notifStyle: 'cards',
  contrast: 'standard',
  fontScale: 1,
  pinHash: null,
  pinSalt: null,
  lockedApps: [],
  privacyGuard: false,
  splitLeft: null,
  splitRight: null,
  splitRatio: 0.5,
  splitTarget: 'main',
  gestureUp: 'drawer',
  gestureDown: 'quick',
  groupNotifications: false,
  aod: true,
  dock: ['music', 'messages', 'camera', 'settings'],
  home: ['weather', 'clock', 'calendar', 'notes', 'photos', 'health', 'calculator', 'breathe', 'wallet'],
  hidden: [],
  categoryNames: {},
  disabledCategories: [],
  lockWidgets: ['weather', 'music', 'fitness'],
  homeWidgets: ['today'],
  folders: [],
  quickTiles: ['wifi', 'bluetooth', 'dnd', 'flashlight', 'rotation', 'battery'],
}

export const DEFAULT_SYSTEM: SystemState = {
  brightness: 86,
  volume: 55,
  wifi: true,
  bluetooth: true,
  airplane: false,
  dnd: false,
  dndAccess: true,
  writeSettings: true,
  rotationLocked: false,
  flashlight: false,
  flashlightAvailable: true,
  cameraPermission: true,
  battery: 78,
  charging: false,
  screen: 'on',
}

/** Tiles the quick settings shade can show, in any order the user chooses. */
export const QUICK_TILES = [
  { id: 'wifi', name: 'Wi-Fi' },
  { id: 'bluetooth', name: 'Bluetooth' },
  { id: 'dnd', name: 'Do not disturb' },
  { id: 'flashlight', name: 'Flashlight' },
  { id: 'rotation', name: 'Rotation lock' },
  { id: 'airplane', name: 'Airplane' },
  { id: 'battery', name: 'Battery' },
  { id: 'settings', name: 'Settings' },
  { id: 'lock', name: 'Lock screen' },
  { id: 'sleep', name: 'Sleep' },
]

export const WALLPAPERS = [
  { id: 'abyss', name: 'Abyss' },
  { id: 'bloom', name: 'Bloom' },
  { id: 'dusk', name: 'Dusk' },
  { id: 'ink', name: 'Ink' },
  { id: 'rings', name: 'Rings' },
  { id: 'grain', name: 'Film' },
  { id: 'petal', name: 'Petal' },
  { id: 'grid', name: 'Grid' },
  { id: 'paper', name: 'Paper' },
  { id: 'flux', name: 'Flux' },
  { id: 'mono', name: 'Mono' },
]

export const CLOCK_FACES = [
  { id: 'orbit', name: 'Orbit' },
  { id: 'editorial', name: 'Editorial' },
  { id: 'ledger', name: 'Ledger' },
  { id: 'stack', name: 'Stack' },
  { id: 'analog', name: 'Analog' },
  { id: 'aurora', name: 'Aurora' },
]

export const LOCK_WIDGETS = [
  { id: 'weather', name: 'Weather' },
  { id: 'music', name: 'Now playing' },
  { id: 'calendar', name: 'Next event' },
  { id: 'fitness', name: 'Activity' },
  { id: 'battery', name: 'Battery' },
  { id: 'quick', name: 'Quick actions' },
  { id: 'world', name: 'World clock' },
  { id: 'note', name: 'Pinned note' },
]

/** Widgets backed entirely by real Android data. These are the only cards the
 * native launcher offers; demo-only weather, fitness, calendar and notes are
 * deliberately absent from the shipped path. */
export const REAL_WIDGETS = [
  { id: 'today', name: 'Today' },
  { id: 'battery', name: 'Battery' },
  { id: 'music', name: 'Now playing' },
  { id: 'quick', name: 'Quick controls' },
  { id: 'world', name: 'World clock' },
]

export const HOME_WIDGETS = [
  { id: 'today', name: 'Today' },
  { id: 'weather', name: 'Weather' },
  { id: 'music', name: 'Now playing' },
  { id: 'calendar', name: 'Calendar' },
  { id: 'fitness', name: 'Activity' },
  { id: 'battery', name: 'Battery' },
  { id: 'quick', name: 'Quick actions' },
  { id: 'world', name: 'World clock' },
  { id: 'note', name: 'Pinned note' },
]

