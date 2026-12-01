/**
 * BackgroundDoc v1: the ambient field behind a surface (P6).
 *
 * The probe's shape: a document, not five independent tokens, so one row can
 * hold an effect that actually has parameters. The validator follows
 * `schema/layout.ts`: collect every problem, tolerate unknown fields so a newer
 * document passes through an older build.
 */
import type { BackgroundDoc, BackgroundMode } from '../contracts/documents'

export const BACKGROUND_VERSION = 1 as const

export const BACKGROUND_MODES: readonly BackgroundMode[] = ['none', 'drift', 'pulse', 'rotate', 'swirl']

/** The same five words main's Customize screen and the cover's Fill row offer, so they cannot drift apart. */
export const BACKGROUND_MODE_NAMES: Record<BackgroundMode, string> = {
  none: 'None',
  drift: 'Drift',
  pulse: 'Pulse',
  rotate: 'Rotate',
  swirl: 'Swirl',
}

export const BACKGROUND_LIMITS = {
  speed: { min: 0, max: 100 },
  grain: { min: 0, max: 100 },
  stops: { min: 1, max: 4 },
  seed: { min: 0, max: 999 },
} as const

export const BACKGROUND_STOPS = ['#f04b18', '#173ef2', '#f2efe6'] as const

export function defaultBackground(stops: readonly string[] = BACKGROUND_STOPS): BackgroundDoc {
  return { mode: 'none', speed: 40, grain: 18, stops: [...stops], seed: 7 }
}

export interface BackgroundValidation {
  ok: boolean
  errors: string[]
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i

export function validateBackground(value: unknown): BackgroundValidation {
  const errors: string[] = []
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, errors: ['background must be an object'] }
  }
  const doc = value as Record<string, unknown>
  if (!BACKGROUND_MODES.includes(doc.mode as BackgroundMode)) {
    errors.push(`mode must be one of ${BACKGROUND_MODES.join(', ')}`)
  }
  for (const key of ['speed', 'grain'] as const) {
    const limit = BACKGROUND_LIMITS[key]
    const number = doc[key]
    if (typeof number !== 'number' || !Number.isFinite(number) || number < limit.min || number > limit.max) {
      errors.push(`${key} must be a number between ${limit.min} and ${limit.max}`)
    }
  }
  const stops = doc.stops
  if (!Array.isArray(stops) || stops.length < BACKGROUND_LIMITS.stops.min || stops.length > BACKGROUND_LIMITS.stops.max) {
    errors.push(`stops must be an array of ${BACKGROUND_LIMITS.stops.min}–${BACKGROUND_LIMITS.stops.max} colours`)
  } else if (stops.some((stop) => typeof stop !== 'string' || !HEX.test(stop))) {
    errors.push('every stop must be a hex colour')
  }
  if (!Number.isInteger(doc.seed) || (doc.seed as number) < BACKGROUND_LIMITS.seed.min || (doc.seed as number) > BACKGROUND_LIMITS.seed.max) {
    errors.push(`seed must be a whole number between ${BACKGROUND_LIMITS.seed.min} and ${BACKGROUND_LIMITS.seed.max}`)
  }
  return { ok: errors.length === 0, errors }
}
