import { useLayoutEffect, useState, type RefObject } from 'react'

import { effectReading, measureEffects, type EffectReading } from '../perf/effects'

/**
 * P9: keep one surface's running-effect count current.
 *
 * The count is taken after the first paint — an animation starts when its element lands, not when React renders
 * it — then again whenever the surface mutates, resizes, comes back to the front, or an animation ends. The last
 * one matters because a finite animation stops with no mutation to see: it lets go of its element on its own,
 * and only `animationend` / `animationcancel` say so. A count that did not move
 * re-renders nothing, so an idle screen with one animation costs no work; the reading itself is derived from the
 * document's cap on every render, so moving the cap re-answers `over` without counting again.
 */
export function useEffectBudget<T extends HTMLElement>(budget: number, anchor: RefObject<T | null>): EffectReading {
  const [running, setRunning] = useState(0)

  useLayoutEffect(() => {
    const node = anchor.current
    if (!node) return
    let frame = 0
    let last = -1
    const run = () => {
      const next = measureEffects(node)
      if (next === last) return
      last = next
      setRunning(next)
    }
    /* Two frames: the first lets the browser start the stylesheet's animations, the second catches the ones that
       only begin once an element from that first frame exists. */
    frame = requestAnimationFrame(() => {
      run()
      frame = requestAnimationFrame(run)
    })
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(run)
    resize?.observe(node)
    const mutation =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(run)
          })
    mutation?.observe(node, { childList: true, subtree: true, attributes: true })
    const onVisible = () => {
      if (document.visibilityState === 'visible') run()
    }
    document.addEventListener('visibilitychange', onVisible)
    /* A finite animation ends without a mutation; its own end event is the only signal it was running at all. */
    const onMotionEnd = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(run)
    }
    node.addEventListener('animationend', onMotionEnd)
    node.addEventListener('animationcancel', onMotionEnd)
    return () => {
      cancelAnimationFrame(frame)
      resize?.disconnect()
      mutation?.disconnect()
      document.removeEventListener('visibilitychange', onVisible)
      node.removeEventListener('animationend', onMotionEnd)
      node.removeEventListener('animationcancel', onMotionEnd)
    }
  }, [anchor])

  return effectReading(budget, running)
}
