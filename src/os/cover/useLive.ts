/**
 * The cover face's one-second tick.
 *
 * The prototype recomputes its live pieces every second but only repaints when a reading
 * actually changed (`lastLive`), and so does this: the effect recomputes every second, compares
 * the values, and only hands React a new object when the stamp differs. A face with nothing bound
 * therefore renders once and then stays still, which matters when the studio is editing it.
 *
 * The input is simulated the way the prototype simulates it, because the browser has no
 * pedometer: steps climb from 4 820 at 1.3/second, and the battery comes from
 * `navigator.getBattery()` when it exists, 78 % when it does not. The phone replaces both in the
 * native pass; nothing here pretends to read a sensor.
 *
 * The first render returns no values, so a static render of the face is exactly what it was
 * before this file existed — the gate's markup and every screenshot stay deterministic.
 *
 * The tick hands back the input it read as well as the values, because the rules are evaluated against
 * `now`, `steps` and `battery` rather than against a piece's reading: one tick, one instant, one answer.
 */
import { useEffect, useRef, useState } from 'react'

import { coverLive, type CoverLive, type LiveInput } from './live'
import type { CoverDoc } from './storage'

/** The prototype's simulated pedometer: 4 820 steps, climbing 1.3 a second. */
const STEP_START = 4820
const STEPS_PER_SECOND = 1.3

/** The level the face shows when the browser has no Battery API (or refuses it). */
const BATTERY_FALLBACK = 0.78

/** The shape `navigator.getBattery()` answers with, narrowed to what this hook reads. */
interface BatteryManagerLike {
  level: number
  addEventListener?: (type: string, listener: () => void) => void
  removeEventListener?: (type: string, listener: () => void) => void
}

export function useCoverLive(doc: CoverDoc): { live: CoverLive; input: LiveInput } {
  const startedAt = useRef<number>(Date.now())
  const [battery, setBattery] = useState(BATTERY_FALLBACK)
  const [live, setLive] = useState<CoverLive>({})
  const stamp = useRef('')
  /** The instant the values in `live` were read at; the first render hands back a still face. */
  const input = useRef<LiveInput>({ now: new Date(), steps: STEP_START, battery: BATTERY_FALLBACK })

  useEffect(() => {
    if (typeof window === 'undefined') return
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> }
    if (!nav.getBattery) return
    let manager: BatteryManagerLike | null = null
    let cancelled = false
    const sync = () => {
      if (!cancelled && manager && Number.isFinite(manager.level)) setBattery(manager.level)
    }
    nav
      .getBattery()
      .then((next) => {
        if (cancelled) return
        manager = next
        sync()
        next.addEventListener?.('levelchange', sync)
      })
      .catch(() => {})
    return () => {
      cancelled = true
      manager?.removeEventListener?.('levelchange', sync)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const tick = () => {
      const now = new Date()
      const reading: LiveInput = {
        now,
        steps: STEP_START + Math.floor(((now.getTime() - startedAt.current) / 1000) * STEPS_PER_SECOND),
        battery,
      }
      input.current = reading
      const values = coverLive(doc, reading)
      const next = JSON.stringify(values)
      if (next === stamp.current) return
      stamp.current = next
      setLive(values)
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [doc, battery])

  return { live, input: input.current }
}
