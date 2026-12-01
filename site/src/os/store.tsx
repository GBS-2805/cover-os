import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { BUILTIN_APPS, deviceApp } from './apps/registry'
import { ACCENTS, DEFAULT_SETTINGS, DEFAULT_SYSTEM, REAL_WIDGETS } from './defaults'
import { demoNotes, demoPhotos, seedEvents, seedThreads, seededNotifications } from './seed'
import { TRACKS } from './tracks'
import type { ThemeDoc } from './contracts/documents'
import { haptic, usePersistent } from './lib/hooks'
import { useThemeStore } from './theme/useThemeStore'
import type { ThemePatch, ThemeScope } from './theme/store'
import { makePin, verifyPin } from './lib/pin'
import { dateKey } from './lib/format'
import {
  bindNativeWidget as bindNativeWidgetBridge,
  clearNativeNotifications,
  clearNativeWidgets,
  dismissNativeNotification,
  isNative,
  launchPackage,
  mediaAction,
  openSettings as openNativeSettings,
  readApps,
  readMedia,
  readNativeWidgets,
  readNotifications,
  readStatus,
  readSurfaceDiagnostics,
  removeNativeWidget as removeNativeWidgetBridge,
  requestBluetoothAccess,
  requestCameraAccess,
  requestDndAccess,
  requestNotificationAccess,
  requestWriteSettings,
  selectMediaSession,
  setBrightness as setNativeBrightness,
  setDnd as setNativeDnd,
  setFlashlight as setNativeFlashlight,
  setRotationLock as setNativeRotationLock,
  setVolume as setNativeVolume,
  subscribeNative,
  type NativeApp,
  type NativeMedia,
  type NativeAudioOutput,
  type NativeMediaSession,
  type NativeNotification,
  type NativeStatus,
  type NativeSurfaceDiagnostics,
  type NativeWidgetPayload,
  type SettingsPanel,
} from './native'
import type {
  CalendarEvent,
  Note,
  AppDef,
  OSNotification,
  Panel,
  Photo,
  PlayerState,
  Settings,
  SystemState,
  Thread,
  Track,
  View,
  Surface,
  PopupState,
} from './types'

type PendingTask =
  | { kind: 'app'; appId: string; section?: string }
  | { kind: 'split'; left: string; right: string; target: 'main' | 'cover' }
  | { kind: 'popup'; appId: string; cover: boolean }

/* ------------------------------------------------------------------ */
/*  Native to UI mapping                                                */
/* ------------------------------------------------------------------ */

/** Device state is copied field for field from the Android bridge snapshot. */
function toSystemState(status: NativeStatus | null, screen: 'on' | 'off'): SystemState {
  if (!status) {
    return {
      brightness: null,
      volume: null,
      wifi: null,
      bluetooth: null,
      airplane: false,
      dnd: null,
      dndAccess: false,
      writeSettings: false,
      rotationLocked: null,
      flashlight: false,
      flashlightAvailable: false,
      cameraPermission: false,
      battery: null,
      charging: null,
      screen,
      notificationAccess: false,
      mediaAccess: false,
      bluetoothPermission: false,
      listenerConnected: false,
    }
  }
  return {
    brightness: status.brightness,
    volume: status.volume,
    wifi: status.wifi,
    bluetooth: status.bluetooth,
    airplane: status.airplane,
    dnd: status.dnd,
    dndAccess: status.dndAccess,
    writeSettings: status.writeSettings,
    rotationLocked: status.rotationLocked,
    flashlight: status.flashlight,
    flashlightAvailable: status.flashlightAvailable,
    cameraPermission: status.cameraPermission,
    battery: status.battery,
    charging: status.charging,
    screen,
    notificationAccess: status.notificationAccess,
    mediaAccess: status.mediaAccess,
    bluetoothPermission: status.bluetoothPermission,
    listenerConnected: status.listenerConnected,
    deviceName: status.deviceName,
    androidVersion: status.androidVersion,
  }
}

function toOSNotification(n: NativeNotification): OSNotification {
  return {
    id: n.key,
    appId: `pkg:${n.packageName}`,
    title: n.title,
    body: n.body,
    at: n.at,
    nativeKey: n.key,
    packageName: n.packageName,
    appName: n.appLabel,
    iconUrl: n.icon,
  }
}

const nativeDefaults: Settings = {
  ...DEFAULT_SETTINGS,
  home: [],
  dock: [],
  lockWidgets: ['battery', 'music', 'quick'],
  homeWidgets: ['today'],
}

/**
 * Recommendations are always on. Repair both compatibility keys before either
 * surface hydrates, not only the key this surface is about to use, so an old
 * false value cannot sit in storage waiting to disable the other display.
 */
function healSuggestionSaves() {
  if (typeof localStorage === 'undefined') return
  for (const key of ['lumen.settings.v1', 'lumen.settings.main.v1']) {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const stored = JSON.parse(raw)
      if (stored && typeof stored === 'object' && stored.suggestions !== true) {
        localStorage.setItem(key, JSON.stringify({ ...stored, suggestions: true }))
      }
    } catch {
      // A malformed save is left for the normal hydration fallback to replace.
    }
  }
}

const DEMO_RECENTS = ['notes', 'music', 'camera', 'calendar', 'weather', 'settings']

const EMPTY_NATIVE_WIDGETS: NativeWidgetPayload = { ready: false, available: [], bound: [] }

type NativeWidgetScope = 'home' | 'lock'

/* ------------------------------------------------------------------ */
/*  System: preferences, device state, navigation, notifications       */
/* ------------------------------------------------------------------ */

export type ConsumerOverlay = 'none' | 'customize' | 'looks'

export interface OSValue {
  surface: Surface
  s: Settings
  apps: AppDef[]
  nativeMode: boolean
  nativeStatus: NativeStatus | null
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void
  update: (patch: Partial<Settings>) => void
  reset: () => void
  sys: SystemState
  sysSet: <K extends keyof SystemState>(key: K, value: SystemState[K]) => void
  toggle: (key: 'wifi' | 'bluetooth' | 'dnd' | 'airplane' | 'flashlight') => void
  setDnd: (on: boolean) => void
  setFlashlight: (on: boolean) => void
  setBrightness: (percent: number) => void
  setVolume: (percent: number) => void
  setRotationLock: (locked: boolean) => void
  requestDndAccess: () => void
  requestWriteSettings: () => void
  requestCameraAccess: () => void
  view: View
  appId: string | null
  /** App waiting behind the PIN gate, if any. */
  pendingLock: string | null
  pinError: string | null
  submitPin: (pin: string) => Promise<boolean>
  cancelUnlock: () => void
  setPin: (pin: string) => Promise<boolean>
  removePin: () => void
  toggleLockedApp: (id: string) => void
  folded: boolean
  setFolded: (next: boolean) => void
  recentApps: string[]
  openRecents: () => void
  openSplit: (left: string, right: string, target?: 'main' | 'cover') => void
  swapSplit: () => void
  closeSplitPane: (side: 'left' | 'right') => void
  setSplitRatio: (ratio: number) => void
  popup: PopupState | null
  openPopup: (id: string, cover?: boolean) => void
  closePopup: () => void
  minimizePopup: () => void
  restorePopup: () => void
  movePopup: (x: number, y: number) => void
  resizePopup: (width: number, height: number) => void
  settingsSection: string | null
  focusReturn: string | null
  clearFocusReturn: () => void
  panel: Panel
  setPanel: (panel: Panel) => void
  /** Full-screen consumer customization above the scaled phone. */
  overlay: ConsumerOverlay
  openOverlay: (overlay: ConsumerOverlay) => void
  openApp: (id: string) => void
  openSettingsSection: (section: string) => void
  openNotification: (n: OSNotification) => void
  goHome: () => void
  openDrawer: () => void
  back: () => void
  lock: () => void
  sleep: () => void
  wake: () => void
  tap: (pattern?: number | number[]) => void
  toasts: { id: number; text: string }[]
  toast: (text: string) => void
  notifications: OSNotification[]
  nativeWidgets: NativeWidgetPayload
  /** Which display this window is on and which signal decided it. */
  surfaceDiagnostics: NativeSurfaceDiagnostics | null
  bindNativeWidget: (providerKey: string, scope: NativeWidgetScope) => void
  removeNativeWidget: (id: number) => void
  dismiss: (id: string) => void
  clearNotifications: () => void
  pushNotification: (n: Pick<OSNotification, 'appId' | 'title' | 'body'>) => void
  isDark: boolean
  accentName: string
  /** The resolved ThemeDoc v2 for this surface: the appearance source of truth. */
  theme: ThemeDoc
  setTheme: (patch: ThemePatch | ThemeDoc, scope?: ThemeScope) => ThemeDoc
  resetTheme: (scope?: ThemeScope) => ThemeDoc
  resolveTheme: (scope: ThemeScope) => ThemeDoc
  /** OS -> user -> app cascade for one app on this surface. */
  themeForApp: (appId: string) => ThemeDoc
  /** Surfaces that own a theme document instead of inheriting global. */
  themeOverrideScopes: Surface[]
  /** App ids that own an override on top of the user and OS layers. */
  appThemeOverrides: string[]
  /** Stored theme documents that failed validation and were derived instead. */
  themeProblems: string[]
  openSettings: (panel: SettingsPanel) => void
  requestNotificationAccess: () => void
  requestBluetoothAccess: () => void
}

const OSContext = createContext<OSValue | null>(null)

/** A read-only view over the live OS value, used by Studio's artboard. */
const OSViewContext = createContext<Partial<OSValue> | null>(null)

export function OSViewProvider({ overrides, children }: { overrides: Partial<OSValue>; children: ReactNode }) {
  return <OSViewContext.Provider value={overrides}>{children}</OSViewContext.Provider>
}

export function OSProvider({ children, surface }: { children: ReactNode; surface: Surface }) {
  const nativeMode = isNative()
  /* A fresh inner screen starts with every app on its pages; the cover keeps
     its curated default layout. */
  const initialSettings =
    surface === 'main'
      ? { ...(nativeMode ? nativeDefaults : DEFAULT_SETTINGS), home: [], dock: [] }
      : nativeMode
        ? nativeDefaults
        : DEFAULT_SETTINGS
  /* Each display owns its layout: the cover keeps the original key, the inner
     screen gets its own, so editing one can never mutate the other. */
  const settingsKey = surface === 'main' ? 'lumen.settings.main.v1' : 'lumen.settings.v1'
  const healedSuggestionSaves = useRef(false)
  if (!healedSuggestionSaves.current) {
    healedSuggestionSaves.current = true
    healSuggestionSaves()
  }
  const [s, setSettings] = usePersistent<Settings>(settingsKey, initialSettings, (stored) => {
    const merged: Settings = {
      ...initialSettings,
      ...stored,
      // Older 1.2.x saves had no preset system. Preserve the layout but ask once
      // before applying the new appearance; never switch silently.
      themePreset: stored.themePreset ?? 'custom',
      themeUpgrade: stored.themeUpgrade ?? (stored.themePreset ? 'done' : 'pending'),
      iconStyle: stored.iconStyle ?? 'soft',
      iconShape: stored.iconShape ?? 'auto',
      monoEra: stored.monoEra ?? 'pre',
      // Recommendations are an invariant, not a preference. Normalise old
      // saves that stored false so neither surface can load disabled.
      suggestions: true,
    }
    // 1.7 is the monochrome build. A save from 1.6.x keeps its apps, folders,
    // widgets and PIN, but adopts the mono look exactly once so an installed
    // phone actually changes appearance instead of keeping its old accent.
    if (merged.monoEra !== '1.7') {
      const keepCustomWallpaper = merged.wallpaper === 'custom' && Boolean(merged.customWallpaper)
      return {
        ...merged,
        theme: 'dark',
        themePreset: 'mono',
        accent: '#EDEDED',
        accent2: '#9C9C9C',
        wallpaper: keepCustomWallpaper ? 'custom' : 'mono',
        wallDim: 12,
        font: 'mono',
        corner: 'square',
        iconStyle: 'pixel',
        monoEra: '1.7',
      }
    }
    return merged
  })
  const [demoSys, setDemoSystem] = usePersistent<SystemState>('lumen.system.v1', DEFAULT_SYSTEM, (stored) => ({
    ...DEFAULT_SYSTEM,
    ...stored,
    screen: 'on',
    flashlight: false,
  }))
  const [nativeStatus, setNativeStatus] = useState<NativeStatus | null>(() => (nativeMode ? readStatus() : null))
  const [deviceApps, setDeviceApps] = useState<AppDef[]>([])
  const [demoApps, setDemoApps] = useState<AppDef[]>([])
  const [screen, setScreen] = useState<'on' | 'off'>('on')
  // The shipped launcher opens on Home. `?lock=1` keeps the lock screen for
  // the explicit demo and regression paths. `/studio` and `?studio=1` are
  // explicit deep links to the advanced editor; Studio is never the default.
  const directStudio = useMemo(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('studio') === '1' || /^\/studio\/?$/.test(window.location.pathname)
  }, [])
  const [view, setView] = useState<View>(() => (directStudio ? 'app' : new URLSearchParams(window.location.search).has('lock') ? 'lock' : 'home'))
  const [appId, setAppId] = useState<string | null>(() => (directStudio ? 'studio' : null))
  const [overlay, setOverlay] = useState<ConsumerOverlay>('none')
  const [pendingLock, setPendingLock] = useState<string | null>(null)
  const [pinError, setPinError] = useState<string | null>(null)
  // Unlocked apps stay open for this session only; locking or sleeping clears it.
  const unlockedApps = useRef<Set<string>>(new Set())
  const pendingTask = useRef<PendingTask | null>(null)
  const [folded, setFoldedState] = useState(false)
  const [popup, setPopup] = useState<PopupState | null>(null)
  // Native recents live under their own key. The browser demo's curated seed
  // is never read on a device, so a real install cannot present an app the
  // user never opened even if the demo list was partially edited.
  const recentsKey = nativeMode ? 'lumen.recents.native.v1' : 'lumen.recents.v1'
  const [recentApps, setRecentApps] = usePersistent<string[]>(
    recentsKey,
    nativeMode ? ([] as string[]) : DEMO_RECENTS,
    (stored) => stored.filter((id): id is string => typeof id === 'string'),
  )
  const [settingsSection, setSettingsSection] = useState<string | null>(null)
  const [focusReturn, setFocusReturn] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel>('none')
  // The browser demo starts with representative notifications so the shade,
  // lock previews, badges and grouping are all inspectable without waiting for
  // an app to post one. Native builds only ever use the real listener feed.
  const [notifications, setNotifications] = useState<OSNotification[]>(() =>
    nativeMode ? readNotifications().map(toOSNotification) : seededNotifications(Date.now()),
  )
  const [nativeWidgets, setNativeWidgets] = useState<NativeWidgetPayload>(() =>
    nativeMode ? readNativeWidgets() : EMPTY_NATIVE_WIDGETS,
  )
  const [surfaceDiagnostics, setSurfaceDiagnostics] = useState<NativeSurfaceDiagnostics | null>(() =>
    nativeMode ? readSurfaceDiagnostics() : null,
  )
  const pendingNativeWidget = useRef<{ requestId: string; scope: NativeWidgetScope } | null>(null)
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  const toastId = useRef(0)
  const timers = useRef<number[]>([])

  const apps = useMemo<AppDef[]>(() => {
    if (nativeMode) return [...BUILTIN_APPS, ...deviceApps.filter((app) => app.launchable !== false)]
    return [...BUILTIN_APPS, ...demoApps]
  }, [deviceApps, demoApps, nativeMode])

  const sys = useMemo<SystemState>(
    () => (nativeMode ? toSystemState(nativeStatus, screen) : { ...demoSys, screen }),
    [demoSys, nativeMode, nativeStatus, screen],
  )

  /* Demo-only app bundle: the fake-data apps are loaded only without the bridge. */
  useEffect(() => {
    if (nativeMode) return
    let live = true
    import('./apps/demo').then(({ DEMO_APPS }) => {
      if (live) setDemoApps(DEMO_APPS)
    })
    return () => {
      live = false
    }
  }, [nativeMode])

  /* Live native status, notification and installed-app events. */
  useEffect(() => {
    if (!nativeMode) return
    let live = true
    const load = () => {
      if (!live) return
      setNativeStatus(readStatus())
      setNotifications(readNotifications().map(toOSNotification))
      setDeviceApps(readApps().map(deviceApp))
      setSurfaceDiagnostics(readSurfaceDiagnostics())
    }
    load()
    const unsubscribe = subscribeNative((event) => {
      if (!live) return
      if (event.type === 'status') setNativeStatus(event.payload)
      else if (event.type === 'notifications') setNotifications(event.payload.map(toOSNotification))
      else if (event.type === 'apps') setDeviceApps(event.payload.map(deviceApp))
      else if (event.type === 'surface') setSurfaceDiagnostics(event.payload)
      else if (event.type === 'widgets') {
        const payload = event.payload
        setNativeWidgets(payload)
        const pending = pendingNativeWidget.current
        if (!pending || payload.lastRequestId !== pending.requestId) return
        const status = payload.lastStatus
        if (status === 'bound' && payload.lastAddedId) {
          const key = pending.scope === 'home' ? 'homeWidgets' : 'lockWidgets'
          const widgetId = `native:${payload.lastAddedId}`
          setSettings((prev) =>
            prev[key].includes(widgetId) ? prev : { ...prev, [key]: [...prev[key], widgetId] },
          )
          pendingNativeWidget.current = null
          if (payload.lastName) {
            setToasts((prev) => [...prev.slice(-2), { id: ++toastId.current, text: `${payload.lastName} added to ${pending.scope}` }])
          }
        } else if (status === 'cancelled' || status === 'failed' || status === 'busy') {
          pendingNativeWidget.current = null
          setToasts((prev) => [
            ...prev.slice(-2),
            {
              id: ++toastId.current,
              text:
                status === 'cancelled'
                  ? 'Android widget setup was cancelled'
                  : status === 'busy'
                    ? 'Finish the current Android widget setup first'
                    : payload.lastError
                      ? `Android widget: ${payload.lastError}`
                      : 'Android could not bind that widget',
            },
          ])
        }
      }
    })
    // The system can change app availability while the cover is in front.
    const onVisible = () => {
      if (document.visibilityState === 'visible') setDeviceApps(readApps().map(deviceApp))
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      live = false
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [nativeMode])

  /* Keep the persisted stacks valid against real installed apps and real widgets. */
  useEffect(() => {
    if (!nativeMode) return
    // Wait for the PackageManager list before choosing default home/dock apps,
    // so the cover fills with real installed apps rather than built-ins.
    if (deviceApps.length > 0 && apps.length > 0) {
      const ids = new Set(apps.map((app) => app.id))
      const tidy = (list: string[], fallback: string[]) => {
        const kept = list.filter((id) => ids.has(id))
        if (kept.length > 0) return kept
        const installed = apps.filter((app) => app.packageName && app.launchable !== false).map((app) => app.id)
        return (installed.length ? installed : fallback).slice(0, 8)
      }
      const nextHome = tidy(s.home, apps.map((app) => app.id))
      if (nextHome.join('|') !== s.home.join('|')) setSettings((prev) => ({ ...prev, home: nextHome }))
      const nextDock = tidy(s.dock, apps.map((app) => app.id)).slice(0, 4)
      if (nextDock.join('|') !== s.dock.join('|')) setSettings((prev) => ({ ...prev, dock: nextDock }))
    }

    const real = new Set(REAL_WIDGETS.map((widget) => widget.id))
    const boundNative = new Set(nativeWidgets.bound.map((widget) => `native:${widget.id}`))
    // If the native host has not answered yet, keep native ids; once it has,
    // drop an id whose provider was uninstalled or whose binding was removed.
    const valid = (id: string) =>
      real.has(id) || (id.startsWith('native:') && (!nativeWidgets.ready || boundNative.has(id)))
    const nextLock = s.lockWidgets.filter(valid)
      const nextHomeWidgets = s.homeWidgets.filter(valid)
    if (nextLock.length === 0 || nextLock.length !== s.lockWidgets.length) {
      setSettings((prev) => ({ ...prev, lockWidgets: nextLock.length ? nextLock : ['music', 'quick'] }))
    }
    if (nextHomeWidgets.length === 0 || nextHomeWidgets.length !== s.homeWidgets.length) {
      setSettings((prev) => ({ ...prev, homeWidgets: nextHomeWidgets.length ? nextHomeWidgets : ['today'] }))
    }
  }, [apps, deviceApps.length, nativeMode, nativeWidgets, s.dock, s.home, s.homeWidgets, s.lockWidgets, setSettings])

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])

  const set = useCallback(
    <K extends keyof Settings>(key: K, value: Settings[K]) => {
      // Keep the compatibility field truthful if an older caller still writes
      // it; the drawer does not depend on this value to render recommendations.
      const next = key === 'suggestions' ? (true as Settings[K]) : value
      setSettings((prev) => ({ ...prev, [key]: next }))
    },
    [setSettings],
  )

  const update = useCallback(
    (patch: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...patch, suggestions: true })),
    [setSettings],
  )

  const reset = useCallback(() => {
    setSettings(initialSettings)
    if (nativeMode) clearNativeWidgets()
    if (!nativeMode) setDemoSystem(DEFAULT_SYSTEM)
    if (nativeMode) setNotifications(readNotifications().map(toOSNotification))
    else setNotifications(seededNotifications(Date.now()))
    setScreen('on')
    setOverlay('none')
    setPanel('none')
    setView('lock')
    setAppId(null)
    setSettingsSection(null)
  }, [initialSettings, nativeMode, setDemoSystem, setSettings])

  /* Appearance is authored as a ThemeDoc v2 document per surface. The store
     mirrors it into the settings above, so every legacy consumer keeps working
     while the document drives the shell. */
  const {
    theme,
    setTheme,
    resetTheme: resetThemeDoc,
    resolve: resolveThemeScope,
    themeForApp,
    problems: themeProblems,
    overrides: themeOverrides,
    appOverrides: themeAppOverrides,
  } = useThemeStore(surface, s, update)

  const sysSet = useCallback(
    <K extends keyof SystemState>(key: K, value: SystemState[K]) => {
      if (nativeMode) return
      setDemoSystem((prev) => ({ ...prev, [key]: value }))
    },
    [nativeMode, setDemoSystem],
  )

  const tap = useCallback((pattern: number | number[] = 10) => haptic(s.haptics, pattern), [s.haptics])

  const toast = useCallback((text: string) => {
    toastId.current += 1
    const id = toastId.current
    setToasts((prev) => [...prev.slice(-2), { id, text }])
    const timer = window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2200)
    timers.current.push(timer)
  }, [])

  const refreshNativeStatus = useCallback(() => {
    if (nativeMode) setNativeStatus(readStatus())
  }, [nativeMode])

  const setDnd = useCallback(
    (on: boolean) => {
      tap()
      if (!nativeMode) {
        setDemoSystem((prev) => ({ ...prev, dnd: on }))
        return
      }
      if (!nativeStatus?.dndAccess) {
        toast('DND needs notification-policy access. Enable it in Lumen Settings → Device access.')
        return
      }
      if (!setNativeDnd(on)) toast('Android did not change Do Not Disturb')
      // Read the policy again; never mirror the requested value locally.
      refreshNativeStatus()
    },
    [nativeMode, nativeStatus?.dndAccess, refreshNativeStatus, setDemoSystem, tap, toast],
  )

  const setFlashlight = useCallback(
    (on: boolean) => {
      tap()
      if (!nativeMode) {
        setDemoSystem((prev) => ({ ...prev, flashlight: on }))
        return
      }
      if (!nativeStatus?.cameraPermission) {
        toast('Camera permission is needed for the flashlight')
        return
      }
      if (!setNativeFlashlight(on)) toast('Android could not change the flashlight')
      refreshNativeStatus()
    },
    [nativeMode, nativeStatus?.cameraPermission, refreshNativeStatus, setDemoSystem, tap, toast],
  )

  const setBrightness = useCallback(
    (percent: number) => {
      if (!nativeMode) {
        setDemoSystem((prev) => ({ ...prev, brightness: percent }))
        return
      }
      if (!nativeStatus?.writeSettings) {
        toast('Brightness needs “Modify system settings” access. Enable it in Lumen Settings → Display & sound.')
        return
      }
      if (!setNativeBrightness(percent)) toast('Android did not accept that brightness')
      refreshNativeStatus()
    },
    [nativeMode, nativeStatus?.writeSettings, refreshNativeStatus, setDemoSystem, toast],
  )

  const setVolume = useCallback(
    (percent: number) => {
      if (!nativeMode) {
        setDemoSystem((prev) => ({ ...prev, volume: percent }))
        return
      }
      if (!setNativeVolume(percent)) toast('Android did not accept that volume')
      refreshNativeStatus()
    },
    [nativeMode, refreshNativeStatus, setDemoSystem, toast],
  )

  const setRotationLock = useCallback(
    (locked: boolean) => {
      tap()
      if (!nativeMode) {
        setDemoSystem((prev) => ({ ...prev, rotationLocked: locked }))
        return
      }
      if (!nativeStatus?.writeSettings) {
        toast('Rotation lock needs “Modify system settings” access. Enable it in Lumen Settings → Display & sound.')
        return
      }
      if (!setNativeRotationLock(locked)) toast('Android did not change rotation lock')
      refreshNativeStatus()
    },
    [nativeMode, nativeStatus?.writeSettings, refreshNativeStatus, setDemoSystem, tap, toast],
  )

  const toggle = useCallback(
    (key: 'wifi' | 'bluetooth' | 'dnd' | 'airplane' | 'flashlight') => {
      if (key === 'dnd') return setDnd(!sys.dnd)
      if (key === 'flashlight') return setFlashlight(!sys.flashlight)
      tap()
      if (nativeMode) {
        // Android's public launcher APIs do not allow silent radio control.
        toast(key === 'airplane'
          ? 'Android does not allow apps to toggle Airplane mode'
          : `Android does not allow apps to toggle ${key === 'wifi' ? 'Wi-Fi' : 'Bluetooth'}`)
        return
      }
      setDemoSystem((prev) => {
        const next = { ...prev, [key]: !prev[key] }
        if (key === 'airplane' && next.airplane) {
          next.wifi = false
          next.bluetooth = false
        }
        return next
      })
    },
    [nativeMode, setDnd, setDemoSystem, setFlashlight, sys.dnd, sys.flashlight, tap, toast],
  )

  const requestDndAccessAction = useCallback(() => {
    requestDndAccess()
  }, [])

  const requestWriteSettingsAction = useCallback(() => {
    requestWriteSettings()
  }, [])

  const requestCameraAccessAction = useCallback(() => {
    requestCameraAccess()
  }, [])

  const remember = useCallback(
    (ids: string[]) => {
      setRecentApps((previous) => [...ids, ...previous.filter((id) => !ids.includes(id))].slice(0, 10))
    },
    [setRecentApps],
  )

  const launchApp = useCallback(
    (id: string) => {
      const app = apps.find((candidate) => candidate.id === id)
      if (!app) return
      tap()
      setOverlay('none')
      setPanel('none')
      if (app.packageName) {
        if (!launchPackage(app.packageName)) toast(`${app.name} cannot open from the cover`)
        return
      }
      if (!app.component) return
      setAppId(id)
      setSettingsSection(null)
      setView('app')
    },
    [apps, tap, toast],
  )

  const finishTask = useCallback(
    (task: PendingTask) => {
      if (task.kind === 'app') {
        remember([task.appId])
        launchApp(task.appId)
        if (task.section) setSettingsSection(task.section)
        return
      }
      if (task.kind === 'split') {
        const left = apps.find((candidate) => candidate.id === task.left)
        const right = apps.find((candidate) => candidate.id === task.right)
        if (!left?.component || !right?.component) {
          toast('Split screen needs two apps built for Lumen. Installed Android apps use Android multi-window.')
          return
        }
        remember([task.left, task.right])
        setSettings((previous) => ({
          ...previous,
          splitLeft: task.left,
          splitRight: task.right,
          splitTarget: task.target,
        }))
        setPanel('none')
        setAppId(null)
        setSettingsSection(null)
        setView('split')
        tap()
        return
      }
      const app = apps.find((candidate) => candidate.id === task.appId)
      if (!app?.component) {
        toast('Pop-up windows need an app built for Lumen. Installed Android apps use Android multi-window.')
        if (app?.packageName) launchPackage(app.packageName)
        return
      }
      remember([task.appId])
      setPopup({
        appId: task.appId,
        x: task.cover ? 110 : 150,
        y: task.cover ? 120 : 180,
        width: task.cover ? 600 : 700,
        height: task.cover ? 560 : 660,
        minimized: false,
        cover: task.cover,
      })
      setPanel('none')
      setView('home')
      setAppId(null)
      setSettingsSection(null)
      tap()
    },
    [apps, launchApp, remember, setSettings, tap, toast],
  )

  const isLocked = useCallback(
    (id: string) => Boolean(s.pinHash) && s.lockedApps.includes(id),
    [s.pinHash, s.lockedApps],
  )

  const requestTask = useCallback(
    (task: PendingTask) => {
      const ids = task.kind === 'split' ? [task.left, task.right] : [task.appId]
      const blocked = ids.find((id) => isLocked(id) && !unlockedApps.current.has(id))
      if (blocked) {
        pendingTask.current = task
        tap()
        setPanel('none')
        setPinError(null)
        setPendingLock(blocked)
        return false
      }
      finishTask(task)
      return true
    },
    [finishTask, isLocked, tap],
  )

  const openApp = useCallback(
    (id: string) => {
      if (!apps.some((candidate) => candidate.id === id)) return
      requestTask({ kind: 'app', appId: id })
    },
    [apps, requestTask],
  )

  const submitPin = useCallback(
    async (pin: string) => {
      if (!pendingLock || !s.pinHash || !s.pinSalt) return false
      if (!/^\d{4,8}$/.test(pin)) {
        setPinError('Enter 4–8 digits')
        return false
      }
      try {
        if (!(await verifyPin(pin, s.pinSalt, s.pinHash))) {
          setPinError('That PIN is not correct')
          tap([14, 40, 14])
          return false
        }
      } catch {
        setPinError('PIN verification is unavailable')
        return false
      }
      unlockedApps.current.add(pendingLock)
      const task = pendingTask.current
      if (task) {
        const ids = task.kind === 'split' ? [task.left, task.right] : [task.appId]
        const next = ids.find((id) => isLocked(id) && !unlockedApps.current.has(id))
        if (next) {
          setPendingLock(next)
          setPinError(null)
          return true
        }
        pendingTask.current = null
      }
      setPendingLock(null)
      setPinError(null)
      if (task) finishTask(task)
      return true
    },
    [finishTask, isLocked, pendingLock, s.pinHash, s.pinSalt, tap],
  )

  const cancelUnlock = useCallback(() => {
    pendingTask.current = null
    setPendingLock(null)
    setPinError(null)
  }, [])

  const setPin = useCallback(
    async (pin: string) => {
      if (!/^\d{4,8}$/.test(pin)) {
        toast('Use 4–8 digits for the app PIN')
        return false
      }
      try {
        const derived = await makePin(pin)
        setSettings((prev) => ({ ...prev, pinHash: derived.hash, pinSalt: derived.salt }))
        setPinError(null)
        return true
      } catch {
        toast('Secure PIN storage is unavailable in this browser')
        return false
      }
    },
    [setSettings, toast],
  )

  const removePin = useCallback(() => {
    unlockedApps.current.clear()
    pendingTask.current = null
    setPendingLock(null)
    setPinError(null)
    setSettings((prev) => ({ ...prev, pinHash: null, pinSalt: null, lockedApps: [] }))
  }, [setSettings])

  const toggleLockedApp = useCallback(
    (id: string) => {
      if (!s.pinHash) {
        toast('Set a PIN before locking apps')
        return
      }
      setSettings((prev) => ({
        ...prev,
        lockedApps: prev.lockedApps.includes(id)
          ? prev.lockedApps.filter((appId) => appId !== id)
          : [...prev.lockedApps, id],
      }))
    },
    [s.pinHash, setSettings, toast],
  )

  const openSettingsSection = useCallback(
    (section: string) => {
      requestTask({ kind: 'app', appId: 'settings', section })
    },
    [requestTask],
  )

  const openSplit = useCallback(
    (left: string, right: string, target: 'main' | 'cover' = 'main') => {
      requestTask({ kind: 'split', left, right, target })
    },
    [requestTask],
  )

  const openPopup = useCallback(
    (id: string, cover = false) => {
      requestTask({ kind: 'popup', appId: id, cover })
    },
    [requestTask],
  )

  const swapSplit = useCallback(() => {
    tap()
    setSettings((previous) => ({ ...previous, splitLeft: previous.splitRight, splitRight: previous.splitLeft }))
  }, [setSettings, tap])

  const closeSplitPane = useCallback(
    (side: 'left' | 'right') => {
      const keep = side === 'left' ? s.splitRight : s.splitLeft
      if (!keep) {
        setView('home')
        setAppId(null)
        return
      }
      tap()
      setView('app')
      setAppId(keep)
      setSettingsSection(null)
    },
    [s.splitLeft, s.splitRight, tap],
  )

  const setSplitRatio = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0.25, Math.min(0.75, ratio))
      setSettings((previous) => ({ ...previous, splitRatio: clamped }))
    },
    [setSettings],
  )

  const closePopup = useCallback(() => setPopup(null), [])
  const minimizePopup = useCallback(() => setPopup((previous) => (previous ? { ...previous, minimized: true } : null)), [])
  const restorePopup = useCallback(() => setPopup((previous) => (previous ? { ...previous, minimized: false } : null)), [])
  const movePopup = useCallback((x: number, y: number) => {
    setPopup((previous) => (previous ? { ...previous, x, y } : null))
  }, [])
  const resizePopup = useCallback((width: number, height: number) => {
    setPopup((previous) => (previous ? { ...previous, width, height } : null))
  }, [])

  const openNotification = useCallback(
    (notification: OSNotification) => {
      tap()
      if (nativeMode && notification.packageName) {
        // Route through openApp so a locked package cannot bypass the PIN gate
        // just because it was opened from a notification instead of a tile.
        const target = apps.find((candidate) => candidate.packageName === notification.packageName)
        if (target) {
          openApp(target.id)
          return
        }
        setPanel('none')
        if (!launchPackage(notification.packageName)) toast('That app cannot open from the cover')
        return
      }
      if (notification.appId) openApp(notification.appId)
    },
    [apps, nativeMode, openApp, tap, toast],
  )

  const goHome = useCallback(() => {
    tap()
    setOverlay('none')
    setPanel('none')
    setView('home')
    setAppId(null)
    setSettingsSection(null)
  }, [tap])

  const openDrawer = useCallback(() => {
    // Capture the trigger before this screen unmounts; Home restores focus to
    // it when the drawer closes.
    const active = document.activeElement
    setFocusReturn(active instanceof HTMLElement ? active.getAttribute('aria-label') : null)
    tap()
    setOverlay('none')
    setPanel('none')
    setView('drawer')
  }, [tap])

  const openOverlay = useCallback((next: ConsumerOverlay) => {
    tap()
    setPanel('none')
    setOverlay(next)
  }, [tap])

  const clearFocusReturn = useCallback(() => setFocusReturn(null), [])

  const back = useCallback(() => {
    tap()
    if (overlay !== 'none') {
      setOverlay('none')
      return
    }
    if (panel !== 'none') {
      setPanel('none')
      return
    }
    if (view === 'split') {
      setView('recents')
      setAppId(null)
      return
    }
    if (view === 'app' || view === 'drawer' || view === 'recents') {
      setView('home')
      setAppId(null)
      setSettingsSection(null)
    }
  }, [overlay, panel, tap, view])

  const openRecents = useCallback(() => {
    tap()
    setOverlay('none')
    setPanel('none')
    setAppId(null)
    setSettingsSection(null)
    setView('recents')
  }, [tap])

  const lock = useCallback(() => {
    tap(18)
    setOverlay('none')
    unlockedApps.current.clear()
    pendingTask.current = null
    setPopup(null)
    setPendingLock(null)
    setPinError(null)
    setPanel('none')
    setAppId(null)
    setSettingsSection(null)
    setView('lock')
    setScreen('on')
  }, [tap])

  const sleep = useCallback(() => {
    tap([8, 60, 8])
    if (screen === 'on') {
      unlockedApps.current.clear()
      pendingTask.current = null
      setPendingLock(null)
      setPinError(null)
    }
    setOverlay('none')
    setPanel('none')
    setScreen((prev) => (prev === 'on' ? 'off' : 'on'))
  }, [screen, tap])

  const wake = useCallback(() => {
    tap()
    setScreen('on')
  }, [tap])

  const dismiss = useCallback(
    (id: string) => {
      const target = notifications.find((n) => n.id === id)
      if (target?.nativeKey) {
        // Only remove it after Android confirms the cancel; otherwise re-read
        // the live listener list so the cover cannot claim a false dismissal.
        if (!dismissNativeNotification(target.nativeKey)) toast('Android could not dismiss that notification')
        setNotifications(readNotifications().map(toOSNotification))
        return
      }
      setNotifications((prev) => prev.filter((n) => n.id !== id))
    },
    [notifications, toast],
  )

  const clearNotifications = useCallback(() => {
    if (nativeMode) {
      const hadSystemRows = notifications.some((n) => Boolean(n.nativeKey))
      if (!clearNativeNotifications() && hadSystemRows) toast('Android could not clear those notifications')
      setNotifications(readNotifications().map(toOSNotification))
      return
    }
    setNotifications([])
  }, [nativeMode, notifications, toast])

  const pushNotification = useCallback((n: Pick<OSNotification, 'appId' | 'title' | 'body'>) => {
    setNotifications((prev) => [{ ...n, id: `n${Date.now()}`, at: Date.now() }, ...prev])
  }, [])

  const bindNativeWidget = useCallback(
    (providerKey: string, scope: NativeWidgetScope) => {
      if (!nativeMode) {
        toast('Real Android widgets are available in the installed app')
        return
      }
      const requestId = `widget-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      pendingNativeWidget.current = { requestId, scope }
      const acknowledgement = bindNativeWidgetBridge(
        providerKey,
        surface === 'main' ? 260 : 180,
        surface === 'main' ? 220 : 150,
        requestId,
      )
      if (acknowledgement.status === 'failed') {
        pendingNativeWidget.current = null
        toast('Android could not open the widget picker')
      }
    },
    [nativeMode, surface, toast],
  )

  const removeNativeWidget = useCallback(
    (id: number) => {
      if (!removeNativeWidgetBridge(id)) {
        toast('Android could not remove that widget')
        return
      }
      const widgetId = `native:${id}`
      setSettings((prev) => ({
        ...prev,
        homeWidgets: prev.homeWidgets.filter((entry) => entry !== widgetId),
        lockWidgets: prev.lockWidgets.filter((entry) => entry !== widgetId),
      }))
    },
    [setSettings, toast],
  )

  const isDark = s.theme === 'dark'
  const accentName = useMemo(
    () => ACCENTS.find((a) => a.accent.toLowerCase() === s.accent.toLowerCase())?.name ?? 'Custom',
    [s.accent],
  )

  const value: OSValue = {
    surface,
    s,
    apps,
    nativeMode,
    nativeStatus,
    set,
    update,
    reset,
    theme,
    setTheme,
    resetTheme: resetThemeDoc,
    resolveTheme: resolveThemeScope,
    themeForApp,
    themeOverrideScopes: themeOverrides,
    appThemeOverrides: themeAppOverrides,
    themeProblems,
    sys,
    sysSet,
    toggle,
    setDnd,
    setFlashlight,
    setBrightness,
    setVolume,
    setRotationLock,
    requestDndAccess: requestDndAccessAction,
    requestWriteSettings: requestWriteSettingsAction,
    requestCameraAccess: requestCameraAccessAction,
    view,
    appId,
    pendingLock,
    pinError,
    submitPin,
    cancelUnlock,
    setPin,
    removePin,
    toggleLockedApp,
    folded,
    setFolded: setFoldedState,
    recentApps,
    openRecents,
    openSplit,
    swapSplit,
    closeSplitPane,
    setSplitRatio,
    popup,
    openPopup,
    closePopup,
    minimizePopup,
    restorePopup,
    movePopup,
    resizePopup,
    settingsSection,
    focusReturn,
    clearFocusReturn,
    panel,
    setPanel,
    overlay,
    openOverlay,
    openApp,
    openSettingsSection,
    openNotification,
    goHome,
    openDrawer,
    back,
    lock,
    sleep,
    wake,
    tap,
    toasts,
    toast,
    notifications,
    nativeWidgets,
    surfaceDiagnostics,
    bindNativeWidget,
    removeNativeWidget,
    dismiss,
    clearNotifications,
    pushNotification,
    isDark,
    accentName,
    openSettings: (next) => {
      if (nativeMode && !openNativeSettings(next)) toast('Android has no settings screen for that')
    },
    requestNotificationAccess,
    requestBluetoothAccess,
  }

  return <OSContext.Provider value={value}>{children}</OSContext.Provider>
}

export function useOS() {
  const ctx = useContext(OSContext)
  const view = useContext(OSViewContext)
  if (!ctx) throw new Error('useOS must be used inside OSProvider')
  return view ? { ...ctx, ...view } : ctx
}

/* ------------------------------------------------------------------ */
/*  Player: real MediaSession on Android, demo tracks elsewhere        */
/* ------------------------------------------------------------------ */

interface MediaSource {
  id: string
  packageName?: string
  label: string
  title: string
  playing: boolean
}

interface PlayerValue {
  tracks: Track[]
  track: Track
  sources: MediaSource[]
  outputs: NativeAudioOutput[]
  selectSource: (packageName: string) => void
  playing: boolean
  position: number
  shuffle: boolean
  liked: string[]
  hasMedia: boolean
  native: boolean
  access: boolean
  canPlay: boolean
  canNext: boolean
  canPrev: boolean
  canSeek: boolean
  appLabel: string
  play: (id?: string) => void
  togglePlay: () => void
  next: () => void
  prev: () => void
  seek: (seconds: number) => void
  like: (id: string) => void
  toggleShuffle: () => void
  progress: number
}

const PlayerContext = createContext<PlayerValue | null>(null)

const EMPTY_TRACK = (): Track => ({
  id: 'none',
  title: 'Nothing playing',
  artist: '',
  album: '',
  length: 1,
  art: ['#2B3140', '#141821'],
})

function mediaTrack(media: NativeMedia | null): Track {
  if (!media?.available) return EMPTY_TRACK()
  return {
    id: media.packageName ?? 'native-media',
    title: media.title?.trim() || 'Unknown title',
    artist: media.artist?.trim() || '',
    album: media.album?.trim() || '',
    // 0 means Android did not report a duration; do not invent a length.
    length: media.duration && media.duration > 0 ? Math.round(media.duration / 1000) : 0,
    art: ['#2B3140', '#141821'],
    artUrl: media.art ?? null,
  }
}

function mediaSource(session: NativeMediaSession): MediaSource {
  return {
    id: session.packageName,
    packageName: session.packageName,
    label: session.appLabel || session.packageName,
    title: session.title?.trim() || 'Unknown title',
    playing: Boolean(session.playing),
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const nativeMode = isNative()
  const [saved, setSaved] = usePersistent<{ trackId: string; shuffle: boolean; liked: string[] }>('lumen.player.v1', {
    trackId: TRACKS[0]?.id ?? 'none',
    shuffle: false,
    liked: TRACKS[2] ? [TRACKS[2].id] : [],
  })
  const [demoPlaying, setDemoPlaying] = useState(false)
  const [demoPosition, setDemoPosition] = useState(0)
  const [media, setMedia] = useState<NativeMedia | null>(() => (nativeMode ? readMedia() : null))

  useEffect(() => {
    if (!nativeMode) return
    let live = true
    setMedia(readMedia())
    const unsubscribe = subscribeNative((event) => {
      if (live && event.type === 'media') setMedia(event.payload)
    })
    return () => {
      live = false
      unsubscribe()
    }
  }, [nativeMode])

  const demoIndex = TRACKS.length > 0 ? Math.max(0, TRACKS.findIndex((t) => t.id === saved.trackId)) : -1
  const track = nativeMode ? mediaTrack(media) : (TRACKS[demoIndex] ?? EMPTY_TRACK())
  const hasMedia = nativeMode ? Boolean(media?.available) : true
  const nativeSessions = media?.sessions?.length
    ? media.sessions
    : media?.available && media.packageName
      ? [media as NativeMediaSession]
      : []
  const sources: MediaSource[] = nativeMode
    ? nativeSessions.map(mediaSource)
    : [{ id: track.id, label: 'Lumen demo', title: track.title, playing: demoPlaying }]
  const outputs: NativeAudioOutput[] = nativeMode
    ? media?.outputs ?? []
    : [{ id: 'browser-preview', name: 'This browser', type: 'Preview only', connected: true }]
  const playing = nativeMode ? Boolean(media?.playing) : demoPlaying
  const position = nativeMode ? Math.floor((media?.position ?? 0) / 1000) : demoPosition
  const progress = hasMedia && track.length > 0 ? Math.min(1, position / track.length) : 0
  const access = nativeMode ? Boolean(media?.access) : true
  const canPlay = nativeMode ? Boolean(media?.canPlay) : true
  const canNext = nativeMode ? Boolean(media?.canNext) : true
  const canPrev = nativeMode ? Boolean(media?.canPrev) : true
  const canSeek = nativeMode ? Boolean(media?.canSeek) : true

  const next = useCallback(() => {
    if (nativeMode) {
      mediaAction('next', 0, media?.packageName)
      return
    }
    if (TRACKS.length === 0) return
    const nextIndex = saved.shuffle ? Math.floor(Math.random() * TRACKS.length) : (demoIndex + 1) % TRACKS.length
    setSaved((prev) => ({ ...prev, trackId: TRACKS[nextIndex].id }))
    setDemoPosition(0)
    setDemoPlaying(true)
  }, [demoIndex, media?.packageName, nativeMode, saved.shuffle, setSaved])

  const prev = useCallback(() => {
    if (nativeMode) {
      mediaAction('prev', 0, media?.packageName)
      return
    }
    if (demoPosition > 4) {
      setDemoPosition(0)
      return
    }
    if (TRACKS.length === 0) return
    const prevIndex = (demoIndex - 1 + TRACKS.length) % TRACKS.length
    setSaved((prev) => ({ ...prev, trackId: TRACKS[prevIndex].id }))
    setDemoPosition(0)
  }, [demoIndex, demoPosition, media?.packageName, nativeMode, setSaved])

  useEffect(() => {
    if (nativeMode || !demoPlaying) return
    const id = window.setInterval(() => setDemoPosition((p) => p + 1), 1000)
    return () => window.clearInterval(id)
  }, [demoPlaying, nativeMode])

  useEffect(() => {
    if (nativeMode || !demoPlaying || demoPosition < track.length) return
    next()
  }, [demoPlaying, demoPosition, nativeMode, track.length, next])

  const play = useCallback(
    (id?: string) => {
      if (nativeMode) {
        mediaAction('play', 0, media?.packageName)
        return
      }
      if (id && !TRACKS.some((candidate) => candidate.id === id)) return
      if (id && id !== track.id) {
        setSaved((prev) => ({ ...prev, trackId: id }))
        setDemoPosition(0)
      }
      setDemoPlaying(true)
    },
    [media?.packageName, nativeMode, setSaved, track.id],
  )

  const togglePlay = useCallback(() => {
    if (nativeMode) {
      mediaAction('toggle', 0, media?.packageName)
      return
    }
    setDemoPlaying((value) => !value)
  }, [media?.packageName, nativeMode])

  const selectSource = useCallback(
    (packageName: string) => {
      if (!nativeMode) return
      selectMediaSession(packageName)
    },
    [nativeMode],
  )

  const seek = useCallback(
    (seconds: number) => {
      if (nativeMode) {
        mediaAction('seek', Math.round(seconds * 1000), media?.packageName)
        return
      }
      setDemoPosition(Math.max(0, Math.min(track.length, Math.round(seconds))))
    },
    [media?.packageName, nativeMode, track.length],
  )

  const like = useCallback(
    (id: string) => {
      // A MediaSession exposes no favourite API; keep this demo-only.
      if (nativeMode) return
      setSaved((prev) => ({
        ...prev,
        liked: prev.liked.includes(id) ? prev.liked.filter((l) => l !== id) : [...prev.liked, id],
      }))
    },
    [nativeMode, setSaved],
  )

  const toggleShuffle = useCallback(() => {
    if (nativeMode) return
    setSaved((prev) => ({ ...prev, shuffle: !prev.shuffle }))
  }, [nativeMode, setSaved])

  const value: PlayerValue = {
    tracks: nativeMode ? (hasMedia ? [track] : []) : TRACKS,
    track,
    sources,
    outputs,
    selectSource,
    playing,
    position,
    shuffle: nativeMode ? false : saved.shuffle,
    liked: saved.liked,
    hasMedia,
    native: nativeMode,
    access,
    canPlay,
    canNext,
    canPrev,
    canSeek,
    appLabel: media?.appLabel ?? '',
    play,
    togglePlay,
    next,
    prev,
    seek,
    like,
    toggleShuffle,
    progress,
  }

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export function usePlayer() {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider')
  return ctx
}

/* ------------------------------------------------------------------ */
/*  Library: notes, photos, events and messages                        */
/* ------------------------------------------------------------------ */

interface DataValue {
  notes: Note[]
  addNote: (note?: Partial<Note>) => string
  updateNote: (id: string, patch: Partial<Note>) => void
  deleteNote: (id: string) => void
  photos: Photo[]
  addPhoto: (photo: Omit<Photo, 'id' | 'created'>) => void
  deletePhoto: (id: string) => void
  events: CalendarEvent[]
  addEvent: (event: Omit<CalendarEvent, 'id'>) => void
  deleteEvent: (id: string) => void
  threads: Thread[]
  sendMessage: (threadId: string, text: string) => void
}

const DataContext = createContext<DataValue | null>(null)

const REPLIES = ['Got it — see you then.', 'Perfect, thanks!', 'Ha, exactly.', 'Sending it over now.', 'Sounds good to me.']

export function DataProvider({ children }: { children: ReactNode }) {
  const nativeMode = isNative()
  const [notes, setNotes] = usePersistent<Note[]>('lumen.notes.v1', nativeMode ? [] : demoNotes())
  const [photos, setPhotos] = usePersistent<Photo[]>('lumen.photos.v1', nativeMode ? [] : demoPhotos())
  const [events, setEvents] = usePersistent<CalendarEvent[]>('lumen.events.v1', nativeMode ? [] : seedEvents())
  const [threads, setThreads] = usePersistent<Thread[]>('lumen.threads.v1', nativeMode ? [] : seedThreads(Date.now()))

  const addNote = useCallback(
    (note?: Partial<Note>) => {
      const id = `note-${Date.now()}`
      const created: Note = {
        id,
        title: note?.title ?? '',
        body: note?.body ?? '',
        pinned: note?.pinned ?? false,
        updated: Date.now(),
      }
      setNotes((prev) => [created, ...prev])
      return id
    },
    [setNotes],
  )

  const updateNote = useCallback(
    (id: string, patch: Partial<Note>) =>
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch, updated: Date.now() } : n))),
    [setNotes],
  )

  const deleteNote = useCallback((id: string) => setNotes((prev) => prev.filter((n) => n.id !== id)), [setNotes])

  const addPhoto = useCallback(
    (photo: Omit<Photo, 'id' | 'created'>) => {
      setPhotos((prev) => [{ ...photo, id: `photo-${Date.now()}`, created: Date.now() }, ...prev].slice(0, 12))
    },
    [setPhotos],
  )

  const deletePhoto = useCallback((id: string) => setPhotos((prev) => prev.filter((p) => p.id !== id)), [setPhotos])

  const addEvent = useCallback(
    (event: Omit<CalendarEvent, 'id'>) => setEvents((prev) => [...prev, { ...event, id: `event-${Date.now()}` }]),
    [setEvents],
  )

  const deleteEvent = useCallback((id: string) => setEvents((prev) => prev.filter((e) => e.id !== id)), [setEvents])

  const sendMessage = useCallback(
    (threadId: string, text: string) => {
      const trimmed = text.trim()
      if (!trimmed) return
      const at = Date.now()
      setThreads((prev) =>
        prev.map((thread) =>
          thread.id === threadId
            ? { ...thread, messages: [...thread.messages, { id: `msg-${at}`, from: 'me', text: trimmed, at }] }
            : thread,
        ),
      )
      if (nativeMode) return
      // Simulated replies belong to the browser demo only.
      const reply = REPLIES[Math.floor(Math.random() * REPLIES.length)]
      window.setTimeout(() => {
        setThreads((prev) =>
          prev.map((thread) =>
            thread.id === threadId
              ? {
                  ...thread,
                  messages: [...thread.messages, { id: `reply-${Date.now()}`, from: 'them', text: reply, at: Date.now() }],
                }
              : thread,
          ),
        )
      }, 1600)
    },
    [nativeMode, setThreads],
  )

  const value: DataValue = {
    notes,
    addNote,
    updateNote,
    deleteNote,
    photos,
    addPhoto,
    deletePhoto,
    events,
    addEvent,
    deleteEvent,
    threads,
    sendMessage,
  }

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside DataProvider')
  return ctx
}

export function nextEventFor(events: CalendarEvent[]) {
  const today = dateKey(new Date())
  const upcoming = [...events]
    .filter((e) => e.date >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  return upcoming[0]
}

/** Re-export so the widget layer can show a stable player snapshot. */
export type { PlayerState }
export type { NativeApp }
