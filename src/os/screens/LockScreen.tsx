import { Check, Pause, Play, Settings2, SkipForward, X } from 'lucide-react'
import { useState, type CSSProperties } from 'react'

import { LockShortcuts } from '../components/chrome'
import { ClockFace } from '../components/ClockFace'
import { Pager, PagerDots } from '../components/Pager'
import { StatusBar } from '../components/StatusBar'
import { Widget } from '../components/widgets'
import { AppIcon } from '../components/ui'
import { appForNotification } from '../lib/apps'
import { relativeTime } from '../lib/format'
import { useNow, useSwipe } from '../lib/hooks'
import { useOS, usePlayer } from '../store'
import { composeEntry } from '../compose'
import { DocumentSurface } from '../layout/DocumentSurface'

export function LockScreen() {
  const { s, apps, surface, nativeMode, notifications, sys, theme, goHome, openApp, openNotification, setPanel, dismiss, requestNotificationAccess } = useOS()
  const documentMode = composeEntry(surface).status === 'rendered'
  const lock = theme.lock
  const { track, playing, hasMedia, canPlay, canNext, togglePlay, next } = usePlayer()
  const now = useNow(1000)
  const [page, setPage] = useState(0)
  const { handlers } = useSwipe({
    up: goHome,
    down: () => setPanel('notifications'),
  })

  const visible = notifications.slice(0, 3)

  return (
    <div
      className={`screen lock-screen ${page === 1 ? 'is-widget-page' : ''}`}
      data-lock-layout={lock?.layout ?? 'classic'}
      style={{ '--lock-clock-scale': lock?.clockScale ?? 1 } as CSSProperties}
      {...handlers}
    >
      <StatusBar minimal />

      <Pager
        className="lock-pager"
        index={page}
        onIndex={setPage}
        touchAction={page === 1 ? 'pan-y' : 'none'}
      >
        <div className="lock-page lock-main-page">
          <div className="lock-clock" data-clock-face={s.clockFace}>
            <ClockFace face={s.clockFace} now={now} h24={s.time24} seconds={s.clockSeconds} track={track} />
          </div>

          <div className="lock-notifs">
            {visible.map((notification) => {
              const app = appForNotification(notification, apps)
              return (
                <article
                  className={`lock-notif ${s.privacyGuard ? 'is-private' : ''}`}
                  data-private={s.privacyGuard ? 'on' : 'off'}
                  key={notification.id}
                >
                  <button
                    type="button"
                    className="lock-notif-main"
                    onClick={() => {
                      dismiss(notification.id)
                      openNotification(notification)
                    }}
                  >
                    <AppIcon app={app} size="sm" />
                    <span className="lock-notif-copy">
                      <span className="lock-notif-title">
                        {s.privacyGuard ? 'Content hidden' : notification.title}
                      </span>
                      <span className="lock-notif-body">
                        {s.privacyGuard ? 'Unlock to view this notification' : notification.body}
                      </span>
                    </span>
                    <span className="lock-notif-time">{relativeTime(notification.at, now.getTime())}</span>
                  </button>
                  <button
                    type="button"
                    className="lock-notif-x"
                    onClick={() => dismiss(notification.id)}
                    aria-label="Dismiss"
                    data-noswipe
                  >
                    <X size={16} />
                  </button>
                </article>
              )
            })}
            {visible.length === 0 && nativeMode && !sys.notificationAccess && (
              <button type="button" className="lock-clear lock-grant" onClick={requestNotificationAccess}>
                <span>Notification access is off</span>
                <span>Allow it to see real notifications on the cover</span>
              </button>
            )}
            {visible.length === 0 && nativeMode && sys.notificationAccess && sys.listenerConnected === false && (
              <button type="button" className="lock-clear lock-grant" onClick={requestNotificationAccess}>
                <span>Connecting to Android</span>
                <span>The listener has access but is not connected yet — no notifications are shown meanwhile</span>
              </button>
            )}
            {visible.length === 0 && (!nativeMode || (sys.notificationAccess && sys.listenerConnected !== false)) && (
              <p className="lock-clear">
                <Check size={18} /> Nothing waiting. Enjoy the quiet.
              </p>
            )}
          </div>
        </div>

        <div className="lock-page lock-widget-page">
          <div className="lock-page-head">
            <div>
              <p className="lock-page-eyebrow">Live widgets</p>
              <h2>Your cover at a glance</h2>
            </div>
            <button type="button" className="round-ghost" onClick={() => openApp('settings')} aria-label="Customize widgets">
              <Settings2 size={22} />
            </button>
          </div>
          <div className="lock-widget-scroll">
            {documentMode ? (
              <DocumentSurface screen="home" surface={surface} />
            ) : (
              s.lockWidgets.map((id) => (
                <div className="lock-widget" data-widget={id} key={id}>
                  <Widget id={id} />
                </div>
              ))
            )}
            {s.lockWidgets.length === 0 && (
              <p className="lock-clear">
                <Settings2 size={18} /> Pick cover widgets in Settings → Lock screen.
              </p>
            )}
          </div>
        </div>
      </Pager>

      <div className="lock-bottom">
        {playing && hasMedia && (
          <div className="lock-media">
            <span className="lock-media-art" style={{ background: `linear-gradient(150deg, ${track.art[0]}, ${track.art[1]})` }} aria-hidden>
              {track.artUrl ? <img src={track.artUrl} alt="" /> : null}
            </span>
            <div className="lock-media-text">
              <p>{track.title}</p>
              <span>{track.artist || 'Artist not reported'}</span>
            </div>
            <button type="button" className="round-ghost" onClick={togglePlay} disabled={!canPlay} aria-label={playing ? 'Pause' : 'Play'}>
              <Pause size={22} fill="currentColor" />
            </button>
            <button type="button" className="round-ghost" onClick={next} disabled={!canNext} aria-label="Next track">
              <SkipForward size={22} />
            </button>
          </div>
        )}
        <LockShortcuts onCamera={() => openApp('camera')} />
        <PagerDots count={2} index={page} labels={['Clock', 'Widgets']} />
      </div>
    </div>
  )
}

function PlayGlyph() {
  return <Play size={22} fill="currentColor" />
}

void PlayGlyph
