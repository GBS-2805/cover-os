export interface NativeApp {
  packageName: string
  label: string
  icon: string | null
  launchable: boolean
}

export interface NativeStatus {
  /** null means Android did not return a value: render an explicit unknown state. */
  battery: number | null
  charging: boolean | null
  wifi: boolean | null
  bluetooth: boolean | null
  bluetoothPermission: boolean
  dnd: boolean | null
  dndAccess: boolean
  writeSettings: boolean
  rotationLocked: boolean | null
  airplane: boolean
  brightness: number | null
  volume: number | null
  flashlight: boolean
  flashlightAvailable: boolean
  cameraPermission: boolean
  now: number
  timeZone: string
  notificationAccess: boolean
  listenerConnected: boolean
  mediaAccess: boolean
  deviceName: string
  androidVersion: string
}

export interface NativeNotification {
  key: string
  packageName: string
  appLabel: string
  title: string
  body: string
  at: number
  icon: string | null
}

export interface NativeWallpaper {
  available: boolean
  data?: string
  reason?: string
  detail?: string
  width?: number
  height?: number
}

export interface NativeMediaSession {
  packageName: string
  appLabel: string
  title?: string
  artist?: string
  album?: string
  playing?: boolean
  position?: number
  duration?: number
  canPlay?: boolean
  canNext?: boolean
  canPrev?: boolean
  canSeek?: boolean
  art?: string | null
}

/** A sink Android currently reports. The system owns routing; Lumen shows
 *  the real devices and sends the user to Bluetooth settings to change them. */
export interface NativeAudioOutput {
  id: string
  name: string
  type: string
  connected: boolean
}

export interface NativeMedia {
  access: boolean
  available: boolean
  packageName?: string
  appLabel?: string
  title?: string
  artist?: string
  album?: string
  playing?: boolean
  position?: number
  duration?: number
  canPlay?: boolean
  canNext?: boolean
  canPrev?: boolean
  canSeek?: boolean
  art?: string | null
  /** Every active MediaSession, not just the one currently selected. */
  sessions?: NativeMediaSession[]
  outputs?: NativeAudioOutput[]
}

/** An installed AppWidgetProvider that Lumen can bind. Sizes are dp. */
export interface NativeWidgetProvider {
  key: string
  name: string
  packageName: string
  minWidth: number
  minHeight: number
  minResizeWidth: number
  minResizeHeight: number
  resizeMode: number
  category: number
  configure: boolean
  icon: string | null
}

export interface NativeWidgetBound {
  id: number
  key: string
  name: string
  packageName: string
}

export interface NativeWidgetDiagnosticRow {
  id: number
  key: string
  name: string
  packageName: string
  binding: string
  grantedWidthDp?: number
  grantedHeightDp?: number
  x?: number
  y?: number
  width?: number
  height?: number
  viewportWidth?: number
  viewportHeight?: number
  lastLayoutAt?: number
  lastRemoteViewsAt: number
  remoteViewsUpdates: number
  visible: boolean
}

export interface NativeWidgetSurfaceDiagnostics {
  surface: string
  hostId: number
  attached: boolean
  hostListening: boolean
  binding: string
  lastStatus: string
  lastError?: string | null
  boundCount: number
  providerCount: number
  updatedAt: number
  lastLayoutAt: number
  widgets: NativeWidgetDiagnosticRow[]
}

export interface NativeWidgetDiagnostics {
  ready: boolean
  currentSurface: string
  surfaces: NativeWidgetSurfaceDiagnostics[]
}

/** A platform display as the launcher window sees it. Sizes are real pixels. */
export interface NativeSurfaceDisplay {
  id?: number
  name?: string
  isDefault?: boolean
  state?: string
  rotation?: number
  refreshRate?: number
  modeId?: number
  modeWidth?: number
  modeHeight?: number
  modeRefreshRate?: number
  panelWidth?: number
  panelHeight?: number
  realWidth?: number
  realHeight?: number
  densityDpi?: number
  flags?: string[]
  presentation?: boolean
  private?: boolean
  modeCount?: number
  hdr?: boolean
}

/** One display in the platform's active display list. */
export interface NativeSurfaceDisplayRow {
  id: number
  name: string
  state: string
  isDefault: boolean
  width?: number
  height?: number
}

export interface NativeSurfaceTrigger {
  trigger: string
  surface: string
  signal: string
  at: number
}

/** Why the launcher picked the surface it did, straight from SurfaceResolver. */
export interface NativeSurfaceDiagnostics {
  available: boolean
  error?: string
  surface?: string
  signal?: string
  reason?: string
  forced?: boolean
  forcedSurface?: string | null
  resolvedAt?: number
  evaluations?: number
  changes?: number
  recreates?: number
  lastRecreateAt?: number
  lastTrigger?: string
  triggers?: NativeSurfaceTrigger[]
  display?: NativeSurfaceDisplay
  window?: { width?: number; height?: number; densityDpi?: number; designWidthDp?: number; aspectRatio?: number }
  displays?: NativeSurfaceDisplayRow[]
  foldState?: string
  foldStateSource?: string
  foldStateDetail?: string
  deviceState?: number | null
  deviceStates?: number[]
  androidSdk?: number
  model?: string
  manufacturer?: string
}

export interface NativeWidgetPayload {
  ready: boolean
  available: NativeWidgetProvider[]
  bound: NativeWidgetBound[]
  diagnostics?: NativeWidgetDiagnostics
  lastStatus?: string
  lastAddedId?: number
  lastRequestId?: string
  lastProviderKey?: string
  lastName?: string
  lastError?: string | null
}

export type NativeEvent =
  | { type: 'status'; payload: NativeStatus }
  | { type: 'notifications'; payload: NativeNotification[] }
  | { type: 'apps'; payload: NativeApp[] }
  | { type: 'media'; payload: NativeMedia }
  | { type: 'widgets'; payload: NativeWidgetPayload }
  | { type: 'surface'; payload: NativeSurfaceDiagnostics }

export type SettingsPanel =
  | 'wifi'
  | 'bluetooth'
  | 'display'
  | 'dnd'
  | 'sound'
  | 'airplane'
  | 'notifications'
  | 'battery'
  | 'app'
  | 'home'
  | 'settings'

interface NativeWidgetsApi {
  getWidgets(): string
  getWidgetDiagnostics(): string
  bindWidget(providerKey: string, minWidthDp: number, minHeightDp: number, requestId: string): string
  setWidgetLayout(json: string): void
  removeWidget(id: number): boolean
  clearWidgets(): void
  refreshWidgets(): void
}

interface NativeBridgeApi {
  getApps(): string
  getStatus(): string
  getNotifications(): string
  getMedia(): string
  getWallpaper(): string
  launchApp(packageName: string): boolean
  openSettings(panel: string): boolean
  requestNotificationAccess(): void
  requestDndAccess(): void
  requestWriteSettings(): void
  requestCameraAccess(): void
  requestBluetoothAccess(): void
  setDnd(on: boolean): boolean
  setFlashlight(on: boolean): boolean
  setBrightness(percent: number): boolean
  setVolume(percent: number): boolean
  adjustVolume(direction: number): boolean
  setRotationLock(locked: boolean): boolean
  dismissNotification(key: string): boolean
  clearNotifications(): boolean
  mediaAction(action: string, positionMs: number, packageName?: string): boolean
  selectMediaSession(packageName: string): boolean
  getSurfaceDiagnostics(): string
  setPrivacyMode(on: boolean): void
}

declare global {
  interface Window {
    LumenNative?: NativeBridgeApi
    LumenWidgets?: NativeWidgetsApi
    __lumenNativeEvent?: (json: string) => void
  }
}

export const isNative = () => typeof window !== 'undefined' && Boolean(window.LumenNative)

export function installNativeEvents() {
  if (typeof window === 'undefined' || !isNative() || window.__lumenNativeEvent) return
  window.__lumenNativeEvent = (json: string) => {
    try {
      const event = JSON.parse(json) as NativeEvent
      window.dispatchEvent(new CustomEvent<NativeEvent>('lumen-native', { detail: event }))
    } catch {
      // Android only emits JSON it owns; ignore malformed events.
    }
  }
}

function parse<T>(value: string | undefined, fallback: T): T {
  if (!value) return fallback
  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export function readApps(): NativeApp[] {
  try {
    return parse(window.LumenNative?.getApps(), [])
  } catch {
    return []
  }
}

export function readStatus(): NativeStatus | null {
  try {
    return parse(window.LumenNative?.getStatus(), null as NativeStatus | null)
  } catch {
    return null
  }
}

export function readNotifications(): NativeNotification[] {
  try {
    return parse(window.LumenNative?.getNotifications(), [])
  } catch {
    return []
  }
}

export function readMedia(): NativeMedia | null {
  try {
    return parse(window.LumenNative?.getMedia(), null as NativeMedia | null)
  } catch {
    return null
  }
}

export function readWallpaper(): NativeWallpaper {
  try {
    return parse(window.LumenNative?.getWallpaper(), {
      available: false,
      reason: 'bridge_missing',
      detail: 'The Android wallpaper bridge is not available.',
    })
  } catch {
    return { available: false, reason: 'bridge_missing', detail: 'The Android wallpaper bridge is not available.' }
  }
}

const EMPTY_NATIVE_WIDGETS: NativeWidgetPayload = { ready: false, available: [], bound: [] }

export function readNativeWidgets(): NativeWidgetPayload {
  try {
    return parse(window.LumenWidgets?.getWidgets(), EMPTY_NATIVE_WIDGETS)
  } catch {
    return EMPTY_NATIVE_WIDGETS
  }
}

export function readSurfaceDiagnostics(): NativeSurfaceDiagnostics | null {
  try {
    return parse<NativeSurfaceDiagnostics | null>(window.LumenNative?.getSurfaceDiagnostics(), null)
  } catch {
    return null
  }
}

export function readNativeWidgetDiagnostics(): NativeWidgetDiagnostics | null {
  try {
    return parse<NativeWidgetDiagnostics | null>(window.LumenWidgets?.getWidgetDiagnostics(), null)
  } catch {
    return null
  }
}

export function bindNativeWidget(providerKey: string, minWidthDp: number, minHeightDp: number, requestId: string) {
  try {
    return parse(window.LumenWidgets?.bindWidget(providerKey, minWidthDp, minHeightDp, requestId), {
      status: 'failed',
    })
  } catch {
    return { status: 'failed' }
  }
}

export function setNativeWidgetLayout(json: string) {
  try {
    window.LumenWidgets?.setWidgetLayout(json)
  } catch {
    // The overlay is native-only; nothing to do in the browser.
  }
}

export function removeNativeWidget(id: number) {
  try {
    return window.LumenWidgets?.removeWidget(id) ?? false
  } catch {
    return false
  }
}

export function clearNativeWidgets() {
  try {
    window.LumenWidgets?.clearWidgets()
  } catch {
    // No native host in the browser.
  }
}

export function launchPackage(packageName: string) {
  try {
    return window.LumenNative?.launchApp(packageName) ?? false
  } catch {
    return false
  }
}

export function openSettings(panel: SettingsPanel) {
  try {
    return window.LumenNative?.openSettings(panel) ?? false
  } catch {
    return false
  }
}

export function requestNotificationAccess() {
  window.LumenNative?.requestNotificationAccess()
}

export function requestDndAccess() {
  window.LumenNative?.requestDndAccess()
}

export function requestWriteSettings() {
  window.LumenNative?.requestWriteSettings()
}

export function requestCameraAccess() {
  window.LumenNative?.requestCameraAccess()
}

export function requestBluetoothAccess() {
  window.LumenNative?.requestBluetoothAccess()
}

export function setDnd(on: boolean) {
  try {
    return window.LumenNative?.setDnd(on) ?? false
  } catch {
    return false
  }
}

export function setFlashlight(on: boolean) {
  try {
    return window.LumenNative?.setFlashlight(on) ?? false
  } catch {
    return false
  }
}

export function setBrightness(percent: number) {
  try {
    return window.LumenNative?.setBrightness(percent) ?? false
  } catch {
    return false
  }
}

export function setPrivacyMode(on: boolean) {
  try {
    window.LumenNative?.setPrivacyMode?.(on)
  } catch {
    // A broken bridge must never take the shell down with it.
  }
}

export function setVolume(percent: number) {
  try {
    return window.LumenNative?.setVolume(percent) ?? false
  } catch {
    return false
  }
}

export function adjustVolume(direction: number) {
  try {
    return window.LumenNative?.adjustVolume(direction) ?? false
  } catch {
    return false
  }
}

export function setRotationLock(locked: boolean) {
  try {
    return window.LumenNative?.setRotationLock(locked) ?? false
  } catch {
    return false
  }
}

export function dismissNativeNotification(key: string) {
  try {
    return window.LumenNative?.dismissNotification(key) ?? false
  } catch {
    return false
  }
}

export function clearNativeNotifications() {
  try {
    return window.LumenNative?.clearNotifications() ?? false
  } catch {
    return false
  }
}

export function mediaAction(
  action: 'play' | 'pause' | 'toggle' | 'next' | 'prev' | 'seek',
  positionMs = 0,
  packageName?: string,
) {
  try {
    return window.LumenNative?.mediaAction(action, positionMs, packageName) ?? false
  } catch {
    return false
  }
}

export function selectMediaSession(packageName: string) {
  try {
    return window.LumenNative?.selectMediaSession(packageName) ?? false
  } catch {
    return false
  }
}

export function subscribeNative(listener: (event: NativeEvent) => void) {
  const handler = (event: Event) => listener((event as CustomEvent<NativeEvent>).detail)
  window.addEventListener('lumen-native', handler)
  return () => window.removeEventListener('lumen-native', handler)
}
