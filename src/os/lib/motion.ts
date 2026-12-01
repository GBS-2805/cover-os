/**
 * Runtime motion and state-layer tokens.
 *
 * The values live in the MotionDoc/ThemeDoc contracts (`MATERIAL_MOTION`,
 * `MATERIAL_STATE_LAYERS`, adapted from Google Material Design 2 (motion) and
 * Material Design 3 (interaction states) under the Apache License 2.0 — see
 * NOTICE.md). This module is the only place that turns
 * them into something the shell consumes:
 *
 *   motionCssVars()      → the `--motion-*` and `--state-*` custom properties
 *                          OsRoot writes on `.os`, so the stylesheet transitions
 *                          (page change, folder sheet, panel, app open, lock)
 *                          read the tokens instead of hard-coded numbers.
 *   motionTransition()   → the same tokens in the shape `motion` expects for the
 *                          React-driven panel and boot transitions.
 *
 * Nothing here adds a Material component, easing style or ripple: the flat
 * material default and the editorial rules stay as they were.
 */
import { MATERIAL_MOTION, MATERIAL_STATE_LAYERS } from '../contracts/documents'
import type { EasingCurve } from '../contracts/documents'

export type MotionKind = 'page' | 'panel' | 'open' | 'lock'

const ROUTES: Record<
  MotionKind,
  {
    duration: keyof typeof MATERIAL_MOTION.durations
    easing: keyof typeof MATERIAL_MOTION.easing
  }
> = {
  page: { duration: 'medium', easing: 'standard' },
  panel: { duration: 'medium', easing: 'decelerate' },
  open: { duration: 'short', easing: 'decelerate' },
  lock: { duration: 'long', easing: 'standard' },
}

export interface MotionTransition {
  /** Seconds, the unit `motion` expects. */
  duration: number
  ease: EasingCurve
}

export function motionTransition(kind: MotionKind): MotionTransition {
  const route = ROUTES[kind]
  return {
    duration: MATERIAL_MOTION.durations[route.duration] / 1000,
    ease: MATERIAL_MOTION.easing[route.easing],
  }
}

const curve = (values: EasingCurve) => `cubic-bezier(${values.join(', ')})`

export function motionCssVars(speed = 1, reduced = false): Record<string, string> {
  const { easing, durations } = MATERIAL_MOTION
  // ThemeDoc.motion.speed is a multiplier on the Material durations. A zero
  // speed (or reduce-motion) still leaves a non-zero value so the transitionend
  // events the shell listens for continue to fire.
  const scale = reduced || speed <= 0 ? 0.001 : speed
  const duration = (ms: number) => `${Math.max(1, Math.round(ms * scale))}ms`
  return {
    '--motion-ease-standard': curve(easing.standard),
    '--motion-ease-decelerate': curve(easing.decelerate),
    '--motion-ease-accelerate': curve(easing.accelerate),
    '--motion-duration-short': duration(durations.short),
    '--motion-duration-medium': duration(durations.medium),
    '--motion-duration-long': duration(durations.long),
    '--state-rest': String(MATERIAL_STATE_LAYERS.rest),
    '--state-hover': String(MATERIAL_STATE_LAYERS.hover),
    '--state-focus': String(MATERIAL_STATE_LAYERS.focus),
    '--state-pressed': String(MATERIAL_STATE_LAYERS.pressed),
    '--state-dragged': String(MATERIAL_STATE_LAYERS.dragged),
  }
}
