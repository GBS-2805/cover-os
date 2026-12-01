import { useLayoutEffect, useRef, useState } from 'react'

import { measureTargets, type TargetAudit } from '../a11yTargets'

/**
 * P9: keep one surface's target audit current.
 *
 * The audit runs on mount, on a resize and after anything inside the root changes, so a sheet that opens or a
 * tab that swaps controls is measured rather than remembered. It writes nothing itself: the caller puts the
 * returned numbers on the root as `data-target-*`, which is what the gates and the browser read.
 */
export function useTargetAudit<T extends HTMLElement>(floor: number) {
  const ref = useRef<T | null>(null)
  const [audit, setAudit] = useState<TargetAudit>(() => ({ floor, count: 0, smallest: 0, below: 0, scale: 1 }))
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    let frame = 0
    let last = ''
    const run = () => {
      const next = measureTargets(node as unknown as ParentNode, floor)
      const key = `${next.floor}:${next.count}:${next.smallest}:${next.below}`
      if (key === last) return
      last = key
      setAudit(next)
    }
    run()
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
    /* The frame's scale is a transform, so a window that changes shape re-sizes every target without changing one
       laid-out pixel. Re-measure on resize for the same reason the audit divides the scale out at all. */
    window.addEventListener('resize', run)
    return () => {
      resize?.disconnect()
      mutation?.disconnect()
      window.removeEventListener('resize', run)
      cancelAnimationFrame(frame)
    }
  }, [floor])
  return { ref, audit }
}
