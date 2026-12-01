import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** A ticking date shared by every clock in the OS. */
export function useNow(interval = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), interval)
    return () => window.clearInterval(id)
  }, [interval])
  return now
}

export function usePersistent<T>(key: string, initial: T, merge?: (stored: Partial<T>) => T) {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initial
    try {
      const raw = window.localStorage.getItem(key)
      if (!raw) return initial
      const parsed = JSON.parse(raw) as Partial<T>
      if (merge) return merge(parsed)
      // Arrays must stay arrays: spreading them into an object would break
      // every consumer that iterates notes, photos, events or threads.
      if (Array.isArray(initial)) return (Array.isArray(parsed) ? parsed : initial) as T
      return { ...(initial as object), ...(parsed as object) } as T
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage full (usually photos) is not fatal: the OS keeps running.
    }
  }, [key, value])

  return [value, setValue] as const
}

/**
 * Scale the launcher design grid to the glass. The cover keeps its fixed
 * 948 x 1048 card. The inner screen sets fillHeight: its width still anchors
 * the type/icon scale, but its height is whatever Android gives the window, so
 * the home grid and lock surface stretch instead of being letterboxed into a
 * fixed 2106 px design frame.
 */
export function useFitScale(
  padding: number,
  max = 1,
  canvasWidth = 948,
  canvasHeight = 1048,
  fillHeight = false,
) {
  const ref = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ scale: 0.5, height: canvasHeight })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const rect = el.getBoundingClientRect()
      const w = Math.max(240, rect.width - padding * 2)
      const h = Math.max(280, rect.height - padding * 2)
      const scale = fillHeight
        ? Math.min(max, w / canvasWidth)
        : Math.min(max, w / canvasWidth, h / canvasHeight)
      setFit({
        scale,
        height: fillHeight ? Math.max(1, h / scale) : canvasHeight,
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('orientationchange', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('orientationchange', measure)
    }
  }, [padding, max, canvasWidth, canvasHeight, fillHeight])

  return { ref, scale: fit.scale, height: fit.height }
}

export function haptic(enabled: boolean, pattern: number | number[] = 10) {
  if (!enabled) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // Vibration is best effort.
  }
}

/** A tiny beep for timers, created on demand after a user gesture. */
export function beep(times = 1) {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    for (let i = 0; i < times; i += 1) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = 880
      const start = ctx.currentTime + i * 0.32
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.15, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.3)
    }
    window.setTimeout(() => ctx.close(), times * 340 + 400)
  } catch {
    // Audio is a nicety.
  }
}

/**
 * Vertical surface gesture. Horizontal paging belongs to Pager; this recognizer
 * only claims the vertical axis, so a nested pager and a widget long-press no
 * longer fight over the same touch. A canceled touch releases both the visual
 * drag and any click suppression.
 */
export function useSwipe(onSwipe: { up?: () => void; down?: () => void }, enabled = true) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const axis = useRef<'x' | 'y' | null>(null)
  const suppress = useRef(false)
  const suppressTimer = useRef<number | null>(null)
  const [drag, setDrag] = useState(0)

  useEffect(() => () => {
    if (suppressTimer.current) window.clearTimeout(suppressTimer.current)
  }, [])

  const reset = useCallback(() => {
    start.current = null
    axis.current = null
    setDrag(0)
  }, [])

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (!enabled) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      const target = event.target as HTMLElement
      if (target.closest('[data-noswipe],input,textarea,select,[role="slider"],[contenteditable="true"]')) return
      start.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
      axis.current = null
    },
    [enabled],
  )

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (!start.current || start.current.id !== event.pointerId) return
      const dy = event.clientY - start.current.y
      const dx = event.clientX - start.current.x
      if (!axis.current && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
        axis.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        if (axis.current === 'y') {
          try {
            event.currentTarget.setPointerCapture(event.pointerId)
          } catch {
            // Pointer capture is an enhancement; the gesture still works without it.
          }
        }
      }
      if (axis.current !== 'y') return
      if (Math.abs(dy) > 4 && event.cancelable) event.preventDefault()
      setDrag(dy)
    },
    [],
  )

  const finish = useCallback(
    (event: React.PointerEvent) => {
      if (!start.current || start.current.id !== event.pointerId) return
      const dy = event.clientY - start.current.y
      const dx = event.clientX - start.current.x
      const vertical = axis.current === 'y' && Math.abs(dy) >= 44 && Math.abs(dy) > Math.abs(dx)
      if (vertical) {
        // Do not let the pointer-up also activate an app or tile.
        suppress.current = true
        if (suppressTimer.current) window.clearTimeout(suppressTimer.current)
        suppressTimer.current = window.setTimeout(() => {
          suppress.current = false
        }, 420)
        if (dy < 0) onSwipe.up?.()
        else onSwipe.down?.()
      }
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId)
        }
      } catch {
        // Capture may already have been released by the browser.
      }
      reset()
    },
    [onSwipe, reset],
  )

  const cancel = useCallback(() => {
    // Pointer-cancel recovery: no stuck drag, no phantom tap suppression.
    suppress.current = false
    reset()
  }, [reset])

  return {
    drag,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finish,
      onPointerCancel: cancel,
      onClickCapture: (event: React.MouseEvent) => {
        if (!suppress.current) return
        event.preventDefault()
        event.stopPropagation()
        suppress.current = false
      },
    },
  }
}
