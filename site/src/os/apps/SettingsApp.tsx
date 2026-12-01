import { Check, ChevronRight, Palette, RotateCcw, ShieldCheck, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { ClockFace } from '../components/ClockFace'
import { AppHeader, AppIcon, Section, Segmented, SettingsRow, Sheet, Slider, Toggle } from '../components/ui'
import { Wallpaper } from '../components/Wallpaper'
import { WallpaperPicker, wallpaperName } from '../components/WallpaperPicker'
import { PlatformCheck } from '../components/PlatformCheck'
import { sequencePreview } from '../lib/charts'
import { composeSnapshot } from '../compose'
import { ThemePreview } from '../components/ThemePreview'
import { ACCENTS, CLOCK_FACES, HOME_WIDGETS, LOCK_WIDGETS, QUICK_TILES, REAL_WIDGETS, THEME_PRESETS } from '../defaults'
import { categorySummary } from '../lib/categories'
import { useNow } from '../lib/hooks'
import { MAX_BACKUP_BYTES, parseSmartLauncherBackup, type SLImportResult } from '../lib/smartlauncher'
import { parseTheme, serializeTheme } from '../lib/theme'
import { resizeWallpaper } from '../lib/wallpaper'
import {
  readWallpaper as readNativeWallpaper,
  type NativeSurfaceDiagnostics,
  type NativeWidgetDiagnostics,
} from '../native'
import { useData, useOS, usePlayer } from '../store'
import { DEVICE } from '../types'
import type { AppProps } from '../types'

type SettingsPage =
  | 'overview'
  | 'appearance'
  | 'home'
  | 'lock'
  | 'notifications'
  | 'access'
  | 'system'
  | 'diagnostics'
  | 'data'
  | 'about'

const SETTINGS_PAGE_META: Record<Exclude<SettingsPage, 'overview'>, { label: string; hint: string }> = {
  appearance: { label: 'Appearance', hint: 'Theme, wallpaper, icons and the theme file' },
  home: { label: 'Home & cover', hint: 'Layout, grid, folders and gestures' },
  lock: { label: 'Lock screen', hint: 'Clock face, lock widgets and always-on display' },
  notifications: { label: 'Notifications & quick', hint: 'Notification style and shade tiles' },
  access: { label: 'Access & security', hint: 'Text size, contrast, PIN and locked apps' },
  system: { label: 'System', hint: 'Brightness, volume and Android device access' },
  diagnostics: { label: 'Diagnostics & platform', hint: 'Widget host, surface resolution and the platform check' },
  data: { label: 'Import & backup', hint: 'Bring a Smart Launcher layout into Lumen' },
  about: { label: 'About', hint: 'Build, device and reset' },
}

const PAGE_FOR_SECTION: Record<string, SettingsPage> = {
  'settings-surface': 'overview',
  'settings-layout': 'home',
  'settings-home': 'home',
  'settings-gestures': 'home',
  'settings-lock': 'lock',
  'settings-notifications': 'notifications',
  'settings-quick': 'notifications',
  'settings-accessibility': 'access',
  'settings-security': 'access',
  'settings-system': 'system',
  'settings-device': 'system',
  'settings-compose': 'diagnostics',
  'settings-widget-diagnostics': 'diagnostics',
  'settings-surface-diagnostics': 'diagnostics',
  'settings-platform': 'diagnostics',
  'settings-import': 'data',
  'settings-about': 'about',
}

const COVER_LAYOUTS = [
  { id: 'glance', name: 'Glance', detail: 'Battery, media and quick controls', widgets: ['battery', 'music', 'quick'], cols: 2 as const },
  { id: 'media', name: 'Media first', detail: 'Now playing leads the stack', widgets: ['music', 'battery', 'quick'], cols: 2 as const },
  { id: 'apps', name: 'Apps first', detail: 'One glance card, three apps across', widgets: ['battery'], cols: 3 as const },
] as const

const jsxValue = (value: number | null) => (value == null ? 'Unavailable' : `${value}%`)

const surfaceName = (surface: string) => (surface === 'main' ? 'Inner screen' : 'Cover screen')

const consentLabel = (binding: string) => {
  switch (binding) {
    case 'permission':
      return 'Waiting for Android permission'
    case 'configure':
      return 'Provider configuration open'
    case 'bound':
      return 'Granted — widget live'
    case 'failed':
      return 'Grant could not be completed'
    case 'unbound':
      return 'Not requested'
    default:
      return 'No native host'
  }
}

function openEditorialLauncher() {
  const url = new URL(window.location.href)
  url.searchParams.delete('legacy')
  url.searchParams.delete('revamp')
  window.location.assign(url.toString())
}

const clockLabel = (timestamp: number) =>
  timestamp > 0
    ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'No layout reported'

function WidgetDiagnostics({ nativeMode, diagnostics }: { nativeMode: boolean; diagnostics?: NativeWidgetDiagnostics }) {
  const surfaces = diagnostics?.surfaces ?? []
  return (
    <div className="widget-diagnostics" data-widget-diagnostics={nativeMode ? 'native' : 'browser'}>
      {['main', 'cover'].map((key) => {
        const surface = surfaces.find((row) => row.surface === key)
        const widgets = surface?.widgets ?? []
        const providers = widgets.map((widget) => `${widget.name} (${widget.key})`).join(' · ')
        const sizes = widgets
          .filter((widget) => widget.grantedWidthDp != null && widget.grantedHeightDp != null)
          .map((widget) => `${widget.name}: ${widget.grantedWidthDp} × ${widget.grantedHeightDp} dp`)
          .join(' · ')
        const latest = Math.max(surface?.lastLayoutAt ?? 0, ...widgets.map((widget) => widget.lastLayoutAt ?? 0))
        const updates = widgets.reduce((total, widget) => total + widget.remoteViewsUpdates, 0)
        return (
          <div className="settings-block widget-diagnostics-surface" data-widget-surface={key} key={key}>
            <div className="settings-label">
              {surfaceName(key)}
              <span>{nativeMode ? (surface?.attached ? 'Native host attached' : 'Host not attached') : 'Browser preview — no native host'}</span>
            </div>
            <SettingsRow
              title="Provider"
              detail={nativeMode ? providers || 'No AppWidgetProvider bound on this surface' : 'Native providers are only available inside the installed APK'}
              right={<span className="settings-tag">{nativeMode ? `${widgets.length} bound` : '—'}</span>}
            />
            <SettingsRow
              title="Binding consent"
              detail={nativeMode ? `${consentLabel(surface?.binding ?? '')} · host state: ${surface?.binding ?? 'unavailable'}` : 'Not available in the browser fallback'}
              right={<span className={`settings-tag ${surface?.binding === 'bound' ? 'is-ok' : 'is-warn'}`}>{nativeMode ? (surface?.binding ?? 'unavailable') : '—'}</span>}
            />
            {surface?.lastError && (
              <SettingsRow
                title="Last error"
                detail={surface.lastError}
                right={<span className="settings-tag is-warn">Reported</span>}
              />
            )}
            <SettingsRow
              title="Granted size"
              detail={nativeMode ? sizes || 'No size granted until a widget is placed' : 'No native widget size in the browser fallback'}
              right={<span className="settings-tag">{nativeMode ? `${surface?.boundCount ?? 0} widget${(surface?.boundCount ?? 0) === 1 ? '' : 's'}` : '—'}</span>}
            />
            <SettingsRow
              title="Last layout / reflow"
              detail={nativeMode ? `${clockLabel(latest)} · ${updates} RemoteViews update${updates === 1 ? '' : 's'}` : 'No native layout or reflow in the browser fallback'}
              right={<span className="settings-tag">{nativeMode ? (latest > 0 ? 'Live' : 'Waiting') : '—'}</span>}
            />
          </div>
        )
      })}
    </div>
  )
}

const SURFACE_SIGNALS: Record<string, string> = {
  forced: 'Caller override (lumen.surface)',
  'display-id': 'Display id — window is not on the default panel',
  'display-size': 'Display panel size reported by the platform',
  'fold-state': 'Fold state reported by the platform',
  'aspect-fallback': 'Window aspect ratio — last resort only',
  unknown: 'Nothing usable reported; kept the loaded surface',
}

const triggerLabel = (trigger: string) => trigger.replace(/-/g, ' ')

function ComposeDiagnostics() {
  const snapshot = composeSnapshot()
  return (
    <div className="widget-diagnostics" data-compose-diagnostics={snapshot.renderer ? 'renderer' : 'fallback'}>
      {(['cover', 'main'] as const).map((key) => {
        const state = snapshot.surfaces[key]
        const label =
          state.status === 'fallback'
            ? 'Path: fallback to legacy'
            : state.status === 'rendered'
              ? 'Path: composition'
              : state.status === 'legacy'
                ? 'Path: legacy'
                : 'Path: not opened yet'
        return (
          <div
            className="settings-block widget-diagnostics-surface"
            data-compose-surface={key}
            data-compose-flag={state.flag ? 'on' : 'off'}
            data-compose-path={state.path}
            data-compose-status={state.status}
            key={key}
          >
            <div className="settings-label">
              {surfaceName(key)}
              <span>{state.key}</span>
            </div>
            <SettingsRow
              title="Composition flag"
              detail={
                state.flag
                  ? 'On — the shell calls the composition entry point for this surface only'
                  : 'Off — the legacy surface renders and no composition markup is added'
              }
              right={<span className={`settings-tag ${state.flag ? 'is-ok' : ''}`}>{state.flag ? 'On' : 'Off'}</span>}
            />
            <SettingsRow title={label} detail={state.reason} right={<span className="settings-tag">{state.path === 'compose' ? 'Compose' : 'Legacy'}</span>} />
          </div>
        )
      })}
      <SettingsRow
        title="Renderer"
        detail={
          snapshot.renderer
            ? `${snapshot.renderer} is registered for ${snapshot.rendererSurfaces.map(surfaceName).join(' and ') || 'no surface'}. The cover face paints the cover from its own document; ?legacy=1 keeps the legacy screen on that surface instead.`
            : 'No composition renderer is registered yet; Phase 2 supplies it and the enabled flags paint through this same entry point.'
        }
        right={<span className="settings-tag">{snapshot.renderer ?? 'Phase 2'}</span>}
      />
    </div>
  )
}

function DataColourDiagnostics() {
  const { s } = useOS()
  const mode = s.theme === 'light' ? 'light' : 'dark'
  return (
    <div className="widget-diagnostics" data-data-colour={mode}>
      {sequencePreview(mode).map((row) => (
        <div className="settings-block" data-data-sequence={row.kind} key={row.kind}>
          <div className="settings-label">
            {row.label}
            <span>{mode} surface</span>
          </div>
          <div className="data-swatches" aria-hidden>
            {row.steps.map((step, index) => (
              <span
                key={index}
                className="data-swatch"
                style={{ background: step.fill, borderColor: step.border ?? 'transparent' }}
              />
            ))}
          </div>
        </div>
      ))}
      <SettingsRow
        title="Contrast"
        detail="Every step clears 3:1 against the widget surface it is used on. The divergent centre stays quiet and carries a 3:1 border instead."
        right={<span className="settings-tag is-ok">3:1</span>}
      />
    </div>
  )
}

function SurfaceDiagnostics({
  nativeMode,
  diagnostics,
  surface,
}: {
  nativeMode: boolean
  diagnostics: NativeSurfaceDiagnostics | null
  surface: 'main' | 'cover'
}) {
  const display = diagnostics?.display
  const window = diagnostics?.window
  const signal = diagnostics?.signal ?? ''
  const chosen = diagnostics?.surface ?? surface
  if (!nativeMode || !diagnostics?.available) {
    return (
      <div className="settings-block widget-diagnostics-surface surface-diagnostics" data-surface-diagnostics="browser">
        <div className="settings-label">
          This window
          <span>No platform display bridge in the browser</span>
        </div>
        <SettingsRow
          title="Chosen surface"
          detail="Unavailable in the browser demo. The installed app asks Android which display its window is on and records the answer here."
          right={<span className="settings-tag is-warn">Browser</span>}
        />
        <SettingsRow
          title="Display id, mode and fold state"
          detail="The browser has no Activity, DisplayManager or DeviceStateManager, so Lumen shows nothing instead of inventing a display."
          right={<span className="settings-tag">—</span>}
        />
        <SettingsRow
          title="Driving signal"
          detail="In the APK: forced intent, display id, display panel size, then window aspect only as a fallback."
          right={<span className="settings-tag">APK only</span>}
        />
      </div>
    )
  }
  const mode = display?.modeWidth && display?.modeHeight
    ? `${display.modeWidth} × ${display.modeHeight} px`
    : display?.panelWidth && display?.panelHeight
      ? `${display.panelWidth} × ${display.panelHeight} px`
      : 'Not reported'
  const displays = (diagnostics.displays ?? [])
    .map((row) => `#${row.id} ${row.name} ${row.width && row.height ? `${row.width} × ${row.height}` : ''} ${row.state}`.replace(/\s+/g, ' ').trim())
    .join(' · ')
  const foldState = diagnostics.foldState ?? 'unknown'
  const foldDetail = diagnostics.foldStateSource === 'display'
    ? 'Derived from the occupied display; Android exposes no fold-state API to this build'
    : diagnostics.foldStateDetail ?? 'Not reported'
  const recent = (diagnostics.triggers ?? []).slice(0, 3)
    .map((row) => `${triggerLabel(row.trigger)} → ${row.surface} (${row.signal})`)
    .join(' · ')
  return (
    <div className="settings-block widget-diagnostics-surface surface-diagnostics" data-surface-diagnostics="native" data-driven-surface={chosen} data-signal={signal}>
      <div className="settings-label">
        This window
        <span>{diagnostics.forced ? 'Forced by the launch intent' : `Decided by ${signal || 'unknown'}`}</span>
      </div>
      <SettingsRow
        title="Chosen surface"
        detail={diagnostics.reason ?? 'No reason recorded'}
        right={<span className="settings-tag is-ok">{surfaceName(chosen)}</span>}
      />
      <SettingsRow
        title="Driving signal"
        detail={SURFACE_SIGNALS[signal] ?? signal}
        right={<span className="settings-tag">{signal || 'unknown'}</span>}
      />
      <SettingsRow
        title="Display"
        detail={display?.id == null
          ? 'Android did not report a display'
          : `#${display.id} ${display.name ?? ''} · mode ${mode} · ${display.rotation ?? 0}° · ${display.refreshRate ?? '—'} Hz · ${display.private ? 'private' : 'shared'}${display.presentation ? ' · presentation' : ''}`}
        right={<span className="settings-tag">{display?.isDefault ? 'Default' : display?.id == null ? '—' : `#${display.id}`}</span>}
      />
      <SettingsRow
        title="Fold state"
        detail={foldDetail}
        right={<span className={`settings-tag ${foldState === 'folded' ? 'is-ok' : ''}`}>{foldState}</span>}
      />
      <SettingsRow
        title="What Android does not expose"
        detail="The public folding API is Jetpack WindowManager, which this APK does not link, and DeviceStateManager is a SystemApi. Lumen states the source of the fold reading instead of showing a raw value as a fold state."
        right={<span className="settings-tag">Declared</span>}
      />
      <SettingsRow
        title="Window"
        detail={`${window?.width ?? 0} × ${window?.height ?? 0} px · ${window?.densityDpi ?? 0} dpi · aspect ${window?.aspectRatio ?? 0}`}
        right={<span className="settings-tag">{chosen === 'main' ? 'Inner' : 'Cover'}</span>}
      />
      <SettingsRow
        title="Active displays"
        detail={displays || 'DisplayManager reported no displays'}
        right={<span className="settings-tag">{(diagnostics.displays ?? []).length}</span>}
      />
      <SettingsRow
        title="Re-evaluations"
        detail={`${diagnostics.evaluations ?? 0} resolutions · ${diagnostics.changes ?? 0} surface changes · last trigger: ${triggerLabel(diagnostics.lastTrigger ?? 'none')}${recent ? ` · ${recent}` : ''}`}
        right={<span className="settings-tag">{diagnostics.recreates ?? 0} rebuild{(diagnostics.recreates ?? 0) === 1 ? '' : 's'}</span>}
      />
    </div>
  )
}

export function SettingsApp({ close }: AppProps) {
  const {
    s,
    apps,
    nativeMode,
    nativeWidgets,
    surfaceDiagnostics,
    surface,
    set,
    update,
    reset,
    sys,
    notifications,
    clearNotifications,
    setDnd,
    setFlashlight,
    setBrightness,
    setVolume,
    setRotationLock,
    requestDndAccess,
    requestWriteSettings,
    requestCameraAccess,
    toast,
    accentName,
    openApp,
    openSettings,
    settingsSection,
    requestNotificationAccess,
    requestBluetoothAccess,
    setPin,
    removePin,
    toggleLockedApp,
  } = useOS()
  const { photos } = useData()
  const { track } = usePlayer()
  const now = useNow(30_000)
  const [confirm, setConfirm] = useState(false)
  const [wallNotice, setWallNotice] = useState('')
  const [importResult, setImportResult] = useState<SLImportResult | null>(null)
  const [importing, setImporting] = useState(false)
  const [themeJson, setThemeJson] = useState('')
  const [themeNotice, setThemeNotice] = useState('')
  const [themeError, setThemeError] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [folderApps, setFolderApps] = useState<string[]>([])
  const [pinDraft, setPinDraft] = useState('')
  const [pinBusy, setPinBusy] = useState(false)
  const [pinNotice, setPinNotice] = useState('')
  const [pinNoticeError, setPinNoticeError] = useState(false)
  const [page, setPage] = useState<SettingsPage>('overview')
  const settingsScroll = useRef<HTMLDivElement>(null)
  const backupInput = useRef<HTMLInputElement>(null)
  const themeInput = useRef<HTMLInputElement>(null)
  const androidMajor = Number.parseInt(sys.androidVersion ?? '', 10)
  const wallpaperRestricted = nativeMode && Number.isFinite(androidMajor) && androidMajor >= 13
  const adoptWallpaperRef = useRef<() => void>(() => {})

  useEffect(() => {
    // Android <= 12 needs READ_EXTERNAL_STORAGE for getDrawable(). The bridge
    // asks for it; once granted, finish the adoption without another tap.
    const onPermission = (event: Event) => {
      const granted = (event as CustomEvent<{ granted?: boolean }>).detail?.granted
      if (granted) {
        adoptWallpaperRef.current()
        return
      }
      setWallNotice('Photo access was denied. Choose an image below, or allow Photos and media access for Lumen in Android settings.')
    }
    window.addEventListener('lumen:wallpaper-permission', onPermission)
    return () => window.removeEventListener('lumen:wallpaper-permission', onPermission)
  }, [])

  const lockCatalog = nativeMode ? REAL_WIDGETS : LOCK_WIDGETS
  const homeCatalog = nativeMode ? REAL_WIDGETS : HOME_WIDGETS

  const toggleWidget = (key: 'lockWidgets' | 'homeWidgets', id: string) => {
    const list = s[key]
    if (list.includes(id)) {
      if (list.length === 1) {
        toast('Keep at least one widget')
        return
      }
      set(key, list.filter((item) => item !== id))
    } else {
      set(key, [...list, id])
    }
  }

  const styleUpdate = (patch: Partial<typeof s>) => update({ ...patch, themePreset: 'custom' })

  const applyPreset = (preset: (typeof THEME_PRESETS)[number]) => {
    update({
      theme: preset.theme,
      accent: preset.accent,
      accent2: preset.accent2,
      wallpaper: preset.wallpaper,
      wallDim: preset.wallDim,
      font: preset.font,
      corner: preset.corner,
      iconStyle: preset.iconStyle,
      themePreset: preset.id,
    })
    toast(`${preset.name} applied`)
  }

  const applyCoverLayout = (layout: (typeof COVER_LAYOUTS)[number]) => {
    update({ homeWidgets: [...layout.widgets], gridCols: layout.cols, themePreset: 'custom' })
    toast(`${layout.name} cover layout applied`)
  }

  const exportTheme = async () => {
    const json = serializeTheme(s, surface)
    setThemeJson(json)
    setThemeError(false)
    try {
      await navigator.clipboard?.writeText(json)
      setThemeNotice('Theme JSON ready and copied. Save it anywhere; import it to restore this exact state.')
    } catch {
      setThemeNotice('Theme JSON ready below. Select it to copy, then import it on any Lumen screen.')
    }
  }

  const importTheme = async (file: File) => {
    try {
      const parsed = parseTheme(await file.text())
      update(parsed.patch)
      setThemeJson(serializeTheme({ ...s, ...parsed.patch }, surface))
      setThemeError(false)
      setThemeNotice(`Imported a ${parsed.surface === 'main' ? 'inner screen' : 'cover'} theme. Every token below is now this surface’s state.`)
      toast('Theme imported')
    } catch (error) {
      setThemeError(true)
      setThemeNotice(error instanceof Error ? error.message : 'That theme could not be imported.')
      setThemeJson('')
    }
  }

  const activePreset = THEME_PRESETS.find(
    (preset) =>
      s.theme === preset.theme &&
      s.accent.toLowerCase() === preset.accent.toLowerCase() &&
      s.accent2.toLowerCase() === preset.accent2.toLowerCase() &&
      s.wallpaper === preset.wallpaper &&
      s.wallDim === preset.wallDim &&
      s.font === preset.font &&
      s.corner === preset.corner &&
      s.iconStyle === preset.iconStyle,
  )

  const toggleDock = (id: string) => {
    if (s.dock.includes(id)) {
      set('dock', s.dock.filter((item) => item !== id))
      return
    }
    if (s.dock.length >= 4) {
      toast('The dock holds four apps')
      return
    }
    set('dock', [...s.dock, id])
  }

  const toggleHome = (id: string) => {
    if (s.home.includes(id)) set('home', s.home.filter((item) => item !== id))
    else set('home', [...s.home, id])
  }

  const toggleHidden = (id: string) => {
    set('hidden', s.hidden.includes(id) ? s.hidden.filter((item) => item !== id) : [...s.hidden, id])
  }

  const deleteFolder = (id: string) => {
    update({ folders: s.folders.filter((folder) => folder.id !== id), home: s.home.filter((entry) => entry !== id) })
  }

  const createFolder = () => {
    const picks = folderApps.filter((id) => apps.some((app) => app.id === id))
    if (picks.length < 2) {
      toast('Pick at least two apps for a folder')
      return
    }
    const id = `folder:${Date.now().toString(36)}`
    const folder = { id, name: folderName.trim() || 'Folder', apps: picks }
    update({ folders: [...s.folders, folder], home: [...s.home.filter((entry) => !picks.includes(entry)), id] })
    setFolderName('')
    setFolderApps([])
    toast(`${folder.name} added to the cover`)
  }

  const moveTile = (index: number, delta: number) => {
    const next = [...s.quickTiles]
    const to = index + delta
    if (to < 0 || to >= next.length) return
    const [moved] = next.splice(index, 1)
    next.splice(to, 0, moved)
    set('quickTiles', next)
  }

  /* Page order is the home array cut into viewport-sized chunks. Moving a page
     swaps whole chunks, so what the first swipe shows changes immediately. */
  const pageRows = surface === 'main' ? 4 : s.appLabelScale > 1.1 ? 2 : 3
  const perPage = s.gridCols * pageRows
  const visibleHome =
    surface === 'main' && s.home.length === 0
      ? apps.filter((app) => !s.hidden.includes(app.id)).map((app) => app.id)
      : s.home
  const homePages: string[][] = []
  for (let index = 0; index < visibleHome.length; index += perPage) {
    homePages.push(visibleHome.slice(index, index + perPage))
  }
  const entryName = (id: string) =>
    id.startsWith('folder:')
      ? s.folders.find((folder) => folder.id === id)?.name ?? 'Folder'
      : apps.find((app) => app.id === id)?.name ?? id
  const movePage = (index: number, delta: number) => {
    const to = index + delta
    if (to < 0 || to >= homePages.length) return
    const next = homePages.map((page) => [...page])
    ;[next[index], next[to]] = [next[to], next[index]]
    set('home', next.flat())
  }
  const moveDock = (index: number, delta: number) => {
    const to = index + delta
    if (to < 0 || to >= s.dock.length) return
    const next = [...s.dock]
    ;[next[index], next[to]] = [next[to], next[index]]
    set('dock', next)
  }

  const applyWallpaper = (data: string, note: string) => {
    update({ wallpaper: 'custom', customWallpaper: data, themePreset: 'custom' })
    setWallNotice(note)
    toast('Wallpaper applied')
  }

  const adoptWallpaper = async () => {
    const result = readNativeWallpaper()
    if (!result.available || !result.data) {
      setWallNotice(
        result.reason === 'android_restricted'
          ? 'Android 13+ blocks apps from reading the current wallpaper. Choose the same image below; it is applied to the home and cover surfaces.'
          : result.detail || 'Android did not return the wallpaper. Choose an image below.',
      )
      return
    }
    try {
      applyWallpaper(await resizeWallpaper(result.data), 'Applied from Android’s current wallpaper.')
    } catch {
      setWallNotice('Android returned the wallpaper, but it could not be decoded. Choose an image below.')
    }
  }

  useEffect(() => {
    adoptWallpaperRef.current = () => void adoptWallpaper()
  })

  const importBackup = async (file: File) => {
    setImporting(true)
    try {
      // Check before arrayBuffer(): reading a multi-gigabyte file would OOM
      // the WebView before the parser ever gets to its own size ceiling.
      if (file.size > MAX_BACKUP_BYTES) {
        setImportResult({
          ok: false,
          fileName: file.name,
          format: 'unknown',
          patch: {},
          applied: [],
          unmapped: [],
          notes: [],
          error: 'That backup is larger than 250 MB. Export a smaller Smart Launcher backup and try again.',
        })
        return
      }
      const result = parseSmartLauncherBackup(new Uint8Array(await file.arrayBuffer()), file.name)
      let patch = { ...result.patch }
      if (patch.customWallpaper) {
        try {
          patch = { ...patch, customWallpaper: await resizeWallpaper(patch.customWallpaper) }
        } catch {
          const { customWallpaper: _wallpaper, ...rest } = patch
          void _wallpaper
          patch = rest
          delete patch.wallpaper
          result.applied = result.applied.filter((item) => item.field !== 'wallpaper')
          result.unmapped = [...result.unmapped, { field: 'wallpaper', reason: 'The backup wallpaper could not be decoded.' }]
        }
      }
      result.patch = patch
      setImportResult(result)
      if (result.ok && Object.keys(patch).length > 0) {
        update(patch)
        toast(`Imported ${result.applied.length} mapped item${result.applied.length === 1 ? '' : 's'}`)
      }
    } catch {
      setImportResult({
        ok: false,
        fileName: file.name,
        format: 'unknown',
        patch: {},
        applied: [],
        unmapped: [],
        notes: [],
        error: 'The backup could not be read. Export a new .slbk file from Smart Launcher and try again.',
      })
    } finally {
      setImporting(false)
    }
  }

  const wallName = wallpaperName({ id: s.wallpaper, custom: s.customWallpaper })
  const categories = categorySummary(apps, s)

  useEffect(() => {
    if (!settingsSection) return
    const targetPage = PAGE_FOR_SECTION[settingsSection]
    if (targetPage) setPage(targetPage)
    const timer = window.setTimeout(() => {
      const target = document.getElementById(settingsSection)
      if (!target) return
      target.scrollIntoView({ block: 'start' })
      target.classList.add('is-search-target')
      window.setTimeout(() => target.classList.remove('is-search-target'), 1600)
    }, 100)
    return () => window.clearTimeout(timer)
  }, [settingsSection])

  const renameCategory = (key: string, value: string) => {
    const next = { ...s.categoryNames }
    const name = value.trim()
    if (name && name !== key) next[key] = name
    else delete next[key]
    set('categoryNames', next)
  }

  const toggleCategory = (key: string) => {
    set(
      'disabledCategories',
      s.disabledCategories.includes(key)
        ? s.disabledCategories.filter((item) => item !== key)
        : [...s.disabledCategories, key],
    )
  }

  const savePin = async () => {
    setPinBusy(true)
    const ok = await setPin(pinDraft)
    setPinBusy(false)
    setPinDraft('')
    setPinNotice(ok ? 'PIN saved for this screen' : '')
    setPinNoticeError(!ok)
  }

  const goPage = (next: SettingsPage) => {
    setPage(next)
    window.requestAnimationFrame(() => settingsScroll.current?.scrollTo({ top: 0, behavior: 'auto' }))
  }

  return (
    <div className="app settings-app" data-settings-page={page}>
      <AppHeader
        title={page === 'overview' ? 'Settings' : SETTINGS_PAGE_META[page].label}
        subtitle={
          page === 'overview'
            ? `${surfaceName(surface)} · choose a category`
            : `${surfaceName(surface)} · ${SETTINGS_PAGE_META[page].hint}`
        }
        onBack={page === 'overview' ? close : () => goPage('overview')}
        right={
          page === 'overview' ? undefined : (
            <button type="button" className="settings-all" onClick={() => goPage('overview')}>
              All settings
            </button>
          )
        }
      />
      <div className="app-scroll settings-scroll" ref={settingsScroll}>
        <Section
          id="settings-surface"
          title="Settings"
          hint="Pick a page. Each display keeps its own layout, appearance and security."
          when={page === 'overview'}
        >
          <p className="settings-sublabel">Make it yours</p>
          <SettingsRow
            ariaLabel="Open Appearance settings"
            title="Appearance"
            detail="Theme, accent, wallpaper, app icon shape, grid and theme files"
            right={<span className="settings-tag">{activePreset?.name ?? 'Custom'}</span>}
            onClick={() => goPage('appearance')}
          />
          <SettingsRow
            ariaLabel="Open Home and cover settings"
            title="Home & cover"
            detail="Layout editor, grid, folders and swipe gestures"
            right={<span className="settings-tag">{s.gridCols} up</span>}
            onClick={() => goPage('home')}
          />
          <SettingsRow
            ariaLabel="Open Lock screen settings"
            title="Lock screen"
            detail="Clock face, lock widgets and always-on display"
            right={<ChevronRight size={22} />}
            onClick={() => goPage('lock')}
          />
          <SettingsRow
            ariaLabel="Open Notifications and quick settings"
            title="Notifications & quick"
            detail="Notification style, grouping and the shade tiles"
            right={<span className="settings-tag">{s.notifStyle}</span>}
            onClick={() => goPage('notifications')}
          />
          <p className="settings-sublabel">System</p>
          <SettingsRow
            ariaLabel="Open Access and security settings"
            title="Access & security"
            detail="Text size, contrast, app PIN and locked apps"
            right={<span className="settings-tag">{s.pinHash ? 'PIN set' : 'Open'}</span>}
            onClick={() => goPage('access')}
          />
          <SettingsRow
            ariaLabel="Open System settings"
            title="System"
            detail="Brightness, media volume and Android device access"
            right={<span className="settings-tag">{sys.brightness == null ? '—' : `${sys.brightness}%`}</span>}
            onClick={() => goPage('system')}
          />
          <p className="settings-sublabel">Tools</p>
          <SettingsRow
            ariaLabel="Open Diagnostics and platform settings"
            title="Diagnostics & platform"
            detail="Widget host, surface resolution and the twelve-feature platform check"
            right={<span className="settings-tag">{nativeMode ? 'Native' : 'Browser'}</span>}
            onClick={() => goPage('diagnostics')}
          />
          <SettingsRow
            ariaLabel="Open Import and backup settings"
            title="Import & backup"
            detail="Bring a Smart Launcher layout into Lumen"
            right={<span className="settings-tag">.slbk</span>}
            onClick={() => goPage('data')}
          />
          <SettingsRow
            ariaLabel="Open About settings"
            title="About"
            detail="Build, device details and reset"
            right={<span className="settings-tag">v{DEVICE.version}</span>}
            onClick={() => goPage('about')}
          />
        </Section>

        <Section
          id="settings-layout"
          when={page === 'home'}
          title={surface === 'main' ? 'Inner screen layout' : 'Cover layout'}
          hint="Compose the widgets yourself, on either display."
        >
          <SettingsRow
            title="Edit my layout"
            detail={`Add, remove and reorder widgets on the ${surface === 'main' ? 'inner screen' : 'cover'}, then tune its style`}
            right={<ChevronRight size={22} />}
            onClick={() => openApp('layout')}
          />
          {nativeMode && (
            <SettingsRow
              title="Real Android widgets"
              detail="Bind installed AppWidgetHost providers. They are live native views over the launcher, not screenshots."
              right={<ChevronRight size={22} />}
              onClick={() => openApp('layout')}
            />
          )}
        </Section>

        <Section
          when={page === 'diagnostics'}
          id="settings-compose"
          title="Composition flag"
          hint="Per-surface Phase 0 switch. Off keeps the legacy surface; on calls the composition entry point and records an explicit fallback until Phase 2."
        >
          <ComposeDiagnostics />
        </Section>

        <Section
          when={page === 'diagnostics'}
          id="settings-editions"
          title="Lumen Editions"
          hint="The editorial launcher is the default Home. Six art directions, twelve original patterns, the composed hero and the Folio lock surface all share this local state."
        >
          <SettingsRow
            title="Open editorial launcher"
            detail="Leaves this diagnostics page for the Folio Home. Looks and Studio remain available from the masthead; state stays under lumen.editorial.*."
            right={<span className="settings-tag">Open</span>}
            onClick={openEditorialLauncher}
          />
        </Section>

        <Section
          when={page === 'diagnostics'}
          id="settings-data-colour"
          title="Data colour"
          hint="The data-visualisation palette is its own namespace: five hues, steps checked at 3:1, and three sequence types. Charts never borrow the signal accent."
        >
          <DataColourDiagnostics />
        </Section>

        <Section
          when={page === 'diagnostics'}
          id="settings-widget-diagnostics"
          title="Widget host diagnostics"
          hint="Live AppWidgetHost state for both surfaces: provider, binding consent, granted size and the last layout/reflow."
        >
          <WidgetDiagnostics nativeMode={nativeMode} diagnostics={nativeWidgets.diagnostics} />
        </Section>

        <Section
          when={page === 'diagnostics'}
          id="settings-surface-diagnostics"
          title="Cover surface"
          hint="Which display this launcher window is on, which platform signal decided it, and the fold state behind it."
        >
          <SurfaceDiagnostics nativeMode={nativeMode} diagnostics={surfaceDiagnostics} surface={surface} />
        </Section>

        {nativeMode && (
          <Section when={page === 'system'} id="settings-device" title="Device access" hint="Android grants these to the launcher at runtime. Until then the cover shows an honest empty state.">
            <SettingsRow
              title="Default launcher"
              detail="Choose Android's Home app. Lumen and your current launcher stay installed, each with its own layout and data."
              right={<span className="settings-tag">Choose</span>}
              onClick={() => openSettings('home')}
            />
            <SettingsRow
              title="Notification access"
              detail={
                sys.notificationAccess
                  ? sys.listenerConnected === false
                    ? 'Granted — waiting for Android to connect the listener'
                    : 'Granted — real notifications and media sessions are visible'
                  : 'Off — the cover cannot read notifications or media sessions'
              }
              right={<span className={`settings-tag ${sys.notificationAccess ? 'is-ok' : 'is-warn'}`}>{sys.notificationAccess ? 'Granted' : 'Allow'}</span>}
              onClick={requestNotificationAccess}
            />
            {sys.notificationAccess && (
              <SettingsRow
                title="Listener connection"
                detail={
                  sys.listenerConnected
                    ? 'Connected to the Android notification service'
                    : 'Not connected yet — Android reconnects listeners on its own schedule'
                }
                right={<span className={`settings-tag ${sys.listenerConnected ? 'is-ok' : 'is-warn'}`}>{sys.listenerConnected ? 'Live' : 'Waiting'}</span>}
                onClick={requestNotificationAccess}
              />
            )}
            <SettingsRow
              title="Media sessions"
              detail={sys.mediaAccess ? 'Available through the notification listener' : 'Needs notification access'}
              right={<span className="settings-tag">{sys.mediaAccess ? 'Live' : 'Blocked'}</span>}
            />
            <SettingsRow
              title="Bluetooth permission"
              detail={sys.bluetoothPermission ? 'Nearby-device access is granted' : 'Needed to read the radio state on Android 12+'}
              right={<span className={`settings-tag ${sys.bluetoothPermission ? 'is-ok' : 'is-warn'}`}>{sys.bluetoothPermission ? 'Granted' : 'Allow'}</span>}
              onClick={requestBluetoothAccess}
            />
            {!sys.bluetoothPermission && (
              <SettingsRow
                title="App permissions"
                detail="Open Android app settings if the permission prompt no longer appears"
                right={<ChevronRight size={22} />}
                onClick={() => openSettings('app')}
              />
            )}
            <SettingsRow
              title="Wi-Fi control"
              detail="Android does not allow a third-party launcher to toggle Wi-Fi. The tile is disabled rather than sending you to a full Settings page."
              right={<span className="settings-tag is-warn">Blocked</span>}
            />
            <SettingsRow
              title="Bluetooth control"
              detail="Android does not allow a launcher to toggle Bluetooth. Lumen only reads the radio state."
              right={<span className="settings-tag is-warn">Blocked</span>}
            />
            <SettingsRow
              title="Airplane control"
              detail="Airplane mode is reserved for system apps; the tile is disabled and never pretends to switch it."
              right={<span className="settings-tag is-warn">Blocked</span>}
            />
            <SettingsRow
              title="Do Not Disturb control"
              detail={sys.dndAccess ? 'Allowed by Android notification-policy access; toggling happens in place.' : 'Disabled until Android grants notification-policy access.'}
              right={<span className={`settings-tag ${sys.dndAccess ? 'is-ok' : 'is-warn'}`}>{sys.dndAccess ? 'Allowed' : 'Blocked'}</span>}
              onClick={sys.dndAccess ? undefined : requestDndAccess}
            />
            <SettingsRow
              title="Brightness & rotation"
              detail={sys.writeSettings ? 'Allowed by Android “Modify system settings”; sliders and rotation lock write and re-read the system value.' : 'Disabled until Android grants “Modify system settings”.'}
              right={<span className={`settings-tag ${sys.writeSettings ? 'is-ok' : 'is-warn'}`}>{sys.writeSettings ? 'Allowed' : 'Blocked'}</span>}
              onClick={sys.writeSettings ? undefined : requestWriteSettings}
            />
            <SettingsRow
              title="Flashlight camera access"
              detail={sys.cameraPermission ? (sys.flashlightAvailable ? 'Camera permission granted; torch API available.' : 'No rear flash was reported by this device.') : 'Disabled until camera permission is granted.'}
              right={<span className={`settings-tag ${sys.cameraPermission && sys.flashlightAvailable ? 'is-ok' : 'is-warn'}`}>{sys.cameraPermission ? (sys.flashlightAvailable ? 'Ready' : 'No flash') : 'Allow'}</span>}
              onClick={sys.cameraPermission ? undefined : requestCameraAccess}
            />
            <SettingsRow title="Notification listener settings" detail="Needed only to read notifications and media sessions" right={<ChevronRight size={22} />} onClick={() => openSettings('notifications')} />
          </Section>
        )}

        <Section id="settings-import" when={page === 'data'} title="Import from Smart Launcher" hint="Reads the .slbk export in memory. A bad file leaves Lumen untouched.">
          <SettingsRow
            title="Import from Smart Launcher"
            detail={importing ? 'Reading the backup…' : 'Choose the .slbk file exported from Smart Launcher settings'}
            right={<span className={`settings-tag ${importing ? 'is-warn' : ''}`}>{importing ? 'Reading' : 'Import'}</span>}
            onClick={() => backupInput.current?.click()}
          />
          <input
            ref={backupInput}
            className="hidden-input"
            type="file"
            accept=".slbk,application/zip,application/octet-stream,application/x-zip-compressed"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void importBackup(file)
            }}
          />
          {importResult && (
            <div className={`import-report ${importResult.ok ? 'is-ok' : 'is-error'}`}>
              <p className="import-title">
                {importResult.ok
                  ? `${importResult.applied.length} applied · ${importResult.unmapped.length} unmapped`
                  : 'Import failed'}
              </p>
              {importResult.error && <p className="import-error">{importResult.error}</p>}
              {importResult.applied.length > 0 && (
                <ul className="import-applied">
                  {importResult.applied.map((item) => (
                    <li key={item.field}><strong>{item.label}</strong> {item.value}</li>
                  ))}
                </ul>
              )}
              {importResult.unmapped.length > 0 && (
                <ul className="import-unmapped">
                  {importResult.unmapped.map((item) => (
                    <li key={`${item.field}-${item.reason}`}><strong>{item.field}</strong> {item.reason}</li>
                  ))}
                </ul>
              )}
              {importResult.notes.map((note) => <p className="settings-note" key={note}>{note}</p>)}
            </div>
          )}
        </Section>

        <Section when={page === 'appearance'} id="settings-customization" title="Customization" hint="One editor for this screen’s theme and layout. Every change redraws the live preview and the launcher immediately.">
          <ThemePreview />

          <button type="button" className="studio-open" data-open-studio onClick={() => openApp('studio')}>
            <strong><Palette size={15} /> Advanced Studio</strong>
            <small>Tokens, motion, packs and the full editor. Everyday looks live under Customize on Home.</small>
          </button>

          <div className="settings-block">
            <p className="settings-label">Theme presets <span>{activePreset?.name ?? 'Custom'}</span></p>
            <div className="theme-preset-grid">
              {THEME_PRESETS.map((preset) => {
                const selected = activePreset?.id === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`theme-preset ${selected ? 'is-on' : ''}`}
                    onClick={() => applyPreset(preset)}
                    aria-pressed={selected}
                    aria-label={`Apply ${preset.name} theme`}
                  >
                    <span className="theme-preset-visual">
                      <Wallpaper id={preset.wallpaper} dim={preset.wallDim} />
                      <span className="theme-preset-icon" style={{ background: `linear-gradient(145deg, ${preset.accent}, ${preset.accent2})` }} />
                    </span>
                    <span className="theme-preset-copy">
                      <strong>{preset.name}</strong>
                      <small>{preset.detail}</small>
                    </span>
                    {selected && <Check className="theme-preset-check" size={17} strokeWidth={3} />}
                  </button>
                )
              })}
            </div>
            <p className="settings-hint">Start from a complete look, then keep tuning. Manual changes are saved as Custom.</p>
          </div>

          <SettingsRow
            title="Theme"
            detail="Dark keeps the AMOLED cover quiet"
            right={
              <Segmented
                label="Theme"
                value={s.theme}
                onChange={(value) => styleUpdate({ theme: value })}
                options={[
                  { value: 'dark', label: 'Dark' },
                  { value: 'light', label: 'Light' },
                ]}
              />
            }
          />

          <div className="settings-block">
            <p className="settings-label">Accent <span>{accentName}</span></p>
            <div className="accent-row">
              {ACCENTS.map((option) => {
                const selected = option.accent.toLowerCase() === s.accent.toLowerCase()
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`accent-swatch ${selected ? 'is-on' : ''}`}
                    style={{ background: `linear-gradient(135deg, ${option.accent}, ${option.accent2})` }}
                    onClick={() => styleUpdate({ accent: option.accent, accent2: option.accent2 })}
                    aria-label={option.name}
                    aria-pressed={selected}
                  >
                    {selected && <Check size={18} strokeWidth={3} />}
                  </button>
                )
              })}
              <label className="accent-custom" title="Pick a custom accent">
                <input type="color" value={s.accent} onChange={(event) => styleUpdate({ accent: event.target.value })} aria-label="Custom accent colour" />
                <span>+</span>
              </label>
            </div>
          </div>

          <div className="settings-block">
            <p className="settings-label">Wallpaper <span>{wallName}</span></p>
            <WallpaperPicker
              value={{ id: s.wallpaper, custom: s.customWallpaper }}
              onChange={(patch) =>
                styleUpdate({
                  ...(patch.id ? { wallpaper: patch.id } : {}),
                  ...(patch.custom ? { customWallpaper: patch.custom } : {}),
                })
              }
              photos={photos}
              onAdopt={nativeMode ? () => void adoptWallpaper() : undefined}
              adoptDetail={
                wallpaperRestricted
                  ? 'Android 13+ blocks apps from reading the current wallpaper. Choose an image below; it is applied to the home and cover surfaces.'
                  : 'Read the current phone wallpaper through Android, or choose an image below.'
              }
              notice={wallNotice}
            />
          </div>

          <Slider label="Wallpaper dim" value={s.wallDim} onChange={(value) => styleUpdate({ wallDim: value })} valueLabel={`${s.wallDim}%`} />

          <SettingsRow
            title="Home grid density"
            detail="Columns on this screen’s home grid; spacing and icon size stay in Home"
            right={
              <Segmented<2 | 3 | 4>
                label="Grid columns"
                value={s.gridCols}
                onChange={(value) => styleUpdate({ gridCols: value })}
                options={[
                  { value: 4, label: '4 up' },
                  { value: 3, label: '3 up' },
                  { value: 2, label: '2 up' },
                ]}
              />
            }
          />

          <SettingsRow
            title="Corner shape"
            detail="Icons, cards and widgets"
            right={
              <Segmented
                label="Corner shape"
                value={s.corner}
                onChange={(value) => styleUpdate({ corner: value })}
                options={[
                  { value: 'soft', label: 'Soft' },
                  { value: 'round', label: 'Round' },
                  { value: 'square', label: 'Sharp' },
                ]}
              />
            }
          />
          <SettingsRow
            title="Typeface"
            detail="UI labels and clock numerals"
            right={
              <Segmented
                label="Typeface"
                value={s.font}
                onChange={(value) => styleUpdate({ font: value })}
                options={[
                  { value: 'sans', label: 'Sans' },
                  { value: 'display', label: 'Display' },
                  { value: 'mono', label: 'Mono' },
                ]}
              />
            }
          />
          <SettingsRow
            title="Icon pack"
            detail="Soft gradients or the pixel dither treatment, across home, dock and drawer"
            right={
              <Segmented
                label="Icon pack"
                value={s.iconStyle}
                onChange={(value) => styleUpdate({ iconStyle: value })}
                options={[
                  { value: 'soft', label: 'Soft' },
                  { value: 'pixel', label: 'Pixel' },
                ]}
              />
            }
          />
          <SettingsRow
            title="App icon shape"
            detail="Silhouette of every app icon; Auto follows the corner shape"
            right={
              <Segmented
                label="App icon shape"
                value={s.iconShape}
                onChange={(value) => styleUpdate({ iconShape: value })}
                options={[
                  { value: 'auto', label: 'Auto' },
                  { value: 'rounded', label: 'Round' },
                  { value: 'circle', label: 'Circle' },
                  { value: 'square', label: 'Sharp' },
                ]}
              />
            }
          />

          {surface === 'cover' && (
            <div className="settings-block cover-layout-block" data-cover-layouts>
              <p className="settings-label">Folded cover layout <span>Shown on the FlexWindow</span></p>
              <div className="cover-layout-grid">
                {COVER_LAYOUTS.map((layout) => {
                  const active = s.gridCols === layout.cols && JSON.stringify(s.homeWidgets) === JSON.stringify(layout.widgets)
                  return (
                    <button
                      key={layout.id}
                      type="button"
                      className={`cover-layout-option ${active ? 'is-on' : ''}`}
                      data-cover-layout={layout.id}
                      aria-pressed={active}
                      onClick={() => applyCoverLayout(layout)}
                    >
                      <strong>{layout.name}</strong>
                      <small>{layout.detail}</small>
                    </button>
                  )
                })}
              </div>
              <p className="settings-hint">These presets rewrite the cover’s existing widget stack and column count, so the Layout editor keeps working on the same state.</p>
            </div>
          )}

          <div className="settings-block theme-transfer" data-theme-transfer>
            <p className="settings-label">Theme file <span>Exact export and import</span></p>
            <div className="theme-transfer-actions">
              <button type="button" className="settings-tag" onClick={() => void exportTheme()}>Export JSON</button>
              <button type="button" className="settings-tag" onClick={() => themeInput.current?.click()}>Import JSON</button>
            </div>
            <input
              ref={themeInput}
              className="hidden-input"
              type="file"
              accept=".json,application/json"
              aria-label="Import theme file"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void importTheme(file)
              }}
            />
            {themeNotice && <p className={`settings-note ${themeError ? 'is-error' : ''}`}>{themeNotice}</p>}
            {themeJson && (
              <textarea
                className="theme-json"
                aria-label="Theme JSON"
                data-theme-export
                readOnly
                rows={10}
                value={themeJson}
                onFocus={(event) => event.target.select()}
              />
            )}
          </div>
        </Section>

        <Section when={page === 'access'} id="settings-accessibility" title="Accessibility" hint="Type size, contrast and motion are stored with this surface.">
          <SettingsRow
            title="Text size"
            detail="Scales app labels, notifications and settings copy"
            right={
              <Segmented
                label="Text size"
                value={s.fontScale}
                onChange={(value) => set('fontScale', value)}
                options={[
                  { value: 0.9, label: 'S' },
                  { value: 1, label: 'M' },
                  { value: 1.15, label: 'L' },
                  { value: 1.3, label: 'XL' },
                ]}
              />
            }
          />
          <SettingsRow
            title="Contrast"
            detail="High adds hard outlines and removes glass blur"
            right={
              <Segmented
                label="Contrast"
                value={s.contrast}
                onChange={(value) => set('contrast', value)}
                options={[
                  { value: 'standard', label: 'Standard' },
                  { value: 'high', label: 'High' },
                ]}
              />
            }
          />
          <SettingsRow title="Animations" detail="Spring page transitions" right={<Toggle label="Animations" checked={s.motion} onChange={(value) => set('motion', value)} />} />
          <SettingsRow title="Haptics" detail="Vibrate when you toggle and unlock" right={<Toggle label="Haptics" checked={s.haptics} onChange={(value) => set('haptics', value)} />} />
        </Section>

        <Section when={page === 'access'} id="settings-security" title="Security & privacy" hint="A Lumen PIN gates app launches from this launcher. Android still owns the system lock screen and device encryption.">
          <div className="settings-block">
            <p className="settings-label">App PIN <span>{s.pinHash ? 'Set' : 'Not set'}</span></p>
            <p className="settings-hint">
              Four to eight digits. It gates the apps you lock below when they are opened from Lumen.
              The PIN is stored as a PBKDF2-SHA-256 digest (600 000 iterations) in this screen’s private settings.
            </p>
            <form
              className="settings-pin-row"
              onSubmit={(event) => {
                event.preventDefault()
                void savePin()
              }}
            >
              <input
                className="settings-input settings-pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={pinDraft}
                onChange={(event) => setPinDraft(event.target.value.replace(/\D/g, '').slice(0, 8))}
                aria-label="App PIN"
                placeholder={s.pinHash ? 'New PIN' : 'Create a PIN'}
              />
              <button
                type="submit"
                className="primary-button settings-pin-action"
                disabled={pinBusy}
              >
                {s.pinHash ? 'Save new PIN' : 'Set PIN'}
              </button>
              {s.pinHash && (
                <button
                  type="button"
                  className="secondary-button settings-pin-action"
                  onClick={() => {
                    removePin()
                    setPinDraft('')
                    setPinNotice('PIN removed and locked apps released')
                    setPinNoticeError(false)
                  }}
                >
                  Remove
                </button>
              )}
            </form>
            {pinNotice && (
              <p className={`settings-hint ${pinNoticeError ? 'is-error' : ''}`} role="status">
                {pinNotice}
              </p>
            )}
          </div>
          <SettingsRow
            title="Privacy guard"
            detail="Replaces notification titles and bodies with a hidden preview on the lock screen"
            right={<Toggle label="Privacy guard" checked={s.privacyGuard} onChange={(value) => set('privacyGuard', value)} />}
          />
          <div className="settings-block">
            <p className="settings-label">Locked apps <span>{s.lockedApps.length} locked</span></p>
            <p className="settings-hint">Locked apps ask for the PIN after every lock or sleep.</p>
            <div className="chip-wrap">
              {apps.filter((app) => app.component).map((app) => {
                const locked = s.lockedApps.includes(app.id)
                return (
                  <button
                    key={app.id}
                    type="button"
                    className={`chip ${locked ? 'is-on' : ''}`}
                    aria-pressed={locked}
                    aria-label={`${locked ? 'Unlock' : 'Lock'} ${app.name}`}
                    onClick={() => toggleLockedApp(app.id)}
                  >
                    {app.name}
                  </button>
                )
              })}
            </div>
          </div>
        </Section>

        <Section when={page === 'lock'} id="settings-lock" title="Lock screen" hint="Six clock faces, tuned to your wallpaper.">
          <div className="clock-picker">
            {CLOCK_FACES.map((face) => (
              <button
                key={face.id}
                type="button"
                className={`clock-option ${s.clockFace === face.id ? 'is-on' : ''}`}
                onClick={() => set('clockFace', face.id)}
                aria-pressed={s.clockFace === face.id}
              >
                <span className="clock-preview">
                  <ClockFace face={face.id} now={now} h24={s.time24} seconds={s.clockSeconds} track={track} compact />
                </span>
                <span className="clock-option-name">
                  {face.name}
                  {s.clockFace === face.id && <Check size={15} />}
                </span>
              </button>
            ))}
          </div>
          <SettingsRow title="Seconds" right={<Toggle label="Show seconds" checked={s.clockSeconds} onChange={(value) => set('clockSeconds', value)} />} />
          <SettingsRow title="24-hour time" right={<Toggle label="24-hour time" checked={s.time24} onChange={(value) => set('time24', value)} />} />
          <SettingsRow
            title="Always-on display"
            detail="A dim clock while the cover is asleep"
            right={<Toggle label="Always-on display" checked={s.aod} onChange={(value) => set('aod', value)} />}
          />
          <div className="settings-block">
            <p className="settings-label">
              {surface === 'main' ? 'Lock widgets' : 'Cover widgets'} <span>{s.lockWidgets.length} shown</span>
            </p>
            <div className="chip-wrap">
              {lockCatalog.map((widget) => (
                <button
                  key={widget.id}
                  type="button"
                  className={`chip ${s.lockWidgets.includes(widget.id) ? 'is-on' : ''}`}
                  onClick={() => toggleWidget('lockWidgets', widget.id)}
                  aria-pressed={s.lockWidgets.includes(widget.id)}
                >
                  {widget.name}
                </button>
              ))}
            </div>
            {nativeMode && <p className="settings-hint">Only widgets backed by real Android data are offered on the device.</p>}
          </div>
        </Section>

        <Section when={page === 'home'} id="settings-home" title="Home screen" hint="The grid behind the widgets.">
          <Slider
            label="Grid spacing"
            value={s.gridGap}
            min={0}
            max={24}
            onChange={(value) => set('gridGap', value)}
            valueLabel={`${s.gridGap}px`}
          />
          <Slider
            label="App label size"
            value={s.appLabelScale}
            min={1}
            max={1.8}
            step={0.1}
            onChange={(value) => set('appLabelScale', Number(value.toFixed(1)))}
            valueLabel={`${Math.round(s.appLabelScale * 100)}%`}
          />
          <p className="settings-hint">1.0×–1.8× on this screen; the default 1.4× is the readable starting point. Applies to the grid now and after a restart.</p>
          <SettingsRow
            title="Icon size"
            detail="Home grid, dock and drawer on this screen"
            right={
              <Segmented
                label="Icon size"
                value={s.iconSize}
                onChange={(value) => set('iconSize', value)}
                options={[
                  { value: 'small', label: 'S' },
                  { value: 'medium', label: 'M' },
                  { value: 'large', label: 'L' },
                ]}
              />
            }
          />
          <SettingsRow title="App labels" right={<Toggle label="App labels" checked={s.appLabels} onChange={(value) => set('appLabels', value)} />} />
          <SettingsRow title="Battery percentage" right={<Toggle label="Battery percentage" checked={s.showBatteryPct} onChange={(value) => set('showBatteryPct', value)} />} />
          <SettingsRow
            title="Smart suggestions"
            detail="Contextual apps and next actions at the top of the drawer. Always on, on both surfaces."
            right={<span className="settings-tag">Always on</span>}
          />

          <div className="settings-block">
            <p className="settings-label">Home widgets <span>{s.homeWidgets.length} in the stack</span></p>
            <div className="chip-wrap">
              {homeCatalog.map((widget) => (
                <button
                  key={widget.id}
                  type="button"
                  className={`chip ${s.homeWidgets.includes(widget.id) ? 'is-on' : ''}`}
                  onClick={() => toggleWidget('homeWidgets', widget.id)}
                  aria-pressed={s.homeWidgets.includes(widget.id)}
                >
                  {widget.name}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-block">
            <p className="settings-label">Dock <span>{s.dock.length} of 4</span></p>
            <div className="chip-wrap">
              {apps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className={`chip chip-app ${s.dock.includes(app.id) ? 'is-on' : ''}`}
                  onClick={() => toggleDock(app.id)}
                  aria-pressed={s.dock.includes(app.id)}
                >
                  <AppIcon app={app} size="sm" /> {app.name}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-block" data-dock-order>
            <p className="settings-label">Dock order <span>{s.dock.length} apps</span></p>
            <div className="tile-order">
              {s.dock.map((id, index) => {
                const app = apps.find((entry) => entry.id === id)
                if (!app) return null
                return (
                  <div className="tile-order-row" key={id}>
                    <span className="tile-order-name"><AppIcon app={app} size="sm" /> {app.name}</span>
                    <span className="tile-order-actions">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveDock(index, -1)}
                        aria-label={`Move ${app.name} earlier in the dock`}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === s.dock.length - 1}
                        onClick={() => moveDock(index, 1)}
                        aria-label={`Move ${app.name} later in the dock`}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => set('dock', s.dock.filter((entry) => entry !== id))}
                        aria-label={`Remove ${app.name} from the dock`}
                      >
                        ×
                      </button>
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="settings-block">
            <p className="settings-label">{surface === 'main' ? 'Apps on the inner screen' : 'Apps on the cover'}</p>
            <div className="chip-wrap">
              {apps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className={`chip chip-app ${s.home.includes(app.id) ? 'is-on' : ''}`}
                  onClick={() => toggleHome(app.id)}
                  aria-pressed={s.home.includes(app.id)}
                >
                  <AppIcon app={app} size="sm" /> {app.name}
                </button>
              ))}
            </div>
            <p className="settings-hint">Anything not on the cover still lives in the all-apps drawer.</p>
          </div>

          <div className="settings-block" data-home-pages>
            <p className="settings-label">Page order <span>{homePages.length} page{homePages.length === 1 ? '' : 's'}</span></p>
            <p className="settings-hint">Each page holds {perPage} tiles at the current grid. Moving a page changes what the first swipe shows.</p>
            {homePages.map((page, index) => (
              <div className="tile-order-row" key={`page-${index}`} data-home-page={index + 1}>
                <span>
                  Page {index + 1}
                  <span className="settings-hint"> · {page.map(entryName).join(' · ')}</span>
                </span>
                <span className="tile-order-actions">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => movePage(index, -1)}
                    aria-label={`Move page ${index + 1} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={index === homePages.length - 1}
                    onClick={() => movePage(index, 1)}
                    aria-label={`Move page ${index + 1} down`}
                  >
                    ↓
                  </button>
                </span>
              </div>
            ))}
          </div>

          <div className="settings-block">
            <p className="settings-label">Folders <span>{s.folders.length}</span></p>
            {s.folders.length === 0 && <p className="settings-hint">Group apps into a folder to keep the cover tidy.</p>}
            {s.folders.map((folder) => (
              <div className="tile-order-row" key={folder.id}>
                <span>
                  {folder.name}
                  <span className="settings-hint"> · {folder.apps.length} apps</span>
                </span>
                <span className="tile-order-actions">
                  <button type="button" onClick={() => deleteFolder(folder.id)} aria-label={`Delete ${folder.name} folder`}>
                    ×
                  </button>
                </span>
              </div>
            ))}
            <p className="settings-sublabel">New folder</p>
            <input
              className="settings-input"
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
              placeholder="Folder name"
              aria-label="Folder name"
            />
            <div className="chip-wrap">
              {apps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className={`chip chip-app ${folderApps.includes(app.id) ? 'is-on' : ''}`}
                  onClick={() =>
                    setFolderApps(
                      folderApps.includes(app.id)
                        ? folderApps.filter((id) => id !== app.id)
                        : [...folderApps, app.id],
                    )
                  }
                  aria-pressed={folderApps.includes(app.id)}
                >
                  <AppIcon app={app} size="sm" /> {app.name}
                </button>
              ))}
            </div>
            <button type="button" className="secondary-button" onClick={createFolder}>
              Add folder to cover
            </button>
          </div>

          <div className="settings-block">
            <p className="settings-label">Hidden apps <span>{s.hidden.length} hidden</span></p>
            <div className="chip-wrap">
              {apps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  className={`chip chip-app ${s.hidden.includes(app.id) ? 'is-on' : ''}`}
                  onClick={() => toggleHidden(app.id)}
                  aria-pressed={s.hidden.includes(app.id)}
                >
                  <AppIcon app={app} size="sm" /> {app.name}
                </button>
              ))}
            </div>
            <p className="settings-hint">Hidden apps stay installed; they disappear from this screen’s home, drawer, categories and search until restored.</p>
          </div>

          <div className="settings-block">
            <p className="settings-label">Drawer categories <span>{categories.length} groups</span></p>
            <p className="settings-hint">Built automatically from app names and packages. Rename a group, or turn it off to fold its apps into Other.</p>
            {categories.map((category) => (
              <div className="category-row" key={category.key}>
                <div className="category-row-copy">
                  <input
                    className="settings-input category-input"
                    value={s.categoryNames[category.key] ?? category.key}
                    onChange={(event) => renameCategory(category.key, event.target.value)}
                    aria-label={`Rename ${category.key} category`}
                  />
                  <span className="category-row-count">
                    {category.count} {category.count === 1 ? 'app' : 'apps'}
                  </span>
                </div>
                <button
                  type="button"
                  className={`chip category-toggle ${category.disabled ? '' : 'is-on'}`}
                  aria-pressed={!category.disabled}
                  aria-label={`${category.disabled ? 'Enable' : 'Disable'} ${category.key} category`}
                  onClick={() => toggleCategory(category.key)}
                >
                  {category.disabled ? 'Off' : 'On'}
                </button>
              </div>
            ))}
          </div>
        </Section>

        <Section when={page === 'notifications'} id="settings-notifications" title="Notifications">
          <SettingsRow
            title="Style"
            right={
              <Segmented
                label="Notification style"
                value={s.notifStyle}
                onChange={(value) => set('notifStyle', value)}
                options={[
                  { value: 'cards', label: 'Cards' },
                  { value: 'compact', label: 'Compact' },
                ]}
              />
            }
          />
          <SettingsRow
            title="Group by app"
            detail="Stack notifications from the same app into one group"
            right={
              <Toggle
                label="Group notifications by app"
                checked={s.groupNotifications}
                onChange={(value) => set('groupNotifications', value)}
              />
            }
          />
          {nativeMode && (
            <SettingsRow
              title="Listener access"
              detail={sys.notificationAccess ? 'Granted to Lumen Cover' : 'Not granted — the panel explains how to enable it'}
              right={<span className={`settings-tag ${sys.notificationAccess ? 'is-ok' : 'is-warn'}`}>{sys.notificationAccess ? 'On' : 'Off'}</span>}
              onClick={requestNotificationAccess}
            />
          )}
          <SettingsRow
            title="Do not disturb"
            detail={nativeMode && !sys.dndAccess ? 'Disabled: enable notification-policy access in Device access.' : 'Toggles through Android’s notification policy and re-reads it.'}
            right={nativeMode && !sys.dndAccess
              ? <span className="settings-tag is-warn">Blocked</span>
              : <Toggle label="Do not disturb" checked={sys.dnd === true} onChange={(value) => setDnd(value)} />}
          />
          <SettingsRow
            title="Flashlight"
            detail={nativeMode && !sys.cameraPermission ? 'Disabled: camera permission is not granted.' : 'Torch changes through the Android camera API.'}
            right={nativeMode && !sys.cameraPermission
              ? <span className="settings-tag is-warn">Blocked</span>
              : <Toggle label="Flashlight" checked={sys.flashlight} onChange={(value) => setFlashlight(value)} />}
          />
          <SettingsRow
            title="Rotation lock"
            detail={nativeMode && !sys.writeSettings ? 'Disabled: “Modify system settings” access is not granted.' : sys.rotationLocked ? 'Locked in portrait' : 'System auto-rotation'}
            right={nativeMode && !sys.writeSettings
              ? <span className="settings-tag is-warn">Blocked</span>
              : <Toggle label="Rotation lock" checked={sys.rotationLocked === true} onChange={(value) => setRotationLock(value)} />}
          />
          <SettingsRow
            title="Clear notifications"
            detail={`${notifications.length} on the cover`}
            right={<ChevronRight size={22} />}
            onClick={() => {
              clearNotifications()
              if (!nativeMode) toast('Notifications cleared')
            }}
          />
        </Section>

        <Section when={page === 'home'} id="settings-gestures" title="Gestures" hint="Vertical swipes on the home screen. The lock and cover keep their own gestures; these apply live.">
          <SettingsRow
            title="Swipe up"
            detail="From the home grid, past the widget stack"
            right={
              <Segmented
                label="Swipe up"
                value={s.gestureUp}
                onChange={(value) => set('gestureUp', value)}
                options={[
                  { value: 'drawer', label: 'Drawer' },
                  { value: 'quick', label: 'Quick' },
                  { value: 'none', label: 'Off' },
                ]}
              />
            }
          />
          <SettingsRow
            title="Swipe down"
            detail="From the home grid toward the status bar"
            right={
              <Segmented
                label="Swipe down"
                value={s.gestureDown}
                onChange={(value) => set('gestureDown', value)}
                options={[
                  { value: 'quick', label: 'Quick' },
                  { value: 'notifications', label: 'Alerts' },
                  { value: 'drawer', label: 'Drawer' },
                  { value: 'none', label: 'Off' },
                ]}
              />
            }
          />
        </Section>

        <Section when={page === 'notifications'} id="settings-quick" title="Quick settings" hint="Choose the tiles in the shade and their order.">
          <div className="settings-block">
            <p className="settings-label">In the shade <span>{s.quickTiles.length} tiles</span></p>
            <div className="tile-order">
              {s.quickTiles.map((id, index) => {
                const tile = QUICK_TILES.find((entry) => entry.id === id)
                if (!tile) return null
                return (
                  <div className="tile-order-row" key={id}>
                    <span>{tile.name}</span>
                    <span className="tile-order-actions">
                      <button type="button" disabled={index === 0} onClick={() => moveTile(index, -1)} aria-label={`Move ${tile.name} up`}>
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === s.quickTiles.length - 1}
                        onClick={() => moveTile(index, 1)}
                        aria-label={`Move ${tile.name} down`}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        disabled={s.quickTiles.length <= 1}
                        onClick={() => set('quickTiles', s.quickTiles.filter((entry) => entry !== id))}
                        aria-label={`Remove ${tile.name}`}
                      >
                        ×
                      </button>
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="settings-sublabel">Add a tile</p>
            <div className="chip-wrap">
              {QUICK_TILES.filter((tile) => !s.quickTiles.includes(tile.id) && (tile.id !== 'flashlight' || !nativeMode)).map((tile) => (
                <button key={tile.id} type="button" className="chip" onClick={() => set('quickTiles', [...s.quickTiles, tile.id])}>
                  {tile.name}
                </button>
              ))}
            </div>
            {nativeMode && (
              <p className="settings-hint">Wi-Fi, Bluetooth and Airplane are intentionally absent from the add list as live toggles: Android blocks third-party launchers from changing them. Volume keys open this panel while Lumen is in front; power/side and Bixby keys are reserved by Samsung/Android and cannot be remapped.</p>
            )}
          </div>
        </Section>

        <Section id="settings-system" when={page === 'system'} title="Display & sound">
          <Slider
            label="Brightness"
            value={sys.brightness ?? 0}
            onChange={setBrightness}
            valueLabel={jsxValue(sys.brightness)}
            disabled={nativeMode && (!sys.writeSettings || sys.brightness == null)}
          />
          <Slider
            label="Media volume"
            value={sys.volume ?? 0}
            onChange={setVolume}
            valueLabel={jsxValue(sys.volume)}
            disabled={nativeMode && sys.volume == null}
          />
          {nativeMode && !sys.writeSettings && (
            <button type="button" className="secondary-button" onClick={requestWriteSettings}>
              Allow brightness &amp; rotation (Android permission)
            </button>
          )}
          {nativeMode && !sys.writeSettings && (
            <p className="settings-hint">Until permission is granted, brightness and rotation controls are disabled rather than opening a Settings page.</p>
          )}
        </Section>

        <Section when={page === 'about'} id="settings-about" title="About" hint={`${DEVICE.os} ${DEVICE.version} · build ${DEVICE.build}`}>
          <div className="about-card">
            <span className="about-icon">
              <Smartphone size={26} />
            </span>
            <div>
              <p>{sys.deviceName ?? DEVICE.name}</p>
              <span>
                {sys.androidVersion ? `Android ${sys.androidVersion} · One UI` : `${DEVICE.cover.diagonal}″ FlexWindow`} · {DEVICE.cover.width} × {DEVICE.cover.height} px · {DEVICE.cover.ppi} ppi · {DEVICE.cover.hz} Hz
              </span>
            </div>
          </div>
          <SettingsRow
            title="App version"
            detail="The package and the launcher UI report the same build"
            right={<span className="settings-tag">v{DEVICE.version}</span>}
          />
          <SettingsRow
            title="Active preset"
            detail={activePreset ? activePreset.detail : 'Custom visual tokens — choose a preset to make this repeatable'}
            right={<span className="settings-tag">{activePreset?.name ?? (s.themePreset === 'custom' ? 'Custom' : s.themePreset)}</span>}
          />
          <SettingsRow
            title="Cover system"
            detail={nativeMode ? 'Native cover launcher drawn on top of One UI' : 'Browser preview of the native cover launcher'}
            right={<span className="settings-tag">v{DEVICE.version}</span>}
          />
          <SettingsRow
            title="Canvas"
            detail={surface === 'main' ? 'Fills the live window height above a 948 px design width' : 'Rendered at the real 948 × 1048 device pixel grid'}
            right={<span className="settings-tag">{surface === 'main' ? 'Fluid' : '1:1'}</span>}
          />
          <SettingsRow
            title="Real device data"
            detail={nativeMode ? 'Installed apps, battery, connectivity, notifications and media come from Android APIs; missing readings show as unavailable, never a guessed value' : 'The browser demo uses sample data; the APK uses live Android APIs'}
            right={<ShieldCheck size={22} />}
          />
          <SettingsRow title="Saved on this device" detail="Settings, notes and captured photos live in local storage on the phone" />
          <button type="button" className="reset-button" onClick={() => setConfirm(true)}>
            <RotateCcw size={20} /> Reset all customisation
          </button>
        </Section>

        <Section when={page === 'diagnostics'} id="settings-platform" title="Platform check" hint="Runtime evidence from this WebView">
          <PlatformCheck />
        </Section>
        <p className="app-footnote">
          {nativeMode
            ? 'Lumen Cover is a native cover launcher installed as a normal Android app. It does not replace, root or modify One UI, and Samsung’s FlexWindow still owns the physical cover display.'
            : 'This is the browser demo of the native cover launcher. Install the APK for real apps, battery, notifications and media sessions.'}
        </p>
      </div>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Reset everything?">
        <div className="confirm-sheet">
          <p>Theme, wallpaper, clock face, layout and widgets return to their defaults. Notes and photos are kept.</p>
          <div className="confirm-actions">
            <button type="button" className="secondary-button" onClick={() => setConfirm(false)}>
              Keep my setup
            </button>
            <button type="button" className="primary-button" onClick={reset}>
              Reset cover
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
