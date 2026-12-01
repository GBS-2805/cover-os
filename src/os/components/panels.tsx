import {
  BatteryCharging,
  BatteryMedium,
  Bell,
  BellRing,
  Bluetooth,
  ChevronDown,
  ChevronRight,
  Lock,
  Moon,
  Music2,
  Pause,
  Plane,
  Play,
  RotateCcw,
  Settings2,
  SkipBack,
  SkipForward,
  Sun,
  Volume2,
  Wifi,
  X,
  type LucideIcon,
} from 'lucide-react'

import { appForNotification } from '../lib/apps'
import { formatDate, formatTime, relativeTime } from '../lib/format'
import { useNow, useSwipe } from '../lib/hooks'
import { useOS, usePlayer } from '../store'
import { AppIcon, Slider } from './ui'
import { greeting } from './ClockFace'

/** One shade, three destinations. Notifications can never be replaced by a
 *  media session, and media still has a large surface with output controls. */
function PanelTabs() {
  const { panel, setPanel, notifications } = useOS()
  return (
    <div className="panel-tabs" role="tablist" aria-label="Shade sections">
      <button
        type="button"
        role="tab"
        aria-selected={panel === 'notifications'}
        className={panel === 'notifications' ? 'is-on' : ''}
        onClick={() => setPanel('notifications')}
      >
        Alerts <span className="panel-tab-count">{notifications.length}</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={panel === 'media'}
        className={panel === 'media' ? 'is-on' : ''}
        onClick={() => setPanel('media')}
      >
        Media
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={panel === 'quick'}
        className={panel === 'quick' ? 'is-on' : ''}
        onClick={() => setPanel('quick')}
      >
        Quick
      </button>
    </div>
  )
}

export function QuickPanel() {
  const { s, sys, nativeMode, toggle, setDnd, setFlashlight, setRotationLock, setBrightness, setVolume, setPanel, openApp, lock, sleep, notifications, toast } = useOS()
  const { track, hasMedia, progress } = usePlayer()
  const now = useNow(30_000)
  const batteryText = sys.battery == null ? '—' : `${sys.battery}%`
  const chargingText = sys.charging == null ? 'Charge state unavailable' : sys.charging ? 'Charging' : 'On battery'
  const { handlers } = useSwipe({
    up: () => setPanel('none'),
    down: () => setPanel('notifications'),
  })

  /** Stateful tiles. Order and membership come from Settings → Quick settings. */
  const toggles: Record<string, { name: string; sub: string; icon: LucideIcon; on: boolean; press: () => void; disabled?: boolean }> = {
    wifi: {
      name: 'Wi-Fi',
      sub: nativeMode ? 'Android blocks app control' : sys.wifi == null ? 'Unavailable' : sys.wifi ? 'Connected' : 'Off',
      icon: Wifi,
      on: sys.wifi === true && !sys.airplane,
      press: () => toggle('wifi'),
      disabled: nativeMode,
    },
    bluetooth: {
      name: 'Bluetooth',
      sub: nativeMode ? 'Android blocks app control' : sys.bluetooth == null ? 'Unavailable' : sys.bluetooth ? 'On' : 'Off',
      icon: Bluetooth,
      on: sys.bluetooth === true && !sys.airplane,
      press: () => toggle('bluetooth'),
      disabled: nativeMode,
    },
    dnd: {
      name: 'Do not disturb',
      sub: !nativeMode || sys.dndAccess ? (sys.dnd == null ? 'Unavailable' : sys.dnd ? 'On' : 'Off') : 'Needs policy access',
      icon: Moon,
      on: sys.dnd === true,
      press: () => setDnd(sys.dnd !== true),
      disabled: nativeMode && !sys.dndAccess,
    },
    airplane: {
      name: 'Airplane',
      sub: nativeMode ? 'Android blocks app control' : sys.airplane ? 'On' : 'Off',
      icon: Plane,
      on: sys.airplane,
      press: () => toggle('airplane'),
      disabled: nativeMode,
    },
    flashlight: {
      name: 'Flashlight',
      sub: nativeMode && !sys.cameraPermission ? 'Camera permission needed' : sys.flashlight ? 'On' : 'Off',
      icon: Sun,
      on: sys.flashlight,
      press: () => setFlashlight(!sys.flashlight),
      disabled: nativeMode && (!sys.cameraPermission || !sys.flashlightAvailable),
    },
    rotation: {
      name: 'Rotation lock',
      sub: nativeMode && !sys.writeSettings ? 'Needs system settings access' : sys.rotationLocked === true ? 'Locked' : 'Auto rotate',
      icon: RotateCcw,
      on: sys.rotationLocked === true,
      press: () => setRotationLock(sys.rotationLocked !== true),
      disabled: nativeMode && !sys.writeSettings,
    },
  }

  /** One-shot actions, offered as tiles too. */
  const actions: Record<string, { name: string; sub: string; icon: LucideIcon; press: () => void }> = {
    settings: { name: 'Settings', sub: 'Lumen settings', icon: Settings2, press: () => openApp('settings') },
    lock: { name: 'Lock', sub: 'Lock the cover', icon: Lock, press: lock },
    sleep: { name: 'Sleep', sub: 'Turn the cover off', icon: Moon, press: sleep },
  }

  const shadeTiles = s.quickTiles ?? []

  return (
    <div className="panel quick-panel" {...handlers}>
      <div className="panel-head">
        <div>
          <p className="panel-eyebrow">{formatDate(now)}</p>
          <p className="panel-title">Good {greeting(now)}</p>
        </div>
        <button type="button" className="round-button" onClick={() => openApp('settings')} aria-label="Open settings">
          <Settings2 size={24} />
        </button>
      </div>

      <PanelTabs />

      <div className="quick-scroll">
      <div className="panel-weather">
        <div>
          <span className="panel-weather-city">{sys.deviceName ?? (nativeMode ? 'This phone' : 'Cover preview')}</span>
          <span className="panel-weather-temp">
            {batteryText}
          </span>
          <span className="panel-weather-label">
            {chargingText} · {sys.wifi == null ? 'Wi-Fi unavailable' : sys.wifi ? 'Wi-Fi' : 'No Wi-Fi'}{!sys.notificationAccess && nativeMode ? ' · no notification access' : ''}
          </span>
        </div>
        {sys.charging === true ? <BatteryCharging size={46} /> : <BatteryMedium size={46} />}
      </div>

      <div className="q-tiles">
        {shadeTiles.map((id) => {
          if (id === 'battery') {
            return (
              <button
                key={id}
                type="button"
                className="q-tile q-tile-battery"
                onClick={() => toast(nativeMode ? `Battery at ${batteryText} · charge state is read-only in Android` : `Battery at ${batteryText}`)}
              >
                <span className="q-battery-value">{batteryText}</span>
                <span className="q-tile-name">Battery</span>
                <span className="q-tile-sub">{chargingText}</span>
              </button>
            )
          }
          const toggleTile = toggles[id]
          if (toggleTile) {
            const Icon = toggleTile.icon
            return (
              <button
                key={id}
                type="button"
                className={`q-tile ${toggleTile.on ? 'is-on' : ''} ${toggleTile.disabled ? 'is-disabled' : ''}`}
                onClick={toggleTile.press}
                aria-pressed={toggleTile.on}
                disabled={toggleTile.disabled}
                title={toggleTile.disabled ? toggleTile.sub : undefined}
              >
                <Icon size={30} strokeWidth={1.8} />
                <span className="q-tile-name">{toggleTile.name}</span>
                <span className="q-tile-sub">{toggleTile.sub}</span>
              </button>
            )
          }
          const actionTile = actions[id]
          if (!actionTile) return null
          const ActionIcon = actionTile.icon
          return (
            <button key={id} type="button" className="q-tile" onClick={actionTile.press}>
              <ActionIcon size={30} strokeWidth={1.8} />
              <span className="q-tile-name">{actionTile.name}</span>
              <span className="q-tile-sub">{actionTile.sub}</span>
            </button>
          )
        })}
      </div>

      <div className="q-sliders" aria-label="System levels">
        <Slider
          label="Brightness"
          icon={<Sun size={20} />}
          value={sys.brightness ?? 0}
          onChange={setBrightness}
          valueLabel={nativeMode && sys.brightness == null ? 'Unavailable' : `${sys.brightness ?? 0}%`}
          disabled={nativeMode && (!sys.writeSettings || sys.brightness == null)}
        />
        <Slider
          label="Media volume"
          icon={<Volume2 size={20} />}
          value={sys.volume ?? 0}
          onChange={setVolume}
          valueLabel={nativeMode && sys.volume == null ? 'Unavailable' : `${sys.volume ?? 0}%`}
          disabled={nativeMode && sys.volume == null}
        />
        {nativeMode && (!sys.writeSettings || !sys.dndAccess || !sys.cameraPermission) && (
          <p className="settings-hint q-native-hint">
            {!sys.writeSettings && 'Brightness and rotation are disabled: Android needs “Modify system settings” access. '}
            {!sys.dndAccess && 'Do Not Disturb is disabled: notification-policy access is not granted. '}
            {!sys.cameraPermission && 'Flashlight is disabled: camera permission is not granted. '}
            Grant access in Lumen Settings → Device access; Wi-Fi, Bluetooth and airplane stay disabled because Android reserves those radios.
          </p>
        )}
      </div>

      <button
        type="button"
        className="q-media q-media-open"
        onClick={() => setPanel('media')}
        aria-label="Open media and output controls"
      >
        <span className="q-media-art" style={{ background: hasMedia ? `linear-gradient(150deg, ${track.art[0]}, ${track.art[1]})` : undefined }}>
          {hasMedia && track.artUrl ? <img src={track.artUrl} alt="" /> : <Music2 size={22} />}
        </span>
        <span className="q-media-text">
          <span className="q-media-title">{hasMedia ? track.title : 'Nothing playing'}</span>
          <span>
            {hasMedia
              ? `${track.artist || 'Artist not reported'} · ${track.length > 0 ? `${Math.round(progress * 100)}%` : 'No duration reported'}`
              : (!sys.notificationAccess && nativeMode
                ? 'Notification access is needed to see media sessions'
                : 'Start audio, or choose an output in Media')}
          </span>
        </span>
        <span className="q-media-open-label">
          Media <ChevronRight size={19} />
        </span>
      </button>
      </div>

      <div className="panel-foot">
        <button type="button" className="foot-action" onClick={lock}>
          <Lock size={20} /> Lock
        </button>
        <button type="button" className="foot-action" onClick={() => setPanel('notifications')}>
          <BellRing size={20} /> {notifications.length} alerts
        </button>
        <button type="button" className="foot-action" onClick={() => { setPanel('none'); openApp('settings') }}>
          <Settings2 size={20} /> Customize
        </button>
        <span className="panel-hint" aria-hidden>
          <ChevronDown size={18} /> notifications
        </span>
      </div>
    </div>
  )
}

export function MediaPanel() {
  const { apps, nativeMode, setPanel, openSettings, openApp, toast } = useOS()
  const {
    track,
    playing,
    hasMedia,
    position,
    progress,
    canPlay,
    canNext,
    canPrev,
    appLabel,
    sources,
    outputs,
    selectSource,
    togglePlay,
    next,
    prev,
  } = usePlayer()
  const { handlers } = useSwipe({ up: () => setPanel('none') })
  const source = sources.find((entry) => entry.id === track.id) ?? sources[0]
  const sourceApp = apps.find((app) => app.packageName === source?.packageName)
  const openOutputSettings = () => {
    if (nativeMode) {
      openSettings('bluetooth')
      return
    }
    toast('Bluetooth and device outputs appear in the installed app')
  }

  return (
    <div className="panel media-panel" {...handlers}>
      <div className="panel-head">
        <div>
          <p className="panel-eyebrow">Audio · source · output</p>
          <p className="panel-title">Media</p>
        </div>
        {sourceApp && hasMedia && (
          <button type="button" className="text-button" onClick={() => openApp(sourceApp.id)}>
            Open app
          </button>
        )}
      </div>

      <PanelTabs />

      <div className="media-scroll">
        <section className="media-now" aria-label="Now playing">
          <span className="media-art" style={{ background: hasMedia ? `linear-gradient(150deg, ${track.art[0]}, ${track.art[1]})` : undefined }}>
            {hasMedia && track.artUrl ? <img src={track.artUrl} alt="" /> : <Music2 size={36} strokeWidth={1.4} />}
          </span>
          <div className="media-copy">
            <span className="media-kicker">{hasMedia ? (appLabel || source?.label || 'Media session') : 'No active session'}</span>
            <h2>{hasMedia ? track.title : 'Nothing playing'}</h2>
            <p>{hasMedia ? (track.artist || 'Artist not reported') : 'Start audio in any app; its session and controls will appear here.'}</p>
            <p className="media-album">{hasMedia ? (track.album || 'Album not reported') : 'Outputs are still available below.'}</p>
          </div>
          <div className="media-controls">
            <button type="button" className="round-ghost" onClick={prev} disabled={!hasMedia || !canPrev} aria-label="Previous track">
              <SkipBack size={24} />
            </button>
            <button type="button" className="media-play" onClick={togglePlay} disabled={!hasMedia || !canPlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" />}
            </button>
            <button type="button" className="round-ghost" onClick={next} disabled={!hasMedia || !canNext} aria-label="Next track">
              <SkipForward size={24} />
            </button>
          </div>
          {hasMedia && (
            <div className="media-progress" aria-label="Track progress">
              <span className="media-progress-track"><span style={{ width: `${Math.round(progress * 100)}%` }} /></span>
              <span className="media-progress-time">{formatTime(new Date(0, 0, 0, 0, 0, position), false)} / {track.length > 0 ? formatTime(new Date(0, 0, 0, 0, 0, track.length), false) : '—'}</span>
            </div>
          )}
        </section>

        <section className="media-section" aria-label="Media source">
          <div className="media-section-head">
            <h3>Source</h3>
            <span>{sources.length > 1 ? 'Choose an app' : 'Active app'}</span>
          </div>
          {sources.length === 0 ? (
            <p className="media-note">
              {nativeMode
                ? 'No media session is active. Start playback in another app, then return here.'
                : 'Start the demo player in the Music app to see its session here.'}
            </p>
          ) : (
            <div className="media-source-list" data-media-sources>
              {sources.map((entry) => {
                const selected = entry.id === track.id
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className={`media-source ${selected ? 'is-on' : ''}`}
                    aria-pressed={selected}
                    onClick={() => entry.packageName && selectSource(entry.packageName)}
                  >
                    <span className="media-source-dot" aria-hidden />
                    <span className="media-source-copy">
                      <strong>{entry.label}</strong>
                      <small>{entry.title}</small>
                    </span>
                    <span className="media-source-state">{entry.playing ? 'Playing' : selected ? 'Selected' : 'Paused'}</span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <section className="media-section" aria-label="Audio output">
          <div className="media-section-head">
            <h3>Output</h3>
            <span>{outputs.length} reported</span>
          </div>
          {outputs.length === 0 ? (
            <p className="media-note">
              Android has not reported an audio output yet. Open Bluetooth &amp; devices to connect a speaker or headphones.
            </p>
          ) : (
            <div className="media-output-list" data-media-outputs>
              {outputs.map((output) => (
                <div className="media-output" key={output.id}>
                  <span className="media-output-icon" aria-hidden>
                    {output.type.toLowerCase().includes('bluetooth') ? <Bluetooth size={21} /> : <Volume2 size={21} />}
                  </span>
                  <span className="media-output-copy">
                    <strong>{output.name}</strong>
                    <small>{output.type}{output.connected ? ' · connected' : ''}</small>
                  </span>
                  <span className={`settings-tag ${output.connected ? 'is-ok' : ''}`}>
                    {output.connected ? 'Available' : 'Offline'}
                  </span>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="secondary-button media-manage" onClick={openOutputSettings}>
            <Bluetooth size={19} /> Bluetooth &amp; devices
          </button>
          <p className="media-note">
            Android controls the active media route. Lumen reads the real sinks; use Bluetooth &amp; devices to connect or switch a speaker, headset or USB output.
          </p>
        </section>
      </div>

      <div className="panel-foot">
        <button type="button" className="foot-action" onClick={() => setPanel('notifications')}>
          <Bell size={20} /> Alerts
        </button>
        <button type="button" className="foot-action" onClick={() => setPanel('quick')}>
          <Settings2 size={20} /> Quick settings
        </button>
        <span className="panel-hint" aria-hidden>Swipe up to close</span>
      </div>
    </div>
  )
}

export function NotificationPanel() {
  const { s, apps, nativeMode, notifications, dismiss, clearNotifications, setPanel, openNotification, requestNotificationAccess, sys } = useOS()
  const now = useNow(30_000)
  const { handlers } = useSwipe({ up: () => setPanel('none') })

  /* Grouping is a real renderer mode, not just a saved flag: cards from one app
     collapse under a single header while keeping every dismiss action. */
  const grouped = s.groupNotifications && s.notifStyle === 'cards'
  const groups: { appId: string; items: typeof notifications }[] = []
  for (const notification of notifications) {
    const group = groups.find((entry) => entry.appId === notification.appId)
    if (group) group.items.push(notification)
    else groups.push({ appId: notification.appId, items: [notification] })
  }
  const renderCard = (notification: (typeof notifications)[number]) => {
    const app = appForNotification(notification, apps)
    return (
      <article className={`notif-card ${s.notifStyle === 'compact' ? 'is-compact' : ''}`} key={notification.id}>
        <button type="button" className="notif-main" onClick={() => openNotification(notification)}>
          <AppIcon app={app} size="sm" />
          <span className="notif-copy">
            <span className="notif-title">{notification.title}</span>
            {s.notifStyle === 'cards' && notification.body && <span className="notif-body">{notification.body}</span>}
            <span className="notif-meta">{app.name} · {relativeTime(notification.at, now.getTime())}</span>
          </span>
        </button>
        <button type="button" className="notif-dismiss" onClick={() => dismiss(notification.id)} aria-label="Dismiss notification">
          <X size={18} />
        </button>
      </article>
    )
  }

  return (
    <div className="panel notif-panel">
      <div className="panel-head" {...handlers}>
        <div>
          <p className="panel-eyebrow">{formatTime(now, s.time24)} · {formatDate(now)}</p>
          <p className="panel-title">Notifications</p>
        </div>
        {notifications.length > 0 && (
          <button type="button" className="text-button" onClick={clearNotifications}>
            Clear all
          </button>
        )}
      </div>

      <PanelTabs />

      <div className="notif-list" data-notif-view={grouped ? 'grouped' : 'flat'}>
        {nativeMode && !sys.notificationAccess && (
          <div className="notif-empty">
            <Bell size={42} strokeWidth={1.4} />
            <p>Notification access is off</p>
            <span>Android hides notification content from launchers until you grant listener access.</span>
            <button type="button" className="primary-button" onClick={requestNotificationAccess}>
              Grant access
            </button>
          </div>
        )}
        {nativeMode && sys.notificationAccess && sys.listenerConnected === false && (
          <div className="notif-empty">
            <Bell size={42} strokeWidth={1.4} />
            <p>Connecting to Android</p>
            <span>Access is granted, but Android has not connected the listener yet. No notifications are shown until it does.</span>
            <button type="button" className="primary-button" onClick={requestNotificationAccess}>
              Open listener settings
            </button>
          </div>
        )}
        {notifications.length === 0 && (!nativeMode || (sys.notificationAccess && sys.listenerConnected !== false)) && (
          <div className="notif-empty">
            <Bell size={42} strokeWidth={1.4} />
            <p>You're all caught up</p>
            <span>{nativeMode ? 'New notifications from any app will land here.' : 'New notifications will land here.'}</span>
          </div>
        )}
        {grouped
          ? groups.map((group) => {
              const app = appForNotification(group.items[0], apps)
              return (
                <section className="notif-group" data-notif-group={group.appId} key={group.appId}>
                  <header className="notif-group-head">
                    <AppIcon app={app} size="sm" />
                    <span className="notif-group-name">{app.name}</span>
                    <span className="notif-group-count">{group.items.length}</span>
                  </header>
                  {group.items.map(renderCard)}
                </section>
              )
            })
          : notifications.map(renderCard)}
      </div>

      <div className="panel-foot">
        <button type="button" className="foot-action" onClick={() => setPanel('media')}>
          <Music2 size={20} /> Media
        </button>
        <button type="button" className="foot-action" onClick={() => setPanel('quick')}>
          <Settings2 size={20} /> Quick settings
        </button>
        <span className="panel-hint" aria-hidden>Swipe up to close</span>
      </div>
    </div>
  )
}
