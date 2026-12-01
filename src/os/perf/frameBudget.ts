/**
 * P9: `performance.budgets` — the frame budget, measured on the surface that has to hold it.
 *
 * The row said "no frame budget in src/os": the OS drew frames and nothing ever timed one. This module is the
 * threshold and the arithmetic; `useFrameBudget` is the burst of sampling each surface runs on itself.
 *
 * A budget is a threshold, not a throttle: the reading is the worst frame a surface has drawn against its own
 * document's budget, and `over` is the answer, so a surface that misses says so instead of looking calm.
 */

/** The budget this build ships, in ms: one frame of a 60 Hz display. */
export const FRAME_BUDGET = 16

/** The range an editor may move the budget through: below 4 ms is unachievable and above 32 is not a budget. */
export const FRAME_BUDGET_LIMITS = { min: 4, max: 32 } as const

/** How many frames one burst samples. Enough to catch a slow first paint, short enough to cost nothing. */
export const FRAME_SAMPLE_FRAMES = 60

/** A frame longer than this is a paused tab or a stalled main thread, not a drawn frame; it is capped, not claimed. */
const FRAME_PAUSE_CAP = 250

/** What one surface's sampling found. `worst` is 0 and `samples` is 0 until a frame has been timed. */
export interface FrameReading {
  budget: number
  worst: number
  samples: number
  over: boolean
}

/** The budget a document carries: a whole number of ms inside the range, and 16 for an absent or unusable value. */
export function frameBudget(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return FRAME_BUDGET
  return Math.min(FRAME_BUDGET_LIMITS.max, Math.max(FRAME_BUDGET_LIMITS.min, Math.round(value)))
}

/** The gap between two sampled frames in ms, floored at 0 and capped so a paused tab cannot poison the worst. */
export function frameDelta(previous: number, next: number): number {
  const delta = next - previous
  if (!Number.isFinite(delta) || delta <= 0) return 0
  return Math.min(FRAME_PAUSE_CAP, Math.round(delta * 10) / 10)
}

/** The reading for a surface: the worst frame it drew, and whether that frame missed the budget. */
export function frameReading(budget: number, worst: number, samples: number): FrameReading {
  const limit = frameBudget(budget)
  const drawn = Number.isFinite(worst) && worst > 0 ? Math.round(worst * 10) / 10 : 0
  return { budget: limit, worst: drawn, samples: Math.max(0, samples), over: samples > 0 && drawn > limit }
}
