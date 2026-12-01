import { Camera, ChevronUp, Flashlight } from 'lucide-react'

import { useNow } from '../lib/hooks'
import { formatDate, formatTime } from '../lib/format'
import { useOS } from '../store'

export function PunchHoles() {
  return (
    <div className="punch-zone" aria-hidden>
      <span className="camera-ring ring-a">
        <span className="lens" />
        <span className="lens-glint" />
      </span>
      <span className="camera-ring ring-b">
        <span className="lens" />
        <span className="lens-glint" />
      </span>
    </div>
  )
}

export function LockShortcuts({ onCamera }: { onCamera: () => void }) {
  const { s, sys, nativeMode, toggle, goHome, tap } = useOS()

  return (
    <div className="lock-shortcuts">
      <button type="button" className="shortcut" onClick={onCamera} aria-label="Open camera">
        <Camera size={30} strokeWidth={1.7} />
      </button>
      <button
        type="button"
        className="unlock-pill"
        onClick={() => {
          tap()
          goHome()
        }}
      >
        <ChevronUp size={22} strokeWidth={2.4} />
        <span>Swipe up to unlock</span>
      </button>
      {!nativeMode && (
        <button
          type="button"
          className={`shortcut ${sys.flashlight ? 'is-on' : ''}`}
          onClick={() => toggle('flashlight')}
          aria-label={`Flashlight ${sys.flashlight ? 'on' : 'off'}`}
          aria-pressed={sys.flashlight}
        >
          <Flashlight size={28} strokeWidth={1.7} />
        </button>
      )}
      {nativeMode && <span className="shortcut shortcut-placeholder" aria-hidden />}
      {s.haptics ? <span className="sr-only">Haptics enabled</span> : null}
    </div>
  )
}

export function GestureBar({ onHome }: { onHome?: () => void } = {}) {
  const { goHome } = useOS()
  return (
    <button type="button" className="gesture-bar" onClick={onHome ?? goHome} aria-label="Go to home">
      <span />
    </button>
  )
}

export function Toasts() {
  const { toasts } = useOS()
  if (!toasts.length) return null
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div className="toast" key={toast.id}>
          <span className="toast-dot" />
          {toast.text}
        </div>
      ))}
    </div>
  )
}

export function SleepScreen() {
  const { s, sys, notifications, wake } = useOS()
  const now = useNow(1000)
  const battery = sys.battery

  return (
    <button type="button" className="sleep" onClick={wake} aria-label="Wake the screen">
      {s.aod && (
        <div className="aod">
          <p className="aod-date">{formatDate(now)}</p>
          <p className="aod-time">{formatTime(now, s.time24)}</p>
          <div className="aod-foot">
            <span className={`aod-battery ${sys.charging === true ? 'is-charging' : ''} ${battery == null ? 'is-unknown' : ''}`}>
              <span className="battery-shell">
                {battery != null && <span className="battery-fill" style={{ width: `${battery}%` }} />}
              </span>
              {battery == null ? 'Battery unavailable' : `${battery}%`}
            </span>
            {notifications.length > 0 && <span>{notifications.length} notifications</span>}
          </div>
        </div>
      )}
      {!s.aod && <span className="sleep-hint">Tap to wake</span>}
      <span className="sleep-note">Always on display · {s.aod ? 'on' : 'off'}</span>
    </button>
  )
}
