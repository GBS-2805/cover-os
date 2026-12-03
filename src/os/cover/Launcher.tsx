/**
 * The cover launcher: the face as it ships, with its blocks and dock live and one way into the editor.
 *
 * This is the surface someone looks at. A block linked to an app is a real button over its cell, the
 * dock opens what it names, and a single `Edit cover` control in the empty band beside the dock opens the
 * editor — which is a separate surface (`Studio`), not a sheet laid over this one.
 *
 * It is also where a piece's gestures run. Every piece with an `act` gets one transparent button over its
 * cell, and that button tells a tap from a hold from a swipe; `applyCoverAct` decides what the step does and
 * `resolveFace` hides what a tap or a rule has put away. A step that names something missing — an app this
 * shell does not ship, a piece that has been removed — prints its sentence on the face instead of failing
 * quietly, which is the one thing this surface must never do.
 *
 * A piece that is away keeps no button over its old cell: an invisible control is a keyboard trap and a
 * screen-reader lie. It gets a visible `Show <id>` chip in the band beside the Edit pill instead, and a piece
 * a rule has put away gets nothing, because the rule decides when it comes back.
 */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'

import { CoverFace } from './Face'
import { applyCoverAct, initialFaceState, resolveFace, withHidden, type CoverFaceState } from './actions'
import { resolveCoverApp, type CoverAppRef } from './apps'
import { DOCK, blockRect } from './geometry'
import { facePercent } from './render'
import { evaluateRules } from './rules'
import { COVER_ACT_NAMES, type CoverBlockDoc, type CoverDoc, type CoverGesture } from './storage'
import { coverRadius } from './tokens'
import { useCoverLive } from './useLive'

/** A press this long is a hold, not a tap. Shorter than a click-through, longer than a slip. */
const HOLD_MS = 480

/**
 * How far a pointer travels before the release counts as a swipe rather than a tap. 40 px is a deliberate
 * move on a 430 px phone — far enough that the finger-roll of a tap cannot fake it, short enough that a
 * swipe needs no run-up.
 */
const SWIPE_PX = 40

export interface CoverLauncherProps {
  doc: CoverDoc
  apps?: readonly CoverAppRef[]
  /** Opens an app a block names; absent leaves the linked blocks inert (the gate's static render). */
  onOpenApp?: (id: string) => void
  /** Opens the editor; absent hides the control (the gate's static render). */
  onEdit?: () => void
}

export function CoverLauncher({ doc, apps = [], onOpenApp, onEdit }: CoverLauncherProps) {
  // The face someone looks at is live: a bound clock ticks and a bound count climbs before the
  // editor is ever opened, which is the point of the Data pass.
  const { live, input } = useCoverLive(doc)
  /** What this visit has done to the face: pieces put away, and counts a +1 has moved. */
  const [state, setState] = useState<CoverFaceState>(() => initialFaceState(doc))
  const [failure, setFailure] = useState<string | null>(null)

  /* The rules are read against the same instant the pieces are painted at, so a rule and a reading can
     never disagree about what time it is. */
  const rules = evaluateRules(doc.rules, doc.blocks.map((block) => block.id), input)
  const faceDoc = resolveFace(doc, withHidden(state, rules.hidden))

  const perform = (id: string, gesture: CoverGesture) => {
    const outcome = applyCoverAct(doc, state, id, gesture, apps)
    setState(outcome.state)
    setFailure(outcome.error ?? null)
    if (outcome.open) onOpenApp?.(outcome.open)
    if (outcome.effect === 'haptic') {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(24)
      else setFailure('This display has no haptics, so that tap made no movement.')
    }
    if (outcome.effect === 'flashlight') setFailure('The flashlight belongs to the phone; this face is a browser.')
  }

  /* A piece's own tap, and the stage-1 app link it may still carry instead: an act that names the tap
     wins, so a piece is never two buttons in the same cell. */
  const linked = doc.blocks.flatMap((block) => {
    if (block.act?.tap || !onOpenApp) return []
    const app = block.tap ? resolveCoverApp(block.tap, apps) : undefined
    return app ? [{ block, app }] : []
  })
  /* A piece that is away — put there by a tap, or carried in that way by a migrated document — has no
     button of its own: an invisible control is a trap for the keyboard and the screen reader alike. It gets
     a visible Show chip in the band instead, which is also how someone who forgot where it was finds it. A
     piece a *rule* has put away gets neither: the rule decides when it returns. */
  const ruleHidden = new Set(rules.hidden)
  const away = new Set(state.hidden)
  const acted = doc.blocks.filter(
    (block) => block.act && Object.keys(block.act).length > 0 && !ruleHidden.has(block.id) && !away.has(block.id),
  )

  /** Bring back a piece that is away. The chip is the only control for it, so it has to be a real one. */
  const restore = (id: string) => {
    setState((current) => ({ ...current, hidden: current.hidden.filter((entry) => entry !== id) }))
    setFailure(null)
  }

  /* A rule that names a piece the face no longer holds is worth interrupting for: it is the only sign
     the sentence stopped running. */
  const notice = failure ?? rules.problems[0] ?? null

  return (
    <CoverFace doc={faceDoc} apps={apps} onOpenApp={onOpenApp} live={live}>
      {linked.map(({ block, app }) => {
        const rect = facePercent(blockRect(block.col, block.row, block.w, block.h))
        return (
          <button
            key={block.id}
            type="button"
            data-cover-launch={block.id}
            data-cover-launch-app={app.id}
            aria-label={`Open ${app.name}`}
            onClick={() => onOpenApp?.(app.id)}
            style={{
              position: 'absolute',
              left: `${rect.x}%`,
              top: `${rect.y}%`,
              width: `${rect.w}%`,
              height: `${rect.h}%`,
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              borderRadius: coverRadius('small'),
              zIndex: 6,
            }}
          />
        )
      })}

      {acted.map((block) => (
        <GestureButton key={block.id} block={block} onGesture={(gesture) => perform(block.id, gesture)} />
      ))}

      {state.hidden.length > 0 && (
        <div data-cover-restore-row="" style={restoreRow}>
          {state.hidden.map((id) => (
            <button
              key={id}
              type="button"
              data-cover-restore={id}
              onClick={() => restore(id)}
              aria-label={`Show piece ${id} again`}
              style={restoreChip}
            >
              Show {id}
            </button>
          ))}
        </div>
      )}

      {notice && (
        <p className="cover-act-error" data-cover-act-error="" role="status" style={noticePill}>
          {notice}
        </p>
      )}

      {onEdit && (
        <button type="button" data-cover-edit="" onClick={onEdit} style={editPill}>
          Edit cover
        </button>
      )}
    </CoverFace>
  )
}

/** The gestures of one piece, read out in the button's own name. */
function actLabel(block: CoverBlockDoc, gestures: readonly CoverGesture[]): string {
  const steps = gestures.map((gesture) => {
    const step = block.act?.[gesture]
    return step ? `${gesture}: ${COVER_ACT_NAMES[step.eff]}` : gesture
  })
  return `Piece ${block.id}. ${steps.join(', ')}.`
}

/**
 * One piece's gesture surface: a transparent button over its cell that tells a tap from a hold from a
 * swipe. Pointer events carry all three; Enter and Space reach the tap, so the face is usable from the
 * keyboard, and leaving the button cancels a hold that had not fired yet.
 */
function GestureButton({ block, onGesture }: { block: CoverBlockDoc; onGesture: (gesture: CoverGesture) => void }) {
  const gestures = (['tap', 'hold', 'swipe'] as const).filter((gesture) => block.act?.[gesture])
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const held = useRef(false)
  const captured = useRef(false)

  const cancel = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }
  useEffect(() => cancel, [])

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    origin.current = { x: event.clientX, y: event.clientY }
    held.current = false
    /* Capture the pointer for the whole gesture. Without it a swipe that leaves the piece is delivered to
       whatever is underneath, so `pointerup` never reaches this button and a swipe on a small piece — one
       cell wide, shorter than the threshold — cannot fire at all. */
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
      captured.current = true
    } catch {
      captured.current = false
    }
    if (!gestures.includes('hold')) return
    timer.current = window.setTimeout(() => {
      timer.current = null
      held.current = true
      onGesture('hold')
    }, HOLD_MS)
  }

  const up = (event: PointerEvent<HTMLButtonElement>) => {
    const start = origin.current
    captured.current = false
    cancel()
    if (held.current) {
      held.current = false
      return
    }
    const dx = event.clientX - (start?.x ?? event.clientX)
    const dy = event.clientY - (start?.y ?? event.clientY)
    if (gestures.includes('swipe') && Math.hypot(dx, dy) >= SWIPE_PX) onGesture('swipe')
    else if (gestures.includes('tap')) onGesture('tap')
  }

  const key = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    if (!gestures.includes('tap')) return
    event.preventDefault()
    onGesture('tap')
  }

  const rect = facePercent(blockRect(block.col, block.row, block.w, block.h))
  return (
    <button
      type="button"
      data-cover-act={block.id}
      data-cover-act-gestures={gestures.join(',')}
      aria-label={actLabel(block, gestures)}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={() => {
        cancel()
        held.current = false
        captured.current = false
      }}
      /* Only a press that is *not* captured can be left behind; a captured one keeps reporting here until
         the release, which is what lets a swipe finish. */
      onPointerLeave={() => {
        if (!captured.current) cancel()
      }}
      onKeyDown={key}
      style={{
        position: 'absolute',
        left: `${rect.x}%`,
        top: `${rect.y}%`,
        width: `${rect.w}%`,
        height: `${rect.h}%`,
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        borderRadius: coverRadius('small'),
        zIndex: 6,
        touchAction: 'manipulation',
      }}
    />
  )
}

/**
 * The one control the face carries of its own, so it never sits on a block: immediately right of the
 * dock, in the band the two-row dock leaves free. The dock's 182 px box ends 40 px above the face's
 * bottom edge, and a 44 px control does not fit in 40 px, so it sits beside the dock rather than
 * straddling its panel — still below the lens circles, which end at y 976.5. 44 px tall, quiet enough to
 * ignore until someone looks for it.
 */
const editPill: CSSProperties = {
  position: 'absolute',
  left: DOCK.x + DOCK.width + 12,
  bottom: 14,
  height: 44,
  padding: '0 18px',
  border: '1px solid rgba(var(--cover-on-face), 0.22)',
  borderRadius: coverRadius('pill'),
  background: 'rgba(var(--cover-on-face), 0.07)',
  color: 'rgba(var(--cover-on-face), 0.72)',
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  letterSpacing: '.08em',
  textTransform: 'uppercase',
  cursor: 'pointer',
  zIndex: 7,
}

/**
 * A failed gesture, said on the face: the same band the edit pill sits in, to its left, in the accent
 * every other alert in the OS uses. Small enough not to read as chrome, loud enough to answer the tap.
 */
/**
 * The row of Show chips for pieces that are away: bottom-left, above the notice line, never over the dock.
 * Chips wrap, because a face can put several pieces away at once.
 */
const restoreRow: CSSProperties = {
  position: 'absolute',
  left: 24,
  bottom: 64,
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
  maxWidth: `calc(100% - ${DOCK.width + 48}px)`,
  zIndex: 9,
}

/** A Show chip: quiet, labelled, and 36 px so it is reachable with a thumb. */
const restoreChip: CSSProperties = {
  height: 36,
  padding: '0 12px',
  border: '1px solid rgba(var(--cover-on-face), 0.28)',
  borderRadius: coverRadius('pill'),
  background: 'rgba(18,18,18,0.72)',
  color: 'rgba(var(--cover-on-face), 0.86)',
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  letterSpacing: '.04em',
  cursor: 'pointer',
}

const noticePill: CSSProperties = {
  position: 'absolute',
  left: 24,
  bottom: 16,
  right: DOCK.width + 72,
  margin: 0,
  padding: '10px 14px',
  borderRadius: coverRadius('small'),
  background: 'rgba(18,18,18,0.82)',
  border: '1px solid rgba(255,92,48,0.45)',
  color: '#FF8A63',
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  lineHeight: 1.45,
  zIndex: 9,
}
