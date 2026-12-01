/**
 * What a tap, a hold or a swipe does, and the state a face carries while it is being used.
 *
 * The model is the prototype's `act: { tap: { eff, to } }` with the brief's own list of effects:
 * open an app, show or hide a piece, haptic, flashlight, +1 and reset. A step is one effect and the
 * thing it acts on, and `applyCoverAct` is the whole runtime: it takes the document, the face's state
 * and one gesture, and returns the next state — plus an **error** when the step names something that
 * is not there.
 *
 * That error is the point of this module. A tap whose target has gone must not look like a tap that
 * worked: the launcher prints the outcome's error on the face instead of doing nothing quietly, and
 * the gate pins each missing-target case.
 *
 * `resolveFace` is the other half: it applies the state — the pieces a tap or a rule has put away, and
 * the counts a +1 has moved — to a copy of the document, so the painter never learns about gestures.
 * Both functions are pure; the launcher is the only thing that plays a sound or opens a window.
 */
import { resolveCoverApp, type CoverAppRef } from './apps'
import type { CoverDoc, CoverGesture } from './storage'

/** What a face carries while it is in use: the pieces put away, and the counts a +1 has moved. */
export interface CoverFaceState {
  hidden: readonly string[]
  values: Readonly<Record<string, number>>
}

export const EMPTY_FACE_STATE: CoverFaceState = { hidden: [], values: {} }

/** The state a face starts in: whatever its document already has hidden. */
export function initialFaceState(doc: CoverDoc): CoverFaceState {
  const hidden = doc.blocks.filter((block) => block.hidden).map((block) => block.id)
  return hidden.length ? { hidden, values: {} } : EMPTY_FACE_STATE
}

/** The state with more pieces put away — the rules' own hiding, folded in without dropping the taps'. */
export function withHidden(state: CoverFaceState, ids: readonly string[]): CoverFaceState {
  if (!ids.length) return state
  const hidden = new Set([...state.hidden, ...ids])
  return hidden.size === state.hidden.length ? state : { ...state, hidden: [...hidden] }
}

/** The outcome of one gesture: the next state, the things the caller must do itself, and any failure. */
export interface CoverActOutcome {
  state: CoverFaceState
  /** An app the caller should open, when the step names one that exists. */
  open?: string
  /** A device effect the caller should attempt; the browser may not have one. */
  effect?: 'haptic' | 'flashlight'
  /** What went wrong, in the face's voice; absent when the step ran. */
  error?: string
}

/** The piece a step acts on: its own `to`, or the piece the gesture was made on. */
const targetOf = (step: { to?: string }, self: string): string => step.to ?? self

/**
 * Run one gesture on one piece.
 *
 * A gesture with no step on it is not an error — the piece simply does not listen to it, and the
 * launcher only draws a button for the gestures it does. Everything else that cannot be found —
 * the piece, the app, the value a `+1` would move — is returned as an error naming what is missing.
 */
export function applyCoverAct(
  doc: CoverDoc,
  state: CoverFaceState,
  id: string,
  gesture: CoverGesture,
  apps: readonly CoverAppRef[] = [],
): CoverActOutcome {
  const block = doc.blocks.find((entry) => entry.id === id)
  if (!block) return { state, error: `No piece called “${id}”, so that ${gesture} has nothing to do.` }
  const step = block.act?.[gesture]
  if (!step) return { state }

  if (step.eff === 'openApp') {
    const wanted = targetOf(step, id)
    const app = resolveCoverApp(wanted, apps)
    if (!app) return { state, error: `No app called “${wanted}”, so nothing was opened.` }
    return { state, open: app.id }
  }

  if (step.eff === 'haptic' || step.eff === 'flashlight') return { state, effect: step.eff }

  const target = targetOf(step, id)
  const other = doc.blocks.find((entry) => entry.id === target)
  if (!other) {
    return { state, error: `No piece called “${target}”, so that ${gesture === 'tap' ? 'tap' : gesture} had nothing to ${step.eff === 'showhide' ? 'show' : step.eff}.` }
  }

  if (step.eff === 'showhide') {
    const hidden = new Set(state.hidden)
    if (hidden.has(target)) hidden.delete(target)
    else hidden.add(target)
    return { state: { ...state, hidden: [...hidden] } }
  }

  const current = other.props.value
  if (typeof current !== 'number' || !Number.isFinite(current)) {
    return { state, error: `“${target}” has no reading to count, so ${step.eff === 'plusOne' ? '+1' : 'reset'} did nothing.` }
  }
  const next = step.eff === 'plusOne' ? Math.min(100, Math.max(0, Math.round(current) + 1)) : 0
  return { state: { ...state, values: { ...state.values, [target]: next } } }
}

/**
 * The document as the face should paint it: the pieces the state puts away are gone, and a counted
 * piece paints its count instead of its own `props.value`. Returns the same object when nothing
 * changes, so a face with no gestures and no rules memoises exactly as it did before this module.
 */
export function resolveFace(doc: CoverDoc, state: CoverFaceState): CoverDoc {
  const hidden = new Set(state.hidden)
  const counted = Object.keys(state.values)
  if (!hidden.size && !counted.length) return doc
  const blocks = doc.blocks
    .filter((block) => !hidden.has(block.id))
    .map((block) => {
      const value = state.values[block.id]
      return value === undefined ? block : { ...block, props: { ...block.props, value } }
    })
  return { ...doc, blocks }
}

/** The gestures a piece listens to, in the order the editor offers them. */
export function actGestures(block: { act?: Record<string, unknown> }): CoverGesture[] {
  const act = block.act
  if (!act) return []
  return (['tap', 'hold', 'swipe'] as const).filter((gesture) => act[gesture] !== undefined)
}
