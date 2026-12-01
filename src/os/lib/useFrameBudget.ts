import { useEffect, useRef, useState } from 'react'

import { FRAME_SAMPLE_FRAMES, frameDelta, frameReading, type FrameReading } from '../perf/frameBudget'

/**
 * P9: sample a surface's frames against its own budget.
 *
 * One burst when the surface mounts, and one more whenever it comes back to the front, so an idle screen costs
 * nothing. The worst frame is kept for the life of the surface; the reading is derived from it on every render, so
 * moving the budget re-answers `over` without re-timing a single frame.
 */
export function useFrameBudget(budget: number): FrameReading {
  const worst = useRef(0)
  const samples = useRef(0)
  const [, bump] = useState(0)

  useEffect(() => {
    let raf = 0
    let previous = 0
    let taken = 0
    const burst = () => {
      cancelAnimationFrame(raf)
      previous = 0
      taken = 0
      const step = (time: number) => {
        if (previous > 0) {
          worst.current = Math.max(worst.current, frameDelta(previous, time))
          samples.current += 1
          taken += 1
          /* Repaint as the burst runs rather than only at its end: the surface has a number to report within a few
             frames, and a burst cut short by navigation still leaves what it measured. */
          if (taken % 10 === 0) bump((count) => count + 1)
        }
        previous = time
        if (taken < FRAME_SAMPLE_FRAMES) raf = requestAnimationFrame(step)
        else bump((count) => count + 1)
      }
      raf = requestAnimationFrame(step)
    }
    burst()
    const onVisible = () => {
      if (document.visibilityState === 'visible') burst()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  return frameReading(budget, worst.current, samples.current)
}
