/**
 * MotionDoc v1: the authorable motion document.
 *
 * Durations are capped at 400 ms by the design lint, so the schema enforces the
 * same ceiling: a document cannot describe a transition the lint would reject.
 * Element targets are NodeIds, which is why motion can follow a layer across a
 * reorder instead of pointing at an array index.
 */
import { isNodeId } from '../contracts/documents'
import type { EasingCurve, MotionDoc, Transition } from '../contracts/documents'

export const MOTION_VERSION = 1 as const

export const MOTION_LIMITS = {
  duration: { min: 0, max: 400 },
  distance: { min: 0, max: 240 },
  stagger: { min: 0, max: 120 },
  pressScale: { min: 0.8, max: 1 },
  elements: { min: 0, max: 64 },
} as const

export interface Validation {
  ok: boolean
  errors: string[]
}

const CHARACTERS = ['precise', 'soft', 'snappy', 'cinematic'] as const
const CHOREOGRAPHY = ['sequential', 'together', 'follow-through'] as const
const TRANSITIONS = ['fade', 'slide', 'scale', 'rule-wipe', 'none'] as const
const EASINGS = ['standard', 'enter', 'exit', 'linear'] as const
const SPRINGS = ['none', 'soft', 'snappy'] as const
const PRESS_HAPTICS = ['none', 'light', 'medium'] as const
const REDUCE = ['system', 'always-off', 'always-on'] as const

const isBag = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function bag(value: unknown, path: string, errors: string[]): Record<string, unknown> | undefined {
  if (!isBag(value)) {
    errors.push(`${path} must be an object`)
    return undefined
  }
  return value
}

function num(value: unknown, path: string, errors: string[], min: number, max: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    errors.push(`${path} must be a number between ${min} and ${max}`)
  }
}

function oneOf(value: unknown, path: string, errors: string[], allowed: readonly unknown[]): void {
  if (!allowed.includes(value)) errors.push(`${path} must be one of ${allowed.join(', ')}`)
}

function curve(value: unknown, path: string, errors: string[]): void {
  if (!Array.isArray(value) || value.length !== 4) {
    errors.push(`${path} must be four numbers`)
    return
  }
  value.forEach((entry, index) => {
    // Control points: x stays inside the curve, y may overshoot for a spring feel.
    const bounded = index % 2 === 0 ? 1 : 3
    num(entry, `${path}[${index}]`, errors, 0, bounded)
  })
}

function transition(value: unknown, path: string, errors: string[]): void {
  const t = bag(value, path, errors) as Partial<Transition> | undefined
  if (!t) return
  oneOf(t.kind, `${path}.kind`, errors, TRANSITIONS)
  num(t.duration, `${path}.duration`, errors, MOTION_LIMITS.duration.min, MOTION_LIMITS.duration.max)
  if (t.easing !== undefined && !Array.isArray(t.easing)) oneOf(t.easing, `${path}.easing`, errors, EASINGS)
  else if (Array.isArray(t.easing)) curve(t.easing as EasingCurve, `${path}.easing`, errors)
  if (t.spring !== undefined) oneOf(t.spring, `${path}.spring`, errors, SPRINGS)
  num(t.distance, `${path}.distance`, errors, MOTION_LIMITS.distance.min, MOTION_LIMITS.distance.max)
}

/** Material's motion defaults, as ThemeDoc's motion layer already uses. */
export function motionDefaults(): MotionDoc {
  const standard: EasingCurve = [0.4, 0, 0.2, 1]
  const decelerate: EasingCurve = [0, 0, 0.2, 1]
  const accelerate: EasingCurve = [0.4, 0, 1, 1]
  return {
    v: MOTION_VERSION,
    character: 'precise',
    choreography: 'sequential',
    easing: { standard, decelerate, accelerate },
    durations: { short: 175, medium: 250, long: 350 },
    page: { kind: 'fade', duration: 250, easing: 'standard', distance: 16 },
    panel: { kind: 'slide', duration: 250, easing: 'enter', distance: 32 },
    lock: { kind: 'scale', duration: 350, easing: 'standard', distance: 16 },
    elements: [],
    values: [],
    press: { scale: 0.98, haptic: 'light' },
    reduceMotion: 'system',
  }
}

/** Structural + range validation. Collects every problem, never throws. */
export function validateMotion(value: unknown): Validation {
  const errors: string[] = []
  if (!isBag(value)) return { ok: false, errors: ['motion must be an object'] }

  if (value.v !== MOTION_VERSION) errors.push(`v must be ${MOTION_VERSION}`)
  oneOf(value.character, 'character', errors, CHARACTERS)
  oneOf(value.choreography, 'choreography', errors, CHOREOGRAPHY)

  const easing = bag(value.easing, 'easing', errors)
  if (easing) {
    curve(easing.standard, 'easing.standard', errors)
    curve(easing.decelerate, 'easing.decelerate', errors)
    curve(easing.accelerate, 'easing.accelerate', errors)
  }

  const durations = bag(value.durations, 'durations', errors)
  if (durations) {
    for (const key of ['short', 'medium', 'long'] as const) {
      num(durations[key], `durations.${key}`, errors, MOTION_LIMITS.duration.min, MOTION_LIMITS.duration.max)
    }
  }

  for (const key of ['page', 'panel', 'lock'] as const) transition(value[key], key, errors)

  if (!Array.isArray(value.elements)) errors.push('elements must be an array')
  else {
    if (value.elements.length > MOTION_LIMITS.elements.max) {
      errors.push(`elements must contain at most ${MOTION_LIMITS.elements.max} entries`)
    }
    value.elements.forEach((raw, index) => {
      const path = `elements[${index}]`
      const entry = bag(raw, path, errors)
      if (!entry) return
      if (!isNodeId(entry.target)) errors.push(`${path}.target must be a screen/layer node id`)
      transition(entry.enter, `${path}.enter`, errors)
      num(entry.stagger, `${path}.stagger`, errors, MOTION_LIMITS.stagger.min, MOTION_LIMITS.stagger.max)
    })
  }

  if (!Array.isArray(value.values)) errors.push('values must be an array')
  else {
    if (value.values.length > MOTION_LIMITS.elements.max) {
      errors.push(`values must contain at most ${MOTION_LIMITS.elements.max} entries`)
    }
    value.values.forEach((raw, index) => {
      const path = `values[${index}]`
      const entry = bag(raw, path, errors)
      if (!entry) return
      if (!isNodeId(entry.target)) errors.push(`${path}.target must be a screen/layer node id`)
      transition(entry.enter, `${path}.enter`, errors)
    })
  }

  const press = bag(value.press, 'press', errors)
  if (press) {
    num(press.scale, 'press.scale', errors, MOTION_LIMITS.pressScale.min, MOTION_LIMITS.pressScale.max)
    oneOf(press.haptic, 'press.haptic', errors, PRESS_HAPTICS)
  }

  oneOf(value.reduceMotion, 'reduceMotion', errors, REDUCE)

  return { ok: errors.length === 0, errors }
}

export function isMotionDoc(value: unknown): value is MotionDoc {
  return validateMotion(value).ok
}
