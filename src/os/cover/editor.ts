/**
 * P5 step 6: the cell editor's pure operations.
 *
 * The face is grid-addressed, so an edit is a whole number of cells, never a percentage:
 * a drag moves a block's quad on the 6 × 6 grid and a handle resizes its span. Every
 * function returns a new `CoverDoc` — the stored one is never mutated — clamps inside
 * `GRID`, keeps the block's paint data untouched, and throws on an id the document does
 * not hold, the contract `layout/editor.ts` keeps. The editor persists the result through
 * `writeCover`, which writes `lumen.cover.v1` and nothing else.
 *
 * The dock's two actions are the same kind of operation: `addBlock` appends a piece from the
 * block library at the first slot no block occupies, and `removeBlock` takes one away. The dock
 * row and the background are never touched by either. The library (`./library`) is the prototype's
 * own `BLOCKS` defaults — its sizes, its props and its paint — and the painter reads the same
 * entries, so a piece the shelf offers is one the face already paints, not an empty tile.
 * `linkBlock` is the third edit: it points one block at an app, or clears the link.
 */
import { TARGET_FLOOR, targetFloor } from '../a11yTargets'
import { FRAME_BUDGET, frameBudget } from '../perf/frameBudget'
import { EFFECT_BUDGET, effectBudget } from '../perf/effects'
import type { TextArt } from '../contracts/documents'
import { isTextArt } from '../typeArt'
import { GRID } from './geometry'
import { COVER_IMAGE_IDS } from './assets'
import { sourcesFor, type CoverSourceId } from './live'
import { BLOCK_LIBRARY, COVER_TEXT_MAX, blockFields, blockTemplate } from './library'
import { isCoverPluginBlock, type CoverPluginBlock } from './pluginBlock'
import { isCoverCritique, type CoverCritiqueDoc } from './critique'
import {
  COVER_DOCK_KINDS,
  COVER_FULL_AT_MAX,
  COVER_GESTURES,
  COVER_MOTION_SPEED,
  COVER_RADIUS_MAX,
  COVER_RULE_MAX,
  isCoverActStep,
  isCoverBgFill,
  isCoverColour,
  isCoverMotion,
  isCoverMotionSpeed,
  isCoverMotionSpec,
  isCoverPaint,
  isCoverRule,
  type CoverActStep,
  type CoverBgFill,
  type CoverBlockDoc,
  type CoverDockKind,
  type CoverDoc,
  type CoverGesture,
  type CoverMotionId,
  type CoverMotionSpec,
  type CoverPaint,
  type CoverRule,
} from './storage'
import { coverTheme, isCoverThemeId, type CoverThemeId } from './themes'

/** A block's quad in cells. */
interface Cell {
  col: number
  row: number
  w: number
  h: number
}

/** True when two quads share at least one cell. */
const sharesCell = (a: Cell, b: Cell): boolean =>
  !(a.col + a.w <= b.col || b.col + b.w <= a.col || a.row + a.h <= b.row || b.row + b.h <= a.row)

/** A whole number of cells, clamped: a non-finite or zero delta leaves the block where it is. */
const cells = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.trunc(value) || 0))

/** Apply one block's new cell to a copy of the document, or throw when the id is unknown. */
function withCell(doc: CoverDoc, id: string, next: (block: CoverBlockDoc) => Partial<Cell>): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  return { ...doc, blocks: doc.blocks.map((block) => (block.id === id ? { ...block, ...next(block) } : block)) }
}

/** Move a block by whole cells, clamped so its quad stays inside the grid. */
export function moveBlock(doc: CoverDoc, id: string, dCol: number, dRow: number): CoverDoc {
  return withCell(doc, id, (block) => ({
    col: cells(block.col + dCol, 0, GRID.cols - block.w),
    row: cells(block.row + dRow, 0, GRID.rows - block.h),
  }))
}

/** Resize a block from its top-left corner by whole cells, at least one cell, inside the grid. */
export function resizeBlock(doc: CoverDoc, id: string, dW: number, dH: number): CoverDoc {
  return withCell(doc, id, (block) => ({
    w: cells(block.w + dW, 1, GRID.cols - block.col),
    h: cells(block.h + dH, 1, GRID.rows - block.row),
  }))
}

/**
 * The first `w` × `h` slot no block occupies, or the emptiest one when the grid has none.
 *
 * The prototype's `findSpot`, minus its camera test: no cell of the grid touches a lens, which
 * `verify-cover` asserts over all 36, so a grid-aligned slot can never land under glass. `clear`
 * is false only when the grid is full, and then the block goes on the emptiest slot as it does there.
 */
export function spareCell(doc: CoverDoc, w: number, h: number): { col: number; row: number; clear: boolean } {
  let best: { col: number; row: number; cost: number } | null = null
  for (let row = 0; row <= GRID.rows - h; row++) {
    for (let col = 0; col <= GRID.cols - w; col++) {
      const cost = doc.blocks.filter((block) => sharesCell({ col, row, w, h }, block)).length
      if (!cost) return { col, row, clear: true }
      if (!best || cost < best.cost) best = { col, row, cost }
    }
  }
  return { col: best?.col ?? 0, row: best?.row ?? 0, clear: false }
}

/**
 * The next `p<n>` id: one past the highest numbered block, so an id is unique in the document.
 * Removing the highest block frees its number for reuse — the prototype's `uid` counts up instead
 * but resets to 100 on every load, which lets it hand out an id the document already holds.
 */
function nextId(doc: CoverDoc): string {
  const highest = doc.blocks.reduce((max, block) => (/^p\d+$/.test(block.id) ? Math.max(max, Number(block.id.slice(1))) : max), 0)
  return `p${highest + 1}`
}

/**
 * Add one type from the library at the first clear slot. The caller gets the id back so it can
 * select what it just added, and `clear` so it can say when the grid had no room.
 */
export function addBlock(doc: CoverDoc, type = BLOCK_LIBRARY[0].type): { doc: CoverDoc; id: string; clear: boolean } {
  const template = blockTemplate(type)
  if (!template) throw new Error(`no block type ${type}`)
  const spot = spareCell(doc, template.w, template.h)
  const id = nextId(doc)
  const block: CoverBlockDoc = {
    id,
    type: template.type,
    col: spot.col,
    row: spot.row,
    w: template.w,
    h: template.h,
    // A copy, so an edit on the face can never write through to the library's defaults.
    props: { ...template.props },
    ...(template.paint ? { paint: { kind: 'solid' as const, value: template.paint } } : {}),
  }
  return { doc: { ...doc, blocks: [...doc.blocks, block] }, id, clear: spot.clear }
}

/**
 * Write one of a piece's own props through its type's field spec — the same spec the Edit tab renders,
 * so the editor cannot store a value the panel could not show. A number is clamped to its range and
 * rounded to its step, a choice must be one of its options, a bool must be a bool, and a key the type
 * does not carry is refused rather than written into `props`.
 */
export function setBlockProp(doc: CoverDoc, id: string, key: string, value: string | number | boolean): CoverDoc {
  const block = doc.blocks.find((entry) => entry.id === id)
  if (!block) throw new Error(`no block ${id}`)
  const field = blockFields(block.type).find((entry) => entry.key === key)
  if (!field) throw new Error(`no field ${key} on ${block.type}`)
  let next: string | number | boolean
  if (field.kind === 'number') {
    const number = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(number)) throw new Error(`${key} is not a number`)
    const step = field.step ?? 1
    /* Snapped to the step grid and then cleaned of binary noise (`Math.round(0.86 / 0.01) * 0.01` is not 0.86), so a
       control can hold the painter's own default instead of a value a write would nudge. */
    const snapped = Number((Math.round(number / step) * step).toFixed(6))
    next = Math.min(field.max ?? 100, Math.max(field.min ?? 0, snapped))
  } else if (field.kind === 'text') {
    if (typeof value !== 'string') throw new Error(`${key} is not text`)
    /* A label on a face, not a paragraph: the field stores its first `COVER_TEXT_MAX` characters. */
    next = value.slice(0, COVER_TEXT_MAX)
  } else if (field.kind === 'choice') {
    if (typeof value !== 'string' || !field.options?.some((option) => option.value === value)) {
      throw new Error(`no choice ${String(value)} for ${key}`)
    }
    next = value
  } else {
    if (typeof value !== 'boolean') throw new Error(`${key} is not a boolean`)
    next = value
  }
  return {
    ...doc,
    blocks: doc.blocks.map((entry) => (entry.id === id ? { ...entry, props: { ...entry.props, [key]: next } } : entry)),
  }
}

/**
 * Write a piece's fill: merge a patch onto its paint, then check the result with the same predicate the
 * document validator uses. A fill the face cannot paint is refused rather than stored, and an undefined field
 * is dropped instead of written, so the stored paint stays the smallest one that describes it.
 */
export function setBlockPaint(doc: CoverDoc, id: string, patch: Partial<CoverPaint>): CoverDoc {
  const block = doc.blocks.find((entry) => entry.id === id)
  if (!block) throw new Error(`no block ${id}`)
  const merged = { ...(block.paint ?? { kind: 'solid' as const, value: 'paper' }), ...patch }
  const clean = Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== undefined))
  if (!isCoverPaint(clean)) throw new Error('paint is not a fill the face can paint')
  return {
    ...doc,
    blocks: doc.blocks.map((entry) => (entry.id === id ? { ...entry, paint: clean } : entry)),
  }
}

/**
 * Write a piece's own corner and alpha — the two controls behind the Edit tab's More. A corner is a whole
 * number of px the face can paint and an alpha runs 0–1; anything else is refused rather than stored, and an
 * explicit `undefined` drops the field so the piece goes back to the face's default.
 */
export function setBlockStyle(
  doc: CoverDoc,
  id: string,
  patch: Partial<Pick<CoverBlockDoc, 'radius' | 'opacity'>>,
): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  const { radius, opacity } = patch
  if (radius !== undefined && (!Number.isInteger(radius) || radius < 0 || radius > COVER_RADIUS_MAX)) {
    throw new Error(`radius is not a whole number of px from 0 to ${COVER_RADIUS_MAX}`)
  }
  if (opacity !== undefined && (!Number.isFinite(opacity) || opacity < 0 || opacity > 1)) {
    throw new Error('opacity is not a number from 0 to 1')
  }
  return {
    ...doc,
    blocks: doc.blocks.map((block) => {
      if (block.id !== id) return block
      const next = { ...block }
      if ('radius' in patch) {
        if (radius === undefined) delete next.radius
        else next.radius = radius
      }
      if ('opacity' in patch) {
        if (opacity === undefined) delete next.opacity
        else next.opacity = opacity
      }
      return next
    }),
  }
}

/**
 * Dress the face in a theme: the palette it resolves its fills through and the face's own colour, in one
 * edit. A theme this build does not carry is refused, so a document cannot name a palette nothing paints.
 */
export function setCoverTheme(doc: CoverDoc, id: CoverThemeId): CoverDoc {
  if (!isCoverThemeId(id)) throw new Error(`no theme ${String(id)}`)
  return { ...doc, theme: id, bg: coverTheme(id).face }
}

/**
 * Paint the face's own background. The theme keeps deciding the fills, so a face can be dark while its pieces
 * stay light; a value that is not a colour is refused, because the reader would refuse it on the way back in.
 */
export function setCoverBg(doc: CoverDoc, bg: string): CoverDoc {
  if (!isCoverColour(bg)) throw new Error(`not a colour ${String(bg)}`)
  return { ...doc, bg }
}

/**
 * A fill reduced to what its kind paints, with its numbers clamped the way every other edit clamps them: a
 * gradient keeps a second colour and an angle, a mesh a second colour, a noise a grain, and a value at the
 * painter's default is dropped rather than stored. Switching Noise to Gradient therefore leaves no grain behind,
 * and a panel that types 400 stores 359 instead of throwing mid-keystroke.
 */
function normaliseBgFill(fill: CoverBgFill): CoverBgFill {
  /* Motion is a property of the fill whatever kind it is, so it is carried before the kind's own fields. */
  const motion =
    fill.motion && fill.motion !== 'none'
      ? { motion: fill.motion, ...(fill.speed !== undefined && fill.speed !== 40 ? { speed: Math.min(100, Math.max(0, Math.round(fill.speed))) } : {}) }
      : {}
  if (fill.kind === 'noise') {
    const grain = Math.min(100, Math.max(0, Math.round(fill.grain ?? 40)))
    return grain === 40 ? { kind: 'noise', ...motion } : { kind: 'noise', grain, ...motion }
  }
  /* A thermal ramp is its own five stops: it has no second colour to keep and no grain, so switching to it
     drops both rather than storing fields the painter never reads. */
  if (fill.kind === 'thermal') {
    const angle = Math.min(359, Math.max(0, Math.round(fill.angle ?? 135)))
    return angle === 135 ? { kind: 'thermal', ...motion } : { kind: 'thermal', angle, ...motion }
  }
  const next: CoverBgFill = { kind: fill.kind, ...motion }
  if (fill.to !== undefined) next.to = fill.to
  if (fill.kind === 'gradient') {
    const angle = Math.min(359, Math.max(0, Math.round(fill.angle ?? 135)))
    if (angle !== 135) next.angle = angle
  }
  return next
}

/**
 * Paint the face's background with a fill — a gradient, a mesh or a noise — over the colour it already wears.
 * The colour and every piece stay where they are, so one tap switches Noise to Gradient without rebuilding the
 * face; `null` is Solid, which drops the field rather than storing a fill that paints nothing.
 */
/**
 * P9: the floor the face audits its own controls against. The shipped 44 drops the field rather than storing
 * the default, and a value outside the range the editors offer is clamped to the range.
 */
export function setCoverTargets(doc: CoverDoc, targets: number): CoverDoc {
  if (typeof targets !== 'number' || !Number.isFinite(targets)) throw new Error('that is not a target floor')
  const floor = targetFloor(targets)
  if (floor === TARGET_FLOOR) {
    const { targets: _targets, ...rest } = doc
    return rest
  }
  return { ...doc, targets: floor }
}

/**
 * P9: the budget the face measures its own frames against. The shipped 16 drops the field rather than storing the
 * default, and a value outside the offered range is clamped to it.
 */
export function setCoverFrameBudget(doc: CoverDoc, budget: number): CoverDoc {
  if (typeof budget !== 'number' || !Number.isFinite(budget)) throw new Error('that is not a frame budget')
  const value = frameBudget(budget)
  if (value === FRAME_BUDGET) {
    const { frameBudget: _budget, ...rest } = doc
    return rest
  }
  return { ...doc, frameBudget: value }
}

/**
 * P9: the number of effects the face may run at once. The shipped 2 drops the field rather than storing the
 * default, and a value outside the offered range is clamped to it.
 */
export function setCoverEffectBudget(doc: CoverDoc, effects: number): CoverDoc {
  if (typeof effects !== 'number' || !Number.isFinite(effects)) throw new Error('that is not an effects budget')
  const value = effectBudget(effects)
  if (value === EFFECT_BUDGET) {
    const { effects: _effects, ...rest } = doc
    return rest
  }
  return { ...doc, effects: value }
}

/**
 * P8: the art the face's own words wear. `fill` is the ink a word always had, so it drops the field rather
 * than storing the default; an art the face does not paint is refused.
 */
export function setCoverTextArt(doc: CoverDoc, art: TextArt): CoverDoc {
  if (!isTextArt(art)) throw new Error('that is not a text art the face can paint')
  if (art === 'fill') {
    const { textArt: _textArt, ...rest } = doc
    return rest
  }
  return { ...doc, textArt: art }
}

/**
 * P2: whether the editor may pick several pieces at once. On is the default, so it drops the field rather than
 * storing it, the same way a default budget or text art is dropped.
 */
export function setCoverMultiSelect(doc: CoverDoc, on: boolean): CoverDoc {
  if (typeof on !== 'boolean') throw new Error('that is not a multi-select setting')
  if (on) {
    const { multiSelect: _multiSelect, ...rest } = doc
    return rest
  }
  return { ...doc, multiSelect: false }
}

/**
 * P4: the critique the editor ran, stored as the document it is. A malformed document is refused rather than stored.
 */
export function setCoverCritique(doc: CoverDoc, critique: CoverCritiqueDoc): CoverDoc {
  if (!isCoverCritique(critique)) throw new Error('that is not a critique document')
  return { ...doc, critique: { ...critique } }
}

/**
 * P3: the plugin block a piece hosts — an opaque slot the face paints around with the piece's own paint. None drops
 * the field, and a block the registry does not carry is refused. Like every other edit, the stored value is a copy
 * of the caller's, not the caller's own object.
 */
export function setBlockPlugin(doc: CoverDoc, id: string, block: CoverPluginBlock | null): CoverDoc {
  const entry = doc.blocks.find((item) => item.id === id)
  if (!entry) throw new Error(`no block ${id}`)
  if (block === null) {
    if (entry.props.plugin === undefined) return doc
    const { plugin: _plugin, ...props } = entry.props
    return { ...doc, blocks: doc.blocks.map((item) => (item.id === id ? { ...item, props } : item)) }
  }
  if (!isCoverPluginBlock(block)) throw new Error('that is not a block the plugin registry carries')
  return {
    ...doc,
    blocks: doc.blocks.map((item) => (item.id === id ? { ...item, props: { ...item.props, plugin: { ...block } } } : item)),
  }
}

/**
 * P2: the reference image laid over the face while composing, one per document. None drops the field rather than
 * storing an empty id, and an id the bundle does not ship is refused rather than painted as nothing.
 */
export function setCoverReference(doc: CoverDoc, id: string): CoverDoc {
  if (id !== '' && !COVER_IMAGE_IDS.includes(id)) throw new Error('that is not an asset the bundle ships')
  if (!id) {
    const { reference: _reference, ...rest } = doc
    return rest
  }
  return { ...doc, reference: id }
}

export function setCoverBgFill(doc: CoverDoc, fill: CoverBgFill | null): CoverDoc {
  if (fill === null) {
    const { bgFill: _bgFill, ...rest } = doc
    return rest
  }
  const next = normaliseBgFill(fill)
  if (!isCoverBgFill(next)) throw new Error('that is not a background fill the face can paint')
  return { ...doc, bgFill: next }
}

/**
 * Point a block at an app, or clear the link. A tap on a linked block opens that app; the block's own
 * paint data is untouched, and an id the apps do not answer opens nothing when tapped.
 */
export function linkBlock(doc: CoverDoc, id: string, app: string | null): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  return {
    ...doc,
    blocks: doc.blocks.map((block) => {
      if (block.id !== id) return block
      if (app) return { ...block, tap: app }
      const { tap: _tap, ...rest } = block
      return rest
    }),
  }
}

/**
 * Point a block at a live source, or clear the link. The fit rule is enforced here as well as in
 * the validator: a source whose `can` list does not hold this piece's type is refused, so a caller
 * cannot write a pairing the face would silently ignore. Clearing drops the Full at with it.
 */
export function bindBlock(doc: CoverDoc, id: string, source: CoverSourceId | null): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  return {
    ...doc,
    blocks: doc.blocks.map((block) => {
      if (block.id !== id) return block
      if (!source) {
        const { bind: _bind, fullAt: _fullAt, ...rest } = block
        return rest
      }
      if (!sourcesFor(block.type).some((entry) => entry.id === source)) return block
      return { ...block, bind: source }
    }),
  }
}

/** Set the reading that counts as 100 % for a bound piece; a whole number from 1 up, clamped. */
export function setFullAt(doc: CoverDoc, id: string, value: number): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  const fullAt = Math.min(COVER_FULL_AT_MAX, Math.max(1, Math.trunc(value) || 1))
  return {
    ...doc,
    blocks: doc.blocks.map((block) => (block.id === id ? { ...block, fullAt } : block)),
  }
}

/**
 * Put one effect on one gesture of a piece, or take it off. A step the face cannot run is refused — an
 * effect outside the six, an effect that names nothing when it needs a target — and an act left with no
 * gestures is dropped, so the stored form stays the smallest one that describes it.
 */
export function setBlockAct(doc: CoverDoc, id: string, gesture: CoverGesture, step: CoverActStep | null): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  if (!(COVER_GESTURES as readonly string[]).includes(gesture)) throw new Error(`no gesture ${String(gesture)}`)
  if (step !== null && !isCoverActStep(step)) throw new Error('that is not a step the face can run')
  return {
    ...doc,
    blocks: doc.blocks.map((block) => {
      if (block.id !== id) return block
      const act = { ...(block.act ?? {}) }
      if (step) act[gesture] = step
      else delete act[gesture]
      if (Object.keys(act).length) return { ...block, act }
      const { act: _act, ...rest } = block
      return rest
    }),
  }
}

/** Set a piece's motion; `still` drops the field, so a piece that does not move carries nothing. */
export function setBlockMotion(doc: CoverDoc, id: string, motion: CoverMotionId): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  if (!isCoverMotion(motion)) throw new Error(`no motion ${String(motion)}`)
  return {
    ...doc,
    blocks: doc.blocks.map((block) => {
      if (block.id !== id) return block
      if (motion !== 'still') return { ...block, motion }
      const { motion: _motion, ...rest } = block
      return rest
    }),
  }
}

/**
 * Set how a piece's motion runs: its own duration, its easing, the delay before it starts, or the piece it is aimed
 * at. A part given nothing is dropped, so the smallest spec that describes the move is the one stored; a tween the
 * face cannot run is refused rather than clamped into something nobody asked for.
 */
export function setBlockMotionSpec(doc: CoverDoc, id: string, patch: Partial<CoverMotionSpec>): CoverDoc {
  const block = doc.blocks.find((entry) => entry.id === id)
  if (!block) throw new Error(`no block ${id}`)
  const next: Record<string, unknown> = { ...(block.motionSpec ?? {}), ...patch }
  for (const key of ['dur', 'ease', 'delay', 'target'] as const) {
    if (next[key] === undefined || next[key] === '') delete next[key]
  }
  if (!isCoverMotionSpec(next)) throw new Error('that is not a tween the face can run')
  return {
    ...doc,
    blocks: doc.blocks.map((entry) => {
      if (entry.id !== id) return entry
      if (Object.keys(next).length) return { ...entry, motionSpec: next as CoverMotionSpec }
      const { motionSpec: _spec, ...rest } = entry
      return rest
    }),
  }
}

/** The next rule id: one past the highest numbered rule, so a rule is as addressable as a piece. */
export function nextRuleId(doc: CoverDoc): string {
  const highest = (doc.rules ?? []).reduce((max, rule) => Math.max(max, Number(rule.id.slice(1)) || 0), 0)
  return `r${highest + 1}`
}

/**
 * Add a rule. A rule the face cannot read is refused, a rule that names a piece the face does not hold
 * is refused rather than stored as a sentence that can never run, and a face holds at most
 * `COVER_RULE_MAX` of them.
 */
export function addRule(doc: CoverDoc, rule: CoverRule): CoverDoc {
  if (!isCoverRule(rule)) throw new Error('that is not a rule the face can read')
  if (!doc.blocks.some((block) => block.id === rule.target)) throw new Error(`no block ${rule.target}`)
  const rules = doc.rules ?? []
  if (rules.length >= COVER_RULE_MAX) throw new Error(`a face holds at most ${COVER_RULE_MAX} rules`)
  if (rules.some((entry) => entry.id === rule.id)) throw new Error(`a rule ${rule.id} already exists`)
  return { ...doc, rules: [...rules, rule] }
}

/** Remove one rule; an id the face does not hold is refused, like every other edit. */
export function removeRule(doc: CoverDoc, id: string): CoverDoc {
  const rules = doc.rules ?? []
  if (!rules.some((rule) => rule.id === id)) throw new Error(`no rule ${id}`)
  const next = rules.filter((rule) => rule.id !== id)
  return next.length ? { ...doc, rules: next } : { ...doc, rules: undefined }
}

/** Set the one speed every motion runs at, rounded to the slider's step and clamped to its range. */
export function setMotionSpeed(doc: CoverDoc, speed: number): CoverDoc {
  if (!Number.isFinite(speed)) throw new Error('speed is not a number')
  const step = COVER_MOTION_SPEED.step
  const rounded = Math.round(speed / step) * step
  const next = Math.min(COVER_MOTION_SPEED.max, Math.max(COVER_MOTION_SPEED.min, rounded))
  if (!isCoverMotionSpeed(next)) throw new Error('speed is outside the range the face runs at')
  return { ...doc, motionSpeed: next }
}

/**
 * Dress one dock slot: what it opens, and for a toggle whether it is pressed. An index the dock does not draw,
 * or a kind this build does not carry, is refused. `on` means nothing on an app or a shortcut, so it goes back
 * to false rather than being stored as a state the face would never paint.
 */
export function setDockSlot(doc: CoverDoc, index: number, patch: { kind?: CoverDockKind; on?: boolean }): CoverDoc {
  const slot = doc.dock[index]
  if (!slot) throw new Error(`no dock slot ${index}`)
  const kind = patch.kind ?? slot.kind
  if (!(COVER_DOCK_KINDS as readonly string[]).includes(kind)) throw new Error(`no dock kind ${String(kind)}`)
  return {
    ...doc,
    dock: doc.dock.map((entry, at) =>
      at === index ? { ...entry, kind, on: kind === 'toggle' ? Boolean(patch.on ?? entry.on) : false } : entry,
    ),
  }
}

/** Remove one block, or throw when the id is unknown. The dock row is not a block and stays as it is. */
export function removeBlock(doc: CoverDoc, id: string): CoverDoc {
  if (!doc.blocks.some((block) => block.id === id)) throw new Error(`no block ${id}`)
  return { ...doc, blocks: doc.blocks.filter((block) => block.id !== id) }
}
