import { Children, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

/**
 * Horizontal pager with pointer dragging, axis locking and edge resistance.
 *
 * The launcher canvas is fixed at 948 x 1048 and scaled by the WebView. Pointer
 * coordinates arrive in viewport pixels, so drag distance is divided by the
 * measured canvas scale before it is applied to the track. Without that, the
 * page moves slower than the finger whenever the launcher is shown scaled.
 */
export function Pager({
  index,
  onIndex,
  children,
  className = '',
  style,
  touchAction = 'none',
}: {
  index: number
  onIndex: (index: number) => void
  children: ReactNode
  className?: string
  style?: React.CSSProperties
  /** 'none' when the parent owns vertical gestures; 'pan-y' inside a real scroller. */
  touchAction?: 'none' | 'pan-y'
}) {
  const pages = Children.toArray(children)
  const count = pages.length
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number; time: number; id: number } | null>(null)
  const indexRef = useRef(index)
  const axis = useRef<'x' | 'y' | null>(null)
  const suppressClick = useRef(false)
  const width = useRef(1)
  const scale = useRef(1)
  const suppressTimer = useRef<number | null>(null)

  useEffect(() => {
    indexRef.current = index
    // The native AppWidgetHost layer needs to know when a page is actually
    // visible; re-evaluate after the track finishes its spring transition.
    window.dispatchEvent(new Event('lumen:layout'))
    const timer = window.setTimeout(() => window.dispatchEvent(new Event('lumen:layout')), 460)
    return () => window.clearTimeout(timer)
  }, [index])

  useEffect(() => () => {
    if (suppressTimer.current) window.clearTimeout(suppressTimer.current)
  }, [])

  const reset = () => {
    start.current = null
    axis.current = null
    setDragging(false)
    setDx(0)
  }

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(count - 1, next))
    indexRef.current = clamped
    if (clamped !== index) onIndex(clamped)
  }

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (count < 2) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const target = event.target as HTMLElement
    if (target.closest('[data-noswipe],input,textarea,select,[role="slider"],[contenteditable="true"]')) return
    const rect = event.currentTarget.getBoundingClientRect()
    width.current = rect.width || 1
    scale.current = rect.width / (event.currentTarget.clientWidth || rect.width || 1) || 1
    start.current = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId }
    axis.current = null
    // Do not capture yet: capturing on pointer-down retargets pointer-up away
    // from the app button, which breaks taps and leaves long-press timers alive.
  }

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== event.pointerId) return
    const moveX = event.clientX - start.current.x
    const moveY = event.clientY - start.current.y
    if (!axis.current && (Math.abs(moveX) > 7 || Math.abs(moveY) > 7)) {
      axis.current = Math.abs(moveX) > Math.abs(moveY) ? 'x' : 'y'
      if (axis.current === 'x') {
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {
          // Touch still emits move/up without capture.
        }
      }
    }
    if (axis.current !== 'x') return
    if (Math.abs(moveX) > 6 && event.cancelable) event.preventDefault()
    setDragging(true)
    const atStart = indexRef.current === 0 && moveX > 0
    const atEnd = indexRef.current === count - 1 && moveX < 0
    // Divide by scale so the visible track follows the finger 1:1 at any zoom.
    setDx((atStart || atEnd ? moveX * 0.28 : moveX) / scale.current)
  }

  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== event.pointerId) return
    const moveX = event.clientX - start.current.x
    const elapsed = Math.max(1, performance.now() - start.current.time)
    const velocity = moveX / elapsed
    const threshold = Math.min(72, width.current * 0.1)
    const paged =
      axis.current === 'x' &&
      (moveX < -threshold || velocity < -0.3 || moveX > threshold || velocity > 0.3)
    if (paged) {
      suppressClick.current = true
      if (suppressTimer.current) window.clearTimeout(suppressTimer.current)
      suppressTimer.current = window.setTimeout(() => {
        suppressClick.current = false
      }, 420)
      if (moveX < 0) go(indexRef.current + 1)
      else go(indexRef.current - 1)
    }
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch {
      // The browser may have released capture already.
    }
    reset()
  }

  const cancel = () => {
    // A canceled touch (scroll takeover, system gesture, call) must not leave
    // the track mid-drag or suppress the next deliberate tap.
    suppressClick.current = false
    reset()
  }

  const shift = count > 0 ? index * (100 / count) : 0

  return (
    <div
      className={`pager ${className}`}
      style={{ touchAction, ...style }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onClickCapture={(event) => {
        // A horizontal swipe must not also open the widget, folder or app below.
        if (!suppressClick.current) return
        event.preventDefault()
        event.stopPropagation()
        suppressClick.current = false
      }}
    >
      <div
        className={`pager-track ${dragging ? 'is-dragging' : ''}`}
        style={{
          width: `${count * 100}%`,
          transform: `translate3d(calc(${-shift}% + ${dx}px), 0, 0)`,
        }}
      >
        {pages.map((page, i) => (
          <div className="pager-page" key={i} style={{ width: `${100 / count}%` }} aria-hidden={i !== index}>
            {page}
          </div>
        ))}
      </div>
    </div>
  )
}

export function PagerDots({ count, index, labels }: { count: number; index: number; labels?: string[] }) {
  return (
    <div className="pager-dots" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={i === index ? 'is-active' : ''} title={labels?.[i]} />
      ))}
    </div>
  )
}
