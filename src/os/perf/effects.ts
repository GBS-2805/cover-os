/**
 * P9: `performance.effects` — the effects budget, counted on the surface that runs them.
 *
 * The row said "no effect budget in src/os": both screens animate, and nothing ever counted how many animations
 * were live at once. This module is the cap and the count; `useEffectBudget` is the measurement each surface
 * takes of itself.
 *
 * An effect here is a CSS animation the surface is running. A transition is not one: it answers a tap that has
 * already happened, while an animation keeps running on its own until it is stopped — which is the cost a budget
 * can bound. `getAnimations` also lists animations that are paused or finished but still attached; only a running
 * one costs a frame.
 */

/** The cap this build ships: two effects at once, which is what the cover's own motions usually fill. */
export const EFFECT_BUDGET = 2

/** The range an editor may move the cap through: none at all, up to the twelve a screen can run without noise. */
export const EFFECT_LIMITS = { min: 0, max: 12 } as const

/** The attribute that marks an audit root, so a nested surface counts its own animations rather than inheriting them. */
export const EFFECT_ROOT_ATTR = 'data-effect-audit'

/** What one surface's count found. `running` is 0 until an animation starts. */
export interface EffectReading {
  budget: number
  running: number
  over: boolean
}

/** The cap a document carries: a whole number inside the range, and 2 for an absent or unusable value. */
export function effectBudget(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return EFFECT_BUDGET
  return Math.min(EFFECT_LIMITS.max, Math.max(EFFECT_LIMITS.min, Math.round(value)))
}

/** The reading for a surface: how many effects it is running, and whether that is over its cap. */
export function effectReading(budget: number, running: number): EffectReading {
  const limit = effectBudget(budget)
  const count = Number.isFinite(running) && running > 0 ? Math.round(running) : 0
  return { budget: limit, running: count, over: count > limit }
}

/**
 * Count the animations `root` is running, in its own subtree.
 *
 * An animation belongs to its nearest audit root, so the cover's face, which draws inside the main shell, is
 * counted once — by the face — instead of twice. An animation whose target has been detached belongs to no root
 * above it, so it still counts where it was found.
 */
export function measureEffects(root: Element): number {
  if (typeof root.getAnimations !== 'function') return 0
  let running = 0
  for (const animation of root.getAnimations({ subtree: true })) {
    if (animation.playState !== 'running') continue
    const target = (animation.effect as KeyframeEffect | null)?.target
    if (target instanceof Element && target.closest(`[${EFFECT_ROOT_ATTR}]`) !== root) continue
    running += 1
  }
  return running
}
