import { Minus, X } from 'lucide-react'
import { useRef, type PointerEvent as ReactPointerEvent } from 'react'

import { useOS } from '../store'
import { AppIcon } from './ui'

const CANVAS_WIDTH = 948
const CANVAS_HEIGHT = 1048
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

type Drag = {
  mode: 'move' | 'resize'
  startX: number
  startY: number
  x: number
  y: number
  width: number
  height: number
}

export function PopupWindow() {
  const { popup, apps, movePopup, resizePopup, minimizePopup, restorePopup, closePopup } = useOS()
  const drag = useRef<Drag | null>(null)

  if (!popup) return null
  const app = apps.find((candidate) => candidate.id === popup.appId)
  const Component = app?.component
  if (!app || !Component) return null

  if (popup.minimized) {
    return (
      <div className="popup-layer">
        <button
          type="button"
          className="popup-bubble"
          style={{ left: clamp(popup.x, 20, CANVAS_WIDTH - 190), top: clamp(popup.y, 120, CANVAS_HEIGHT - 100) }}
          onClick={restorePopup}
          aria-label={`Restore ${app.name} pop-up`}
        >
          <AppIcon app={app} size="sm" />
          <span>{app.name}</span>
        </button>
      </div>
    )
  }

  const begin = (event: ReactPointerEvent<HTMLElement>, mode: 'move' | 'resize') => {
    if (mode === 'move' && (event.target as HTMLElement).closest('button')) return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointer events cannot capture; move/resize still run on the
      // element's own handlers, which is what the browser harness drives.
    }
    drag.current = {
      mode,
      startX: event.clientX,
      startY: event.clientY,
      x: popup.x,
      y: popup.y,
      width: popup.width,
      height: popup.height,
    }
  }

  const move = (event: ReactPointerEvent<HTMLElement>) => {
    const current = drag.current
    if (!current) return
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    if (current.mode === 'move') {
      movePopup(
        clamp(current.x + dx, 14, CANVAS_WIDTH - current.width - 14),
        clamp(current.y + dy, 96, CANVAS_HEIGHT - current.height - 26),
      )
    } else {
      resizePopup(
        clamp(current.width + dx, 380, 900),
        clamp(current.height + dy, 340, 900),
      )
    }
  }

  const end = () => {
    drag.current = null
  }

  return (
    <div className="popup-layer">
      <div
        className="popup-window"
        role="dialog"
        aria-label={`${app.name} pop-up`}
        aria-modal="false"
        data-cover={popup.cover ? 'on' : 'off'}
        style={{ left: popup.x, top: popup.y, width: popup.width, height: popup.height }}
      >
        <header
          className="popup-head"
          onPointerDown={(event) => begin(event, 'move')}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <AppIcon app={app} size="sm" />
          <span className="popup-title">{app.name}</span>
          {popup.cover && <span className="popup-badge">Cover</span>}
          <button type="button" aria-label={`Minimize ${app.name} pop-up`} onClick={minimizePopup}>
            <Minus size={18} />
          </button>
          <button type="button" aria-label={`Close ${app.name} pop-up`} onClick={closePopup}>
            <X size={18} />
          </button>
        </header>
        <div className="popup-body">
          <Component close={closePopup} />
        </div>
        <button
          type="button"
          className="popup-resize"
          aria-label={`Resize ${app.name} pop-up`}
          onPointerDown={(event) => begin(event, 'resize')}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        />
      </div>
    </div>
  )
}
