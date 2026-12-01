import type { ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'

import buildInfo from '../../version.json'

/** Hardware targets the UI is designed for. The canvas is the real pixel grid
 * of the Flip 7 FlexWindow, so every measurement in the stylesheet is a device
 * pixel rather than an approximation. */
export const DEVICE = {
  name: 'Galaxy Z Flip7',
  short: 'Flip7',
  cover: { width: 948, height: 1048, diagonal: 4.1, ppi: 342, hz: 120 },
  /** Inner display: 1080 x 2400, rendered on the same 948 px design width. */
  main: { width: 948, height: 2106, diagonal: 6.9, ppi: 400, hz: 120 },
  hinge: 'Armor Aluminum',
  os: 'Lumen Cover',
  version: buildInfo.versionName,
  build: '2026.11.12',
}

export type CornerStyle = 'soft' | 'round' | 'square'
export type UiFont = 'sans' | 'display' | 'mono'
export type IconStyle = 'soft' | 'pixel'
/** App icon silhouette. Auto follows the surface corner setting. */
export type IconShape = 'auto' | 'rounded' | 'circle' | 'square'
export type ThemeMode = 'dark' | 'light'
export type Panel = 'none' | 'quick' | 'notifications' | 'media'
export type View = 'lock' | 'home' | 'app' | 'drawer' | 'recents' | 'split'
export type MultiTaskTarget = 'main' | 'cover'
/** Which physical display this instance of the shell is drawing. */
export type Surface = 'main' | 'cover'

/** A group of apps that behaves as one tile on the cover. */
export interface Folder {
  id: string
  name: string
  apps: string[]
}

export interface Settings {
  theme: ThemeMode
  /** Saved preset this surface currently matches, or custom after a manual edit. */
  themePreset: string
  /** One-time migration state for pre-preset 1.2.x settings. */
  themeUpgrade: 'done' | 'pending'
  /** One-time 1.7 migration: pre-1.7 saves adopt the monochrome look once. */
  monoEra: '1.7' | 'pre'
  accent: string
  accent2: string
  wallpaper: string
  /** Compressed data URL adopted from Android or a Smart Launcher backup. */
  customWallpaper?: string
  wallDim: number
  clockFace: string
  clockSeconds: boolean
  corner: CornerStyle
  font: UiFont
  iconStyle: IconStyle
  iconShape: IconShape
  motion: boolean
  haptics: boolean
  time24: boolean
  gridCols: 2 | 3 | 4
  /** Extra vertical space between rows on the home grid, in design pixels. */
  gridGap: number
  /** Home-tile label size multiplier. Kept per surface so the cover and inner
   * display can be tuned independently. Default 1.4 is chosen for the ~411 dp
   * inner viewport, where the old 20–24 design-px labels were too small. */
  appLabelScale: number
  iconSize: 'small' | 'medium' | 'large'
  appLabels: boolean
  showBatteryPct: boolean
  suggestions: boolean
  notifStyle: 'cards' | 'compact'
  /** High contrast strengthens every outline and removes glassy translucency. */
  contrast: 'standard' | 'high'
  /** Multiplier applied to app labels, notifications and settings copy. */
  fontScale: number
  /** PBKDF2-SHA-256 of the Lumen app PIN, with its work factor. Null means app locking is off. */
  pinHash: string | null
  pinSalt: string | null
  /** App ids that ask for the PIN before opening from Lumen. */
  lockedApps: string[]
  /** Hide notification titles and bodies on the lock screen. */
  privacyGuard: boolean
  /** Last split pair, restored when the multitasking surface opens. */
  splitLeft: string | null
  splitRight: string | null
  /** Divider position, 0–1; clamped by the split screen. */
  splitRatio: number
  /** Which display the split/pop-up is targeting after a fold drop. */
  splitTarget: MultiTaskTarget
  /** What a vertical swipe on the home screen does. */
  gestureUp: 'drawer' | 'quick' | 'none'
  gestureDown: 'quick' | 'notifications' | 'drawer' | 'none'
  /** Stack notifications from the same app into one group in the shade. */
  groupNotifications: boolean
  aod: boolean
  dock: string[]
  home: string[]
  hidden: string[]
  /** Renamed drawer categories, keyed by the automatic category name. */
  categoryNames: Record<string, string>
  /** Categories whose apps fold into Other instead of forming a group. */
  disabledCategories: string[]
  lockWidgets: string[]
  homeWidgets: string[]
  folders: Folder[]
  /** Ordered ids of the tiles shown in the quick settings shade. */
  quickTiles: string[]
}

export interface PopupState {
  appId: string
  x: number
  y: number
  width: number
  height: number
  minimized: boolean
  /** Set when a fold-drop placed the pop-up on the cover target. */
  cover: boolean
}

export interface SystemState {
  /** null is a real "unknown" state, never a plausible fallback value. */
  brightness: number | null
  volume: number | null
  wifi: boolean | null
  bluetooth: boolean | null
  airplane: boolean
  dnd: boolean | null
  /** Whether Android has granted notification-policy access for DND. */
  dndAccess: boolean
  /** Whether Android permits writing Settings.System values. */
  writeSettings: boolean
  /** Rotation lock is a system setting; null means Android did not report it. */
  rotationLocked: boolean | null
  flashlight: boolean
  flashlightAvailable: boolean
  cameraPermission: boolean
  battery: number | null
  charging: boolean | null
  screen: 'on' | 'off'
  notificationAccess?: boolean
  mediaAccess?: boolean
  bluetoothPermission?: boolean
  listenerConnected?: boolean
  deviceName?: string
  androidVersion?: string
}

export interface OSNotification {
  id: string
  appId: string
  title: string
  body: string
  at: number
  muted?: boolean
  nativeKey?: string
  packageName?: string
  appName?: string
  iconUrl?: string | null
}

export interface Note {
  id: string
  title: string
  body: string
  pinned: boolean
  updated: number
}

export interface Photo {
  id: string
  kind: 'image' | 'art'
  src?: string
  art?: string
  created: number
}

export interface CalendarEvent {
  id: string
  title: string
  date: string // YYYY-MM-DD
  time: string // HH:MM
  place: string
  tone: string
}

export interface ChatMessage {
  id: string
  from: 'me' | 'them'
  text: string
  at: number
}

export interface Thread {
  id: string
  name: string
  initials: string
  tone: string
  messages: ChatMessage[]
}

export interface Track {
  id: string
  title: string
  artist: string
  album: string
  length: number
  art: [string, string]
  artUrl?: string | null
}

export interface PlayerState {
  trackId: string
  playing: boolean
  position: number
  shuffle: boolean
  liked: string[]
}

export interface AppProps {
  close: () => void
}

export interface AppDef {
  id: string
  name: string
  icon?: LucideIcon
  iconUrl?: string | null
  gradient: [string, string]
  category: string
  component?: ComponentType<AppProps>
  packageName?: string
  launchable?: boolean
}

export type SwipeHandlers = {
  onUp?: () => void
  onDown?: () => void
}
