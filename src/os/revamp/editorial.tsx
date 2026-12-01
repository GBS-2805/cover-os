import {
  ArrowUpRight,
  BatteryMedium,
  Camera,
  ChevronUp,
  Flashlight,
  LockKeyhole,
  Palette,
  SlidersHorizontal,
  Wifi,
  X,
} from 'lucide-react'
import { appForNotification } from '../lib/apps'
import { formatTime, formatClock, relativeTime } from '../lib/format'
import { useNow, useSwipe } from '../lib/hooks'
import { updatedLabel, useLiveWeather } from '../lib/live-weather'
import { nextEventFor, useData, useOS } from '../store'
import type { AppDef, Surface } from '../types'
import type { BackgroundDoc } from '../contracts/documents'
import { BackgroundField } from './background'
import type { RevampEdition } from './editions'

const monthDay = (date: Date) =>
  new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(date)
const weekday = (date: Date) => new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date)

/**
 * The editorial default.
 *
 * This is one ruled page, not a card dashboard: a masthead, a clock, a single day
 * card and an app field, all drawn from the edition's paper, ink and one signal
 * colour. The earlier sheet numbered every cell, printed its category and drew a
 * dashed tile for each empty slot, which made a finished surface read as a proof.
 */
export function EditorialHome({
  edition,
  surface,
  preview = false,
  background,
  onLooks,
  onStudio,
  onCustomize,
}: {
  edition: RevampEdition
  surface: Surface
  preview?: boolean
  background?: BackgroundDoc
  onLooks?: () => void
  onStudio?: () => void
  onCustomize?: () => void
}) {
  const { s, apps, sys, notifications, openApp, openDrawer, surface: liveSurface, setPanel } = useOS()
  const { events } = useData()
  const now = useNow(1000)
  const resolvedSurface = surface ?? liveSurface
  const swipe = useSwipe(
    {
      up: () => {
        if (!preview) openDrawer()
      },
      down: () => {
        if (!preview) setPanel('notifications')
      },
    },
    !preview,
  )

  const visible = apps.filter((app) => !s.hidden.includes(app.id))
  // The native fallback can contain both a Lumen app and the Android package
  // with the same label (Clock, Camera). Keep the installed package first and
  // suppress only the duplicate fallback cell; an explicit saved order is
  // always preserved exactly as the user made it.
  const fallbackOrder: string[] = []
  const fallbackNames = new Set<string>()
  for (const app of visible) {
    const key = app.name.trim().toLowerCase()
    if (fallbackNames.has(key)) continue
    fallbackNames.add(key)
    fallbackOrder.push(app.id)
  }
  const homeOrder = s.home.length ? s.home : fallbackOrder
  const maxApps = resolvedSurface === 'main' ? 21 : 12
  const ordered = homeOrder
    .map((id) => visible.find((app) => app.id === id))
    .filter((app): app is AppDef => Boolean(app))
  const orderedNames = new Set(ordered.map((app) => app.name.trim().toLowerCase()))
  const fill = visible.filter((app) => {
    if (ordered.some((entry) => entry.id === app.id)) return false
    const key = app.name.trim().toLowerCase()
    // Native defaults fill the page with installed package apps. Do not append
    // a built-in Clock or Camera underneath the real one just to fill a row.
    return !orderedNames.has(key)
  })
  const homeApps = [...ordered, ...fill].slice(0, maxApps)
  const dockOrder = s.dock.length ? s.dock : visible.slice(0, 4).map((app) => app.id)
  const dockApps = dockOrder
    .map((id) => visible.find((app) => app.id === id))
    .filter((app): app is AppDef => Boolean(app))
    .slice(0, 4)

  const badges: Record<string, number> = {}
  notifications.forEach((notification) => {
    badges[notification.appId] = (badges[notification.appId] ?? 0) + 1
  })

  const next = nextEventFor(events)
  const weather = useLiveWeather()
  const reading = weather.reading
  const open = (id: string) => {
    if (preview) return
    if (id === 'studio') {
      onStudio?.()
      return
    }
    openApp(id)
  }

  return (
    <div
      className={`ed-home ${preview ? 'is-preview' : ''}`}
      data-editorial-home
      data-live-surface={resolvedSurface}
      {...(preview ? {} : swipe.handlers)}
    >
      {background ? <BackgroundField doc={background} /> : null}
      {preview ? (
        <div className="ed-preview-bar">
          <span>LUMEN / {edition.name}</span>
          <span>{formatTime(now, s.time24)}</span>
        </div>
      ) : (
        <EditorialMasthead
          edition={edition}
          onLooks={onLooks}
          onStudio={onStudio}
          onCustomize={onCustomize}
        />
      )}

      <div className="ed-sheet">
        <section className="ed-hero" aria-label="Today">
          <div className="ed-page-rail">
            <span className="ed-kicker">
              <span className="ed-folio">01</span> HOME / DAILY SHEET
            </span>
            <span className="ed-kicker ed-hero-edition">
              {edition.name} / {edition.mode}
            </span>
          </div>
          <h1 className="ed-clock">{formatTime(now, s.time24)}</h1>
          <p className="ed-date">
            {weekday(now)}, {monthDay(now)}
            <span className="ed-year">{now.getFullYear()}</span>
          </p>
        </section>

        <section className="ed-brief" aria-label="The day at a glance">
          <div className="ed-brief-block">
            <p className="ed-brief-label">
              NEXT <span>{next ? formatClock(next.time, s.time24) : '—'}</span>
            </p>
            <p className="ed-brief-main">{next ? next.title : 'The day is open.'}</p>
            <p className="ed-brief-detail">{next ? next.place : 'No events on the local calendar.'}</p>
          </div>
          <div className="ed-brief-block ed-brief-weather">
            <p className="ed-brief-label">
              WEATHER <span>{reading ? 'LIVE' : weather.status === 'loading' ? 'READING' : 'OFFLINE'}</span>
            </p>
            <p className="ed-brief-figure">{reading ? `${Math.round(reading.temp)}°` : '—'}</p>
            <p className="ed-brief-main">
              {reading ? reading.place : weather.status === 'loading' ? 'Reading the sky' : 'Weather unavailable'}
            </p>
            <p className="ed-brief-detail">
              {reading ? reading.label : 'No reading reached this device.'}
            </p>
            {reading && (
              <p className="ed-brief-label">
                RANGE <span>H {Math.round(reading.hi)}° · L {Math.round(reading.lo)}°</span>
              </p>
            )}
          </div>
        </section>

        <div className="ed-apps-head">
          <span className="ed-kicker">APPS / {String(homeApps.length).padStart(2, '0')}</span>
          <span className="ed-kicker">
            {resolvedSurface === 'main' ? 'INNER' : 'COVER'} / {maxApps}
          </span>
        </div>

        <div className="ed-app-grid" data-rv-grid>
          {homeApps.map((app) => (
            <EditorialAppTile
              key={app.id}
              app={app}
              badge={badges[app.id] ?? 0}
              onOpen={() => open(app.id)}
            />
          ))}
        </div>

        <div className="ed-foot">
          <span>{reading ? `UPDATED ${updatedLabel(reading, s.time24)}` : 'LOCAL / OFFLINE'}</span>
          <span>
            {notifications.length ? `${notifications.length} ALERTS` : 'NO ALERTS'}
            <span className="ed-foot-sep"> · </span>
            {sys.battery == null ? 'BATTERY / UNKNOWN' : `BATTERY / ${sys.battery}%`}
          </span>
        </div>
      </div>

      <footer className="ed-dock" aria-label="Dock">
        {dockApps.map((app) => (
          <button
            key={app.id}
            type="button"
            className="ed-dock-app"
            onClick={() => open(app.id)}
            aria-label={app.name}
            disabled={preview}
          >
            <EditorIcon app={app} />
            <span>{app.name}</span>
          </button>
        ))}
        <button
          type="button"
          className="ed-dock-all"
          onClick={() => !preview && openDrawer()}
          aria-label="All apps"
          disabled={preview}
        >
          All apps <ArrowUpRight size={14} />
        </button>
      </footer>
    </div>
  )
}

function EditorialMasthead({
  edition,
  onLooks,
  onStudio,
  onCustomize,
}: {
  edition: RevampEdition
  onLooks?: () => void
  onStudio?: () => void
  onCustomize?: () => void
}) {
  const { s, sys } = useOS()
  const now = useNow(15_000)
  return (
    <header className="ed-masthead">
      <div className="ed-brand">
        <span className="ed-wordmark">LUMEN</span>
        <span className="ed-os">OS</span>
      </div>
      <div className="ed-mast-actions">
        <span className="ed-mast-time">{formatTime(now, s.time24)}</span>
        {sys.wifi === true && !sys.airplane && <Wifi size={20} aria-label="Wi-Fi connected" />}
        <span className="ed-mast-battery">
          <BatteryMedium size={22} aria-hidden />
          {sys.battery == null ? '—' : `${sys.battery}%`}
        </span>
        {onLooks && (
          <button type="button" className="ed-mast-link" onClick={onLooks} aria-label="Browse Looks">
            {edition.name} <ArrowUpRight size={16} />
          </button>
        )}
        {onCustomize && (
          <button
            type="button"
            className="ed-mast-link"
            onClick={onCustomize}
            aria-label="Customize appearance"
            data-customize-open
          >
            <SlidersHorizontal size={18} /> Customize
          </button>
        )}
        {onStudio && (
          <button type="button" className="ed-mast-link" onClick={onStudio} aria-label="Open Studio">
            <Palette size={18} /> Studio
          </button>
        )}
      </div>
    </header>
  )
}

/**
 * One drawn grid for every app glyph.
 *
 * The glyph is always `EDITOR_GLYPH` at one stroke weight; a context may change
 * the square frame around it (home, dock, drawer), never the drawing itself.
 * Native package icons are poured into the same frame and toned to the page.
 */
const EDITOR_GLYPH = 40

export function EditorIcon({ app }: { app: AppDef }) {
  const Icon = app.icon
  return (
    <span className={`ed-app-icon ${app.iconUrl ? 'has-native-icon' : ''}`} aria-hidden>
      {app.iconUrl ? (
        <img className="ed-app-image" src={app.iconUrl} alt="" draggable={false} />
      ) : Icon ? (
        <Icon size={EDITOR_GLYPH} strokeWidth={1.6} />
      ) : (
        <span className="ed-app-letter">{app.name.slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  )
}

function EditorialAppTile({
  app,
  badge,
  onOpen,
}: {
  app: AppDef
  badge: number
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      className="ed-app-tile"
      onClick={onOpen}
      aria-label={app.name}
      data-app-id={app.id}
      data-native-icon={app.iconUrl ? 'true' : 'false'}
    >
      <span className="ed-app-frame">
        <EditorIcon app={app} />
        {badge > 0 && <span className="ed-badge">{badge > 9 ? '9+' : badge}</span>}
      </span>
      <span className="ed-app-name">{app.name}</span>
    </button>
  )
}

/**
 * The lock page is part of the editorial surface rather than a second launcher.
 * It keeps the same masthead and paper/ink rules, but gives the clock and the
 * notification queue their own columns.
 */
export function EditorialLock({ edition }: { edition: RevampEdition }) {
  const { s, apps, notifications, goHome, setPanel, openApp, dismiss, toggle } = useOS()
  const { events } = useData()
  const now = useNow(1000)
  const next = nextEventFor(events)
  const weather = useLiveWeather().reading
  const openQueue = () => {
    goHome()
    setPanel('notifications')
  }
  const swipe = useSwipe({
    up: goHome,
    down: openQueue,
  })
  const visible = notifications.slice(0, 4)

  return (
    <div className="screen lock-screen ed-lock" data-lock-layout="folio" {...swipe.handlers}>
      <header className="ed-masthead">
        <div className="ed-brand">
          <span className="ed-wordmark">LUMEN</span>
          <span className="ed-os">OS</span>
        </div>
        <div className="ed-mast-meta">
          <span>FOLIO / 02</span>
          <span>LOCKED</span>
          <span>{edition.name.toUpperCase()}</span>
        </div>
        <div className="ed-mast-actions">
          <LockKeyhole size={14} aria-hidden />
          <span className="ed-mast-battery">{s.time24 ? '24H' : '12H'}</span>
        </div>
      </header>

      <div className="ed-lock-body">
        <section className="ed-lock-clock-block" aria-label="Locked time">
          <div className="ed-lock-rail">
            <span className="ed-folio">01</span>
            <span className="ed-kicker">COVER / LOCKED</span>
          </div>
          <p className="ed-lock-day">{weekday(now)}</p>
          <h1 className="ed-lock-clock">{formatTime(now, s.time24, true)}</h1>
          <p className="ed-lock-date">
            {monthDay(now)} <span>{now.getFullYear()}</span>
          </p>
          <div className="ed-lock-ledger">
            <div className="ed-lock-ledger-row">
              <span className="ed-lock-ledger-kicker">Next</span>
              <div className="ed-lock-ledger-copy">
                <p>{next ? next.title : 'The day is open.'}</p>
                <small>{next ? next.place : 'No events on the local calendar.'}</small>
              </div>
              <span className="ed-lock-ledger-value">
                {next ? formatClock(next.time, s.time24) : '—'}
              </span>
            </div>
            <div className="ed-lock-ledger-row">
              <span className="ed-lock-ledger-kicker">Weather</span>
              <div className="ed-lock-ledger-copy">
                <p>{weather ? weather.place : 'Weather unavailable'}</p>
                <small>{weather ? weather.label : 'No reading on this device.'}</small>
              </div>
              <span className="ed-lock-ledger-value">{weather ? `${Math.round(weather.temp)}°` : '—'}</span>
            </div>
            <div className="ed-lock-ledger-row">
              <span className="ed-lock-ledger-kicker">Signal</span>
              <div className="ed-lock-ledger-copy">
                <p>{notifications.length ? `${notifications.length} alerts waiting` : 'All quiet.'}</p>
                <small>{notifications.length ? 'Swipe down for the queue.' : 'Nothing is waiting on this device.'}</small>
              </div>
              <span className="ed-lock-ledger-value">{notifications.length ? String(notifications.length).padStart(2, '0') : '00'}</span>
            </div>
          </div>
          <p className="ed-lock-source">LOCAL / OFFLINE <span>{edition.name} / {s.time24 ? '24H' : '12H'}</span></p>
        </section>

        <aside className="ed-lock-rail-column" aria-label="Notifications">
          <div className="ed-lock-rail-head">
            <span className="ed-kicker">WAITING / {String(visible.length).padStart(2, '0')}</span>
            <button type="button" className="ed-text-button" onClick={openQueue}>
              All <ArrowUpRight size={12} />
            </button>
          </div>

          {visible.length ? (
            <div className="ed-lock-notifs">
              {visible.map((notification) => {
                const app = appForNotification(notification, apps)
                return (
                  <article className="ed-lock-notif" key={notification.id}>
                    <button
                      type="button"
                      className="ed-lock-notif-main"
                      onClick={() => {
                        goHome()
                        openApp(app.id)
                      }}
                    >
                      <EditorIcon app={app} />
                      <span className="ed-lock-notif-copy">
                        <strong>{s.privacyGuard ? 'Content hidden' : notification.title}</strong>
                        <span>{s.privacyGuard ? 'Unlock to view this notification' : notification.body}</span>
                      </span>
                      <span className="ed-lock-notif-time">{relativeTime(notification.at, now.getTime())}</span>
                    </button>
                    <button
                      type="button"
                      className="ed-lock-notif-x"
                      aria-label="Dismiss notification"
                      onClick={() => dismiss(notification.id)}
                    >
                      <X size={14} />
                    </button>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className="ed-lock-empty">All quiet. Nothing is waiting.</p>
          )}
          <p className="ed-lock-privacy">
            The queue is local. No account, no cloud sync, no analytics.
          </p>
        </aside>
      </div>

      <footer className="ed-lock-foot">
        <div className="ed-lock-shortcuts">
          <button type="button" onClick={() => openApp('camera')} aria-label="Open camera">
            <Camera size={18} /> <span>Camera</span>
          </button>
          <button type="button" onClick={() => toggle('flashlight')} aria-label="Toggle flashlight">
            <Flashlight size={18} /> <span>Light</span>
          </button>
        </div>
        <button type="button" className="ed-unlock" onClick={goHome}>
          <ChevronUp size={18} /> Swipe up to unlock
        </button>
        <span className="ed-lock-surface">{edition.detail}</span>
      </footer>
    </div>
  )
}
