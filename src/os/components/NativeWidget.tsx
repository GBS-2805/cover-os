import { useEffect, useRef } from 'react'

import { setNativeWidgetLayout } from '../native'
import { useOS } from '../store'

const slots = new Map<number, HTMLElement>()
const BLOCKED_SELECTOR = '.boot,.theme-upgrade,.sheet-layer,.panel-layer,.drawer-screen,.app-host'
let frame = 0
let watching = false
let transitionTimer = 0

function isPagerMoving() {
  if (document.querySelector('.pager-track.is-dragging')) return true
  return Array.from(document.querySelectorAll('.pager-track')).some((track) =>
    track.getAnimations().some((animation) => animation.playState === 'running'),
  )
}

function commit() {
  frame = 0
  if (typeof window === 'undefined' || !window.LumenWidgets) return

  const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 1
  const blocked = Boolean(document.querySelector(BLOCKED_SELECTOR))
  const moving = !blocked && isPagerMoving()
  const widgets: { id: number; x: number; y: number; width: number; height: number; radius: number }[] = []

  if (!blocked && !moving) {
    for (const [id, element] of slots) {
      if (!element.isConnected || element.closest('.layout-preview')) continue
      const page = element.closest('.pager-page')
      if (page?.getAttribute('aria-hidden') === 'true') continue
      const rect = element.getBoundingClientRect()
      if (rect.width < 8 || rect.height < 8) continue
      if (rect.bottom <= 0 || rect.top >= viewportHeight || rect.right <= 0 || rect.left >= viewportWidth) continue
      widgets.push({
        id,
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
        radius: 20,
      })
    }
  }

  setNativeWidgetLayout(JSON.stringify({ viewportWidth, viewportHeight, widgets }))
  if (moving) {
    window.clearTimeout(transitionTimer)
    transitionTimer = window.setTimeout(schedule, 80)
  }
}

function schedule() {
  if (frame) return
  frame = window.requestAnimationFrame(commit)
}

function installWatchers() {
  if (watching) return
  watching = true
  window.addEventListener('resize', schedule)
  window.addEventListener('orientationchange', schedule)
  window.addEventListener('scroll', schedule, true)
  window.addEventListener('transitionend', schedule, true)
  window.addEventListener('lumen:layout', schedule)
  document.addEventListener('visibilitychange', schedule)
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(schedule).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'aria-hidden'],
    })
  }
}

/** Register one real AppWidgetHost slot with the native overlay. */
export function registerNativeWidget(id: number, element: HTMLElement) {
  slots.set(id, element)
  installWatchers()
  schedule()
  return () => {
    slots.delete(id)
    schedule()
  }
}

export function refreshNativeWidgetLayout() {
  schedule()
}

/**
 * The React side owns an empty, non-interactive placeholder. The real pixels
 * are an AppWidgetHostView in the native layer above the WebView; this keeps
 * RemoteViews (and every touch, update and click PendingIntent inside them)
 * genuine instead of drawing a screenshot.
 */
export function NativeWidgetSlot({ id }: { id: number }) {
  const { nativeMode, nativeWidgets } = useOS()
  const ref = useRef<HTMLDivElement>(null)
  const bound = nativeWidgets.bound.some((widget) => widget.id === id)

  useEffect(() => {
    const element = ref.current
    if (!nativeMode || !element) return
    return registerNativeWidget(id, element)
  }, [id, nativeMode])

  return (
    <div className="native-widget-slot" data-native-widget-id={id} ref={ref}>
      {(!nativeMode || !bound) && (
        <div className="native-widget-fallback">
          <strong>Android widget</strong>
          <span>{nativeMode ? 'Waiting for the native widget layer' : 'Shown on the installed app'}</span>
        </div>
      )}
    </div>
  )
}

