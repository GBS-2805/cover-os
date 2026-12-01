/**
 * Cover surface storage — the only code that knows where a cover document lives.
 *
 * The prototype writes `coveros.editor.v7` in its `save()` as exactly
 *
 * ```
 * { v: 7, theme, layouts: { cover: { bg, pieces, dock }, main: { bg, pieces } },
 *   recent, grid, px, tune }
 * ```
 *
 * where a piece is the fifteen fields its `mk()` returns (`id`, `type`, `parent`,
 * `order`, `col`, `row`, `w`, `h`, `props`, `style`, `bind`, `rules`, `act`,
 * `motion`, `hidden`). Its fixtures live in `src/os/cover/fixtures/v7.ts`.
 *
 * The prototype also migrates its own older keys (`coveros.editor.v1`, and the
 * `v3`–`v6` past set) when it opens, so those remain the prototype's business:
 * this module reads **v7 and nothing older**.
 *
 * After the port, the repo owns the document. `lumen.cover.v1` is the key every
 * read and write goes through, and it rides the existing document store, which
 * already gives a versioned envelope, atomic promotion, a last-good copy and
 * newer-build passthrough. The migration runs once, writes only the repo key, and
 * leaves the legacy value byte-identical so the prototype still opens with the
 * user's work.
 */
import type { BackgroundMode, TextArt } from '../contracts/documents'
import type { StorageDriver } from '../contracts/persist'
import type { JsonObject, JsonValue } from '../contracts/plugins'
import { readDocument, writeDocument } from '../persist/documentStore'
import { BACKGROUND_MODES } from '../schema/background'
import { TARGET_FLOOR_LIMITS } from '../a11yTargets'
import { FRAME_BUDGET_LIMITS } from '../perf/frameBudget'
import { EFFECT_LIMITS } from '../perf/effects'
import { TEXT_ART, isTextArt } from '../typeArt'
import { DOCK_SLOTS, GRID } from './geometry'
import { COVER_IMAGE_IDS } from './assets'
import { CONTRAST_RANGE, isCoverContrast } from './library'
import { isCoverCritique, type CoverCritiqueDoc } from './critique'
import { isCoverPluginBlock } from './pluginBlock'
import { isCoverSourceId, sourcesFor, type CoverSourceId } from './live'
import { isCoverThemeId, type CoverThemeId } from './themes'

/** The repo's key for the cover face. Nothing else may be written by the shell. */
export const COVER_KEY = 'lumen.cover.v1'

/** The prototype's current key. Read once, never written. */
export const LEGACY_KEY = 'coveros.editor.v7'

/** Set once a migration has run, so v7 is never read a second time. */
export const LEGACY_GUARD_KEY = 'lumen.cover.migratedFrom'

/** The kind of thing a dock slot opens, as the prototype's dock panel offers it. */
export const COVER_DOCK_KINDS = ['app', 'shortcut', 'toggle'] as const
export type CoverDockKind = (typeof COVER_DOCK_KINDS)[number]

/** One slot of the bottom-left dock row. `on` only means something for a toggle. */
export interface CoverDockSlot {
  name: string
  kind: CoverDockKind
  on: boolean
}

/** One block on the face, in grid coordinates. */
export interface CoverBlock {
  id: string
  /** The prototype's block type (`rect`, `clock`, …); kept verbatim. */
  type: string
  col: number
  row: number
  w: number
  h: number
}

/** The cover document's current version. A document without `v` is v1. */
export const COVER_DOC_VERSION = 2 as const

/**
 * The prototype's `style.paint`, extended by the fills pass. `value` is a `#rrggbb` colour or one of the
 * theme tokens the face resolves (`paper`, `accent`), and `none` paints nothing. `to` is the second colour a
 * gradient or a mesh needs, `angle` turns a gradient, and `grain` is how much noise a noise fill carries.
 *
 * `depth` is the surface's own depth: a raised piece sits above the face and a pressed one sinks into it, lit
 * from `light` degrees by `amount` px and softened by `softness` px. A piece with no depth is flat, which is
 * what every piece written before this pass was.
 *
 * `thermal` is the heat ramp: five stops from a cold near-black through the piece's own colour to a warm glow,
 * turned by `angle`. It carries no second colour and no grain — the ramp is the fill.
 */
export type CoverPaintKind = 'solid' | 'gradient' | 'mesh' | 'noise' | 'thermal'

/** The three depths a piece's surface can have. */
export type CoverDepth = 'flat' | 'raised' | 'pressed'

export interface CoverPaint {
  kind: CoverPaintKind
  value: string
  /** The second colour of a gradient or a mesh; absent takes the face's paper. */
  to?: string
  /** A gradient's direction in degrees, 0–359; absent is 135. */
  angle?: number
  /** A noise fill's strength, 0–100; absent is 40. */
  grain?: number
  /** The piece's depth; absent is flat. */
  depth?: CoverDepth
  /** The depth's offset in px, 0–24; absent is 6. */
  amount?: number
  /** The depth's blur in px, 0–40; absent is 12. */
  softness?: number
  /** Where the depth's light comes from, 0–359 degrees; absent is 135. */
  light?: number
}

/** The fills a piece can wear. */
export const COVER_PAINT_KINDS: readonly CoverPaintKind[] = ['solid', 'gradient', 'mesh', 'noise', 'thermal']

/** The depths a piece's surface can have, in the order the editor offers them. */
export const COVER_DEPTHS: readonly CoverDepth[] = ['flat', 'raised', 'pressed']

/**
 * The fills a face's own background can wear, beyond its flat colour: the same gradient, mesh, noise and
 * thermal ramp a piece paints with. Solid is the absence of a `bgFill`, so switching a face to Noise and back
 * keeps the colour under it.
 */
export const COVER_BG_FILL_KINDS = ['gradient', 'mesh', 'noise', 'thermal'] as const
export type CoverBgFillKind = (typeof COVER_BG_FILL_KINDS)[number]

/** A face's background fill. The base colour stays the document's `bg`. */
export interface CoverBgFill {
  kind: CoverBgFillKind
  /** The second colour of a gradient or a mesh; absent takes the theme's paper. */
  to?: string
  /** A gradient's direction in degrees, 0–359; absent is 135. */
  angle?: number
  /** A noise fill's strength, 0–100; absent is 40. */
  grain?: number
  /**
   * How the fill moves, in the same vocabulary the main screen's background uses. Absent is still. A noise
   * fill keeps its grain drift either way; naming a mode gives a gradient, mesh or thermal fill the same move.
   */
  motion?: BackgroundMode
  /** Speed on main's 0–100 scale; absent is 40, which is also the value a write of 40 drops. */
  speed?: number
}

/** The largest depth offset and blur the face paints, in px. */
export const COVER_PAINT_LIMITS = { amount: 24, softness: 40 } as const

/** The paint values the face can resolve; anything else is not carried into a document. */
export const COVER_PAINT_TOKENS = ['paper', 'accent', 'none'] as const

/**
 * One block with the paint data the prototype's `piece.props` and `piece.style` carry.
 *
 * `props` is paint data only: it never names a plugin and is never read by
 * `pluginHost`, so a document cannot use it to reach the host. `paint` is additive and
 * optional, so a v2 document written before it existed still reads.
 */
export interface CoverBlockDoc extends CoverBlock {
  props: JsonObject
  paint?: CoverPaint
  /** The piece's own corner radius in px; absent takes the face's block radius. */
  radius?: number
  /** The piece's alpha, 0–1; absent takes the painter's default. */
  opacity?: number
  /** The app a tap on the block opens, by registry id; absent opens nothing. */
  tap?: string
  /**
   * The live source the piece follows. The pair must fit — the source's `can` list has to hold
   * this block's type — so a text piece can never follow a percentage; the validator refuses it.
   */
  bind?: CoverSourceId
  /** The reading that counts as 100 % for a percent source; absent takes the source's own default. */
  fullAt?: number
  /** What a tap, hold or swipe on the piece does; absent leaves the gesture with nothing on it. */
  act?: CoverAct
  /** The piece's own motion; absent is still. */
  motion?: CoverMotionId
  /** How that motion runs and which piece it is aimed at; absent runs the motion's own step on this piece. */
  motionSpec?: CoverMotionSpec
  /** True when a Show / hide gesture has put the piece away; absent paints it. */
  hidden?: boolean
}

/**
 * What a gesture on a piece does, in the prototype's `act` shape: one step per gesture, each step an
 * effect and the thing it acts on. `openApp` names an app, `showhide`, `plusOne` and `reset` name a
 * piece, and the two device effects name nothing.
 */
export const COVER_ACT_EFFECTS = ['openApp', 'showhide', 'haptic', 'flashlight', 'plusOne', 'reset'] as const
export type CoverActEffect = (typeof COVER_ACT_EFFECTS)[number]

/** The gestures a piece listens to. */
export const COVER_GESTURES = ['tap', 'hold', 'swipe'] as const
export type CoverGesture = (typeof COVER_GESTURES)[number]

export interface CoverActStep {
  eff: CoverActEffect
  /** The app id or piece id the effect acts on; absent means the piece itself, or nothing. */
  to?: string
}

export type CoverAct = Partial<Record<CoverGesture, CoverActStep>>

/** What an effect names: an app, a piece, or nothing at all. */
export const COVER_ACT_TARGET: Readonly<Record<CoverActEffect, 'app' | 'piece' | 'none'>> = {
  openApp: 'app',
  showhide: 'piece',
  plusOne: 'piece',
  reset: 'piece',
  haptic: 'none',
  flashlight: 'none',
}

/** The effects' names, as the Do controls show them. */
export const COVER_ACT_NAMES: Readonly<Record<CoverActEffect, string>> = {
  openApp: 'Open app',
  showhide: 'Show / hide',
  haptic: 'Haptic',
  flashlight: 'Flashlight',
  plusOne: '+1',
  reset: 'Reset',
}

/** The motion a piece can have, in the order the editor offers them. */
export const COVER_MOTIONS = ['still', 'fade', 'breathe', 'tick', 'follow', 'morph'] as const
export type CoverMotionId = (typeof COVER_MOTIONS)[number]

/** The one speed every piece's motion runs at, and the range the editor offers. */
export const COVER_MOTION_SPEED = { min: 0.5, max: 2, step: 0.25, default: 1 } as const

/** The sources a rule can watch. The phone's sensors join this list with the native pass. */
export const COVER_RULE_SOURCES = ['battery', 'steps', 'goal'] as const
export type CoverRuleSource = (typeof COVER_RULE_SOURCES)[number]

/** The comparisons a rule can make. */
export const COVER_RULE_OPS = ['<', '<=', '=', '>=', '>'] as const
export type CoverRuleOp = (typeof COVER_RULE_OPS)[number]

/**
 * One rule, as the sheet writes it: a sentence that watches a source or a time window and then shows
 * or hides one piece. `kind` is which of the two sentences it is.
 */
export type CoverRuleBody =
  | {
      kind: 'if'
      source: CoverRuleSource
      op: CoverRuleOp
      value: number
      effect: 'show' | 'hide'
      target: string
    }
  | {
      kind: 'from'
      /** `HH:MM`, inclusive. */
      from: string
      /** `HH:MM`, exclusive; a `to` before `from` wraps over midnight. */
      to: string
      effect: 'show' | 'hide'
      target: string
    }

export type CoverRule = CoverRuleBody & { id: string }

/** The most rules one face holds; a face is not a program. */
export const COVER_RULE_MAX = 12

/**
 * The cover document: the three things the prototype's `starterCoverFace()` treats as the
 * face — the background colour, the blocks and the dock row.
 *
 * v2 adds `props` to every block. A v1 document is upgraded in memory on read and is
 * written as v2 by the next edit; a read never rewrites it.
 */
export interface CoverDoc {
  v: typeof COVER_DOC_VERSION
  /** `#rrggbb`, as the prototype's colour chips write it. */
  bg: string
  /**
   * The theme the face wears, which decides what its `paper` and `accent` resolve to and the surface a filled
   * piece takes. Absent is Ink, which is what every document written before the picker had.
   */
  theme?: CoverThemeId
  /** The face's own fill, painted over `bg` behind every piece and the dock; absent is the flat colour. */
  bgFill?: CoverBgFill
  blocks: CoverBlockDoc[]
  /** At most `DOCK_SLOTS` (eight); the dock draws in array order, row by row. */
  dock: CoverDockSlot[]
  /** The face's own rules, in order; a later rule's show or hide wins over an earlier one's. */
  rules?: CoverRule[]
  /** How fast every piece's motion runs, 0.5–2; absent is 1. */
  motionSpeed?: number
  /**
   * P8: the art the face's own words wear. Absent is `fill`, the ink they always had; `outline` draws that
   * ink as an edge and `gradient` fades it out along the line.
   */
  textArt?: TextArt
  /**
   * P9: the tap-target floor the face audits its own controls against, in px, 32–64. Absent is 44, the same
   * floor main's theme document starts from.
   */
  targets?: number
  /**
   * P9: the frame budget the face measures its own drawing against, in ms, 4–32. Absent is 16, the same budget
   * main's theme document starts from.
   */
  frameBudget?: number
  /**
   * P9: how many effects the face may run at once, 0–12. Absent is 2, the same cap main's theme document starts
   * from.
   */
  effects?: number
  /**
   * P2: whether the editor may pick several pieces at once, i.e. whether Shift adds a piece to the selection.
   * One setting per document, not one per piece; absent is on, which is how the studio behaved before the row.
   */
  multiSelect?: boolean
  /**
   * P2: the reference image laid over the face while composing, as an id the bundle ships. Absent is none; it is a
   * guide only, never painted by the face and never part of a pack.
   */
  reference?: string
  /** P4: the last critique the editor ran, findings and all; absent means none has run on this face. */
  critique?: CoverCritiqueDoc
}

/** A document as v1 wrote it: no `v` and no `props`. Read, never written. */
export interface CoverDocV1 {
  bg: string
  blocks: CoverBlock[]
  dock: CoverDockSlot[]
}

/** The prototype's own background default: `#121212`, the colour it migrates a v1 to. */
export const COVER_BG = '#121212'

/**
 * Ink's dock, which is what the prototype gives a face saved before the dock existed
 * (`adopt()` calls `defaultDock()`), so a missing row is not a reason to fail a migration.
 */
export const DEFAULT_DOCK: readonly CoverDockSlot[] = [
  { name: 'Me', kind: 'app', on: false },
  { name: 'Map', kind: 'app', on: false },
  { name: 'Fit', kind: 'app', on: false },
  { name: 'Tune', kind: 'toggle', on: false },
]

const HEX_COLOUR = /^#[0-9a-f]{6}$/i

/** The largest corner the face paints: the prototype's pill radius, which nothing exceeds. */
export const COVER_RADIUS_MAX = 999

/** The largest Full at the face accepts: a whole number, so a bar cannot divide by a fraction. */
export const COVER_FULL_AT_MAX = 1_000_000

/**
 * The shape of an app id a block may link to: registry ids and Android package ids (`pkg:com.app`).
 * The face resolves it against the apps the shell supplies; an id no app answers simply opens nothing.
 */
const COVER_TAP = /^[A-Za-z0-9:._-]{1,96}$/

/** True for an app id a block can carry. */
export function isCoverTap(value: unknown): value is string {
  return typeof value === 'string' && COVER_TAP.test(value)
}

/** A rule id: the letter r and a number, so a rule is as addressable as a piece. */
const COVER_RULE_ID = /^r\d{1,3}$/

/** `HH:MM`, 24 hour, as a time window is written. */
const COVER_CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/

/** True for a rule id this build writes. */
export function isCoverRuleId(value: unknown): value is string {
  return typeof value === 'string' && COVER_RULE_ID.test(value)
}

/** True for a `HH:MM` time the window can use. */
export function isCoverClock(value: unknown): value is string {
  return typeof value === 'string' && COVER_CLOCK.test(value)
}

/** True for a motion this build paints. */
export function isCoverMotion(value: unknown): value is CoverMotionId {
  return typeof value === 'string' && (COVER_MOTIONS as readonly string[]).includes(value)
}

/**
 * How one piece's motion runs: its own duration and easing, the delay before it starts, and the piece it is aimed
 * at. Every part is optional, so a piece that names none paints exactly the motion it had before the spec existed.
 */
export interface CoverMotionSpec {
  /** The motion's own duration in ms; absent takes the motion's step from `COVER_MOTION_DUR`. */
  dur?: number
  /** The CSS timing function; absent is the motion's own ease-in-out. */
  ease?: CoverMotionEase
  /** The delay before the motion starts, in ms; absent starts it at once. */
  delay?: number
  /** The piece the motion moves, by id; absent moves the piece that carries it. */
  target?: string
}

/** The easing names a motion can run on, spelled the way CSS spells them. */
export const COVER_MOTION_EASES = ['ease-in-out', 'ease', 'ease-in', 'ease-out', 'linear'] as const
export type CoverMotionEase = (typeof COVER_MOTION_EASES)[number]

/** The range a motion's own duration and delay run in, and the step the sheet offers. */
export const COVER_MOTION_TWEEN = { durMin: 200, durMax: 20_000, delayMax: 10_000, step: 50 } as const

/**
 * The duration each motion runs at when its piece names none, in ms. The face's stylesheet is built from this table
 * and the registry's `motion.transition` row reads it, so the control and the animation cannot disagree.
 */
export const COVER_MOTION_DUR: Readonly<Record<CoverMotionId, number>> = {
  still: 0,
  fade: 7000,
  breathe: 4000,
  tick: 2000,
  follow: 0,
  morph: 6000,
}

/** True for a tween the face can run: a duration and delay in range, an easing it knows, a piece id or nothing. */
export function isCoverMotionSpec(value: unknown): value is CoverMotionSpec {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const spec = value as Record<string, unknown>
  if (spec.dur !== undefined) {
    if (!isInt(spec.dur) || spec.dur < COVER_MOTION_TWEEN.durMin || spec.dur > COVER_MOTION_TWEEN.durMax) return false
  }
  if (spec.delay !== undefined) {
    if (!isInt(spec.delay) || spec.delay < 0 || spec.delay > COVER_MOTION_TWEEN.delayMax) return false
  }
  if (spec.ease !== undefined && !(COVER_MOTION_EASES as readonly string[]).includes(spec.ease as string)) return false
  if (spec.target !== undefined && (typeof spec.target !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(spec.target))) return false
  return true
}

/** True for the speed every motion runs at: a number the sheet's one slider can reach. */
export function isCoverMotionSpeed(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= COVER_MOTION_SPEED.min &&
    value <= COVER_MOTION_SPEED.max
  )
}

/** True for one gesture's step: an effect this build carries and, when the effect names a target, one. */
export function isCoverActStep(value: unknown): value is CoverActStep {
  if (typeof value !== 'object' || value === null) return false
  const step = value as Record<string, unknown>
  if (typeof step.eff !== 'string' || !(COVER_ACT_EFFECTS as readonly string[]).includes(step.eff)) return false
  if (step.to !== undefined && typeof step.to !== 'string') return false
  const target = COVER_ACT_TARGET[step.eff as CoverActEffect]
  if (target === 'none') return step.to === undefined
  /* An app always has to be named. A show / hide, a +1 or a reset may leave `to` out, which means the
     piece the gesture was made on — the prototype's own `self` target, without the keyword. */
  if (step.to === undefined) return target === 'piece'
  return typeof step.to === 'string' && step.to.length > 0
}

/** True for an act: zero or more gestures, each a step, and nothing else. */
export function isCoverAct(value: unknown): value is CoverAct {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const act = value as Record<string, unknown>
  const keys = Object.keys(act)
  if (keys.some((key) => !(COVER_GESTURES as readonly string[]).includes(key))) return false
  return keys.every((key) => isCoverActStep(act[key]))
}

/** True for one rule, whichever of the two sentences it is. */
export function isCoverRule(value: unknown): value is CoverRule {
  if (typeof value !== 'object' || value === null) return false
  const rule = value as Record<string, unknown>
  if (!isCoverRuleId(rule.id)) return false
  if (rule.effect !== 'show' && rule.effect !== 'hide') return false
  if (typeof rule.target !== 'string' || !rule.target) return false
  if (rule.kind === 'if') {
    if (typeof rule.source !== 'string' || !(COVER_RULE_SOURCES as readonly string[]).includes(rule.source)) return false
    if (typeof rule.op !== 'string' || !(COVER_RULE_OPS as readonly string[]).includes(rule.op)) return false
    return typeof rule.value === 'number' && Number.isFinite(rule.value) && rule.value >= 0 && rule.value <= 100000
  }
  if (rule.kind === 'from') return isCoverClock(rule.from) && isCoverClock(rule.to)
  return false
}

/** True for a colour the face can paint: a six-digit hex, the only form the parser writes. */
export function isCoverColour(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOUR.test(value)
}

/** The keys a paint may carry; anything else is refused rather than carried. */
const PAINT_KEYS = ['kind', 'value', 'to', 'angle', 'grain', 'depth', 'amount', 'softness', 'light'] as const

/** True for a colour the face can resolve: one of the paint tokens or a six-digit hex. */
function resolvablePaint(value: unknown): boolean {
  return typeof value === 'string' && (isCoverColour(value) || (COVER_PAINT_TOKENS as readonly string[]).includes(value))
}

/** True for a whole number in `0..max`, the only form the painter accepts for a fill's numbers. */
function paintNumber(value: unknown, max: number): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
}

/**
 * True for a fill the face can paint: a known kind, a resolvable base colour, and each optional field
 * inside the range the painter handles. A key the painter does not read is refused, so a document cannot
 * smuggle data through its paint.
 */
export function isCoverPaint(value: unknown): value is CoverPaint {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const paint = value as Record<string, unknown>
  if (typeof paint.kind !== 'string' || !(COVER_PAINT_KINDS as readonly string[]).includes(paint.kind)) return false
  if (!resolvablePaint(paint.value)) return false
  if (paint.to !== undefined && !resolvablePaint(paint.to)) return false
  if (paint.angle !== undefined && !paintNumber(paint.angle, 359)) return false
  if (paint.grain !== undefined && !paintNumber(paint.grain, 100)) return false
  if (paint.depth !== undefined && !(COVER_DEPTHS as readonly string[]).includes(paint.depth as string)) return false
  if (paint.amount !== undefined && !paintNumber(paint.amount, COVER_PAINT_LIMITS.amount)) return false
  if (paint.softness !== undefined && !paintNumber(paint.softness, COVER_PAINT_LIMITS.softness)) return false
  if (paint.light !== undefined && !paintNumber(paint.light, 359)) return false
  return Object.keys(paint).every((key) => (PAINT_KEYS as readonly string[]).includes(key))
}

/** The keys a background fill may carry; anything else is refused rather than carried. */
const BG_FILL_KEYS = ['kind', 'to', 'angle', 'grain', 'motion', 'speed'] as const

/**
 * True for a background fill the face can paint: a kind this build carries and each optional field inside the
 * range the painter handles, with no key the painter does not read.
 */
export function isCoverBgFill(value: unknown): value is CoverBgFill {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const fill = value as Record<string, unknown>
  if (typeof fill.kind !== 'string' || !(COVER_BG_FILL_KINDS as readonly string[]).includes(fill.kind)) return false
  if (fill.to !== undefined && !resolvablePaint(fill.to)) return false
  if (fill.angle !== undefined && !paintNumber(fill.angle, 359)) return false
  if (fill.grain !== undefined && !paintNumber(fill.grain, 100)) return false
  if (fill.motion !== undefined && !BACKGROUND_MODES.includes(fill.motion as BackgroundMode)) return false
  if (fill.speed !== undefined && !paintNumber(fill.speed, 100)) return false
  return Object.keys(fill).every((key) => (BG_FILL_KEYS as readonly string[]).includes(key))
}

/** A copy of the default dock, so a caller cannot mutate the shared constant. */
export function defaultCoverDock(): CoverDockSlot[] {
  return DEFAULT_DOCK.map((slot) => ({ ...slot }))
}

export type MigrationStatus = 'present' | 'migrated' | 'guard' | 'absent' | 'unreadable' | 'invalid' | 'write-failed'

export interface MigrationResult {
  status: MigrationStatus
  /** Why the migration stopped, for the dev console. Never shown as an error toast. */
  detail?: string
  /** The document in force after the attempt. */
  doc: CoverDoc | null
}

const isInt = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value)

/** True for a corner the face can paint: a whole number of px from 0 to the pill radius. */
function isCoverRadius(value: unknown): value is number {
  return isInt(value) && value >= 0 && value <= COVER_RADIUS_MAX
}

/**
 * P9: a target floor the face can audit against — a whole number of px inside the range the editors offer, so
 * a stored floor is one a control could have written.
 */
function isCoverTargets(value: unknown): value is number {
  return isInt(value) && value >= TARGET_FLOOR_LIMITS.min && value <= TARGET_FLOOR_LIMITS.max
}

/** P9: a frame budget the face can measure itself against — a whole number of ms inside the offered range. */
function isCoverFrameBudget(value: unknown): value is number {
  return isInt(value) && value >= FRAME_BUDGET_LIMITS.min && value <= FRAME_BUDGET_LIMITS.max
}

/** P9: an effects cap the face can hold itself to — a whole number of animations inside the offered range. */
function isCoverEffectBudget(value: unknown): value is number {
  return isInt(value) && value >= EFFECT_LIMITS.min && value <= EFFECT_LIMITS.max
}

/** True for an alpha the face can paint. */
function isCoverOpacity(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
}

/** Paint data limits: what the face can paint, and nothing that could hide a payload. */
const PROPS_MAX_BYTES = 1024
const PROPS_MAX_KEYS = 24
const PROPS_MAX_DEPTH = 3

/** The only value shapes `props` may hold. */
const isJsonScalar = (value: unknown): boolean =>
  value === null ||
  typeof value === 'string' ||
  typeof value === 'boolean' ||
  (typeof value === 'number' && Number.isFinite(value))

/** The first reason `value` is not paint data, or null. `depth` is this value's own level. */
function jsonProblem(value: unknown, depth: number): string | null {
  if (isJsonScalar(value)) return null
  if (depth > PROPS_MAX_DEPTH) return 'nests deeper than three levels'
  if (Array.isArray(value)) {
    for (const entry of value) {
      const problem = jsonProblem(entry, depth + 1)
      if (problem) return problem
    }
    return null
  }
  if (typeof value !== 'object' || value === null) return `holds a ${typeof value}`
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return 'holds something that is not a plain object'
  const keys = Object.keys(value)
  if (keys.length > PROPS_MAX_KEYS) return `holds ${keys.length} keys, more than ${PROPS_MAX_KEYS}`
  for (const key of keys) {
    const problem = jsonProblem((value as Record<string, unknown>)[key], depth + 1)
    if (problem) return problem
  }
  return null
}

/** The first reason `props` is not a paint-data object, or null. */
function propsProblem(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) {
    return 'is not a plain object'
  }
  const walked = jsonProblem(value, 1)
  if (walked) return walked
  let bytes: number
  try {
    bytes = new TextEncoder().encode(JSON.stringify(value)).length
  } catch {
    return 'cannot be serialised'
  }
  return bytes > PROPS_MAX_BYTES ? `is ${bytes} bytes, more than the ${PROPS_MAX_BYTES} paint data allows` : null
}

/**
 * Validate a cover document strictly enough that a migration cannot smuggle a
 * block off the face or paint it with something the face cannot render: whole
 * grid coordinates, at least one cell, inside 6 × 6, a hex background, and a dock
 * row the face has room to draw.
 */
export function validateCover(value: unknown): { ok: boolean; errors: string[] } {
  const errors: string[] = []
  if (typeof value !== 'object' || value === null) return { ok: false, errors: ['not an object'] }
  const doc = value as {
    v?: unknown
    bg?: unknown
    theme?: unknown
    bgFill?: unknown
    blocks?: unknown
    dock?: unknown
    rules?: unknown
    motionSpeed?: unknown
    textArt?: unknown
    targets?: unknown
    frameBudget?: unknown
    effects?: unknown
    multiSelect?: unknown
    reference?: unknown
    critique?: unknown
  }
  const version = doc.v === undefined ? 1 : doc.v
  if (version !== 1 && version !== COVER_DOC_VERSION) {
    errors.push(`v is ${String(doc.v)}, expected 1 or ${COVER_DOC_VERSION}`)
  }
  if (!isCoverColour(doc.bg)) errors.push('bg is not a #rrggbb colour')
  if (doc.theme !== undefined && !isCoverThemeId(doc.theme)) {
    errors.push(`theme is not one of ${['ink', 'clay'].join(', ')}`)
  }
  if (doc.bgFill !== undefined && !isCoverBgFill(doc.bgFill)) {
    errors.push('bgFill is not a background fill the face can paint')
  }
  if (doc.textArt !== undefined && !isTextArt(doc.textArt)) {
    errors.push(`textArt is not one of ${TEXT_ART.join(', ')}`)
  }
  if (doc.frameBudget !== undefined && !isCoverFrameBudget(doc.frameBudget)) {
    errors.push(`frameBudget is not a whole number of ms from ${FRAME_BUDGET_LIMITS.min} to ${FRAME_BUDGET_LIMITS.max}`)
  }
  if (doc.effects !== undefined && !isCoverEffectBudget(doc.effects)) {
    errors.push(`effects is not a whole number of animations from ${EFFECT_LIMITS.min} to ${EFFECT_LIMITS.max}`)
  }
  if (doc.targets !== undefined && !isCoverTargets(doc.targets)) {
    errors.push(`targets is not a whole number of px from ${TARGET_FLOOR_LIMITS.min} to ${TARGET_FLOOR_LIMITS.max}`)
  }
  if (doc.multiSelect !== undefined && typeof doc.multiSelect !== 'boolean') {
    errors.push('multiSelect is not on or off')
  }
  if (doc.reference !== undefined && (typeof doc.reference !== 'string' || !COVER_IMAGE_IDS.includes(doc.reference))) {
    errors.push('reference is not an asset the bundle ships')
  }
  if (doc.critique !== undefined && !isCoverCritique(doc.critique)) {
    errors.push('critique is not a critique document')
  }

  const blocks = doc.blocks
  if (!Array.isArray(blocks)) {
    errors.push('blocks is not an array')
  } else {
    const seen = new Set<string>()
    blocks.forEach((entry, index) => {
      const at = `blocks[${index}]`
      if (typeof entry !== 'object' || entry === null) {
        errors.push(`${at} is not an object`)
        return
      }
      const block = entry as Record<string, unknown>
      if (typeof block.id !== 'string' || !block.id) errors.push(`${at}.id is not a non-empty string`)
      else if (seen.has(block.id)) errors.push(`${at}.id repeats ${block.id}`)
      else seen.add(block.id)
      if (typeof block.type !== 'string' || !block.type) errors.push(`${at}.type is not a non-empty string`)
      for (const key of ['col', 'row', 'w', 'h'] as const) {
        if (!isInt(block[key])) errors.push(`${at}.${key} is not an integer`)
      }
      if (isInt(block.col) && isInt(block.w)) {
        if (block.w < 1) errors.push(`${at}.w is below one cell`)
        if (block.col < 0 || block.col + block.w > GRID.cols) errors.push(`${at} runs past the grid's columns`)
      }
      if (isInt(block.row) && isInt(block.h)) {
        if (block.h < 1) errors.push(`${at}.h is below one cell`)
        if (block.row < 0 || block.row + block.h > GRID.rows) errors.push(`${at} runs past the grid's rows`)
      }
      if (block.props === undefined) {
        if (version === COVER_DOC_VERSION) errors.push(`${at}.props is missing`)
      } else {
        const problem = propsProblem(block.props)
        if (problem) errors.push(`${at}.props ${problem}`)
        if (typeof block.props === 'object' && block.props !== null && !Array.isArray(block.props)) {
          const props = block.props as Record<string, unknown>
          if (props.contrast !== undefined && !isCoverContrast(props.contrast)) {
            errors.push(`${at}.props.contrast is not a contrast ratio from ${CONTRAST_RANGE.min} to ${CONTRAST_RANGE.max}`)
          }
          if (props.plugin !== undefined && !isCoverPluginBlock(props.plugin)) {
            errors.push(`${at}.props.plugin is not a block the plugin registry carries`)
          }
        }
      }
      if (block.paint !== undefined && !isCoverPaint(block.paint)) {
        errors.push(`${at}.paint is not a fill the face can resolve`)
      }
      if (block.radius !== undefined && !isCoverRadius(block.radius)) {
        errors.push(`${at}.radius is not a whole number of px from 0 to ${COVER_RADIUS_MAX}`)
      }
      if (block.opacity !== undefined && !isCoverOpacity(block.opacity)) {
        errors.push(`${at}.opacity is not a number from 0 to 1`)
      }
      if (block.tap !== undefined && !isCoverTap(block.tap)) {
        errors.push(`${at}.tap is not an app id`)
      }
      if (block.bind !== undefined) {
        if (!isCoverSourceId(block.bind)) errors.push(`${at}.bind is not a source this build carries`)
        else if (!sourcesFor(String(block.type)).some((source) => source.id === block.bind)) {
          errors.push(`${at}.bind does not fit a ${String(block.type)} piece`)
        }
      }
      if (block.fullAt !== undefined && (!isInt(block.fullAt) || block.fullAt < 1 || block.fullAt > COVER_FULL_AT_MAX)) {
        errors.push(`${at}.fullAt is not a whole number from 1 to ${COVER_FULL_AT_MAX}`)
      }
      if (block.act !== undefined && !isCoverAct(block.act)) {
        errors.push(`${at}.act is not a gesture this build can run`)
      }
      if (block.motion !== undefined && !isCoverMotion(block.motion)) {
        errors.push(`${at}.motion is not a motion the face paints`)
      }
      if (block.motionSpec !== undefined && !isCoverMotionSpec(block.motionSpec)) {
        errors.push(`${at}.motionSpec is not a tween the face can run`)
      }
      if (block.hidden !== undefined && typeof block.hidden !== 'boolean') {
        errors.push(`${at}.hidden is not a boolean`)
      }
    })
  }

  if (doc.rules !== undefined) {
    if (!Array.isArray(doc.rules)) {
      errors.push('rules is not an array')
    } else {
      if (doc.rules.length > COVER_RULE_MAX) errors.push(`rules holds ${doc.rules.length}, more than the ${COVER_RULE_MAX} a face carries`)
      const seenRules = new Set<string>()
      doc.rules.forEach((entry, index) => {
        const at = `rules[${index}]`
        if (!isCoverRule(entry)) {
          errors.push(`${at} is not a rule the face can read`)
          return
        }
        if (seenRules.has(entry.id)) errors.push(`${at}.id repeats ${entry.id}`)
        else seenRules.add(entry.id)
      })
    }
  }
  if (doc.motionSpeed !== undefined && !isCoverMotionSpeed(doc.motionSpeed)) {
    errors.push(`motionSpeed is not a number from ${COVER_MOTION_SPEED.min} to ${COVER_MOTION_SPEED.max}`)
  }

  const dock = doc.dock
  if (!Array.isArray(dock)) {
    errors.push('dock is not an array')
  } else {
    if (dock.length > DOCK_SLOTS) errors.push(`dock holds ${dock.length} slots, more than the ${DOCK_SLOTS} the dock draws`)
    dock.forEach((entry, index) => {
      const at = `dock[${index}]`
      if (typeof entry !== 'object' || entry === null) {
        errors.push(`${at} is not an object`)
        return
      }
      const slot = entry as Record<string, unknown>
      if (typeof slot.name !== 'string') errors.push(`${at}.name is not a string`)
      if (!COVER_DOCK_KINDS.some((kind) => kind === slot.kind)) {
        errors.push(`${at}.kind is not one of ${COVER_DOCK_KINDS.join(', ')}`)
      }
      if (typeof slot.on !== 'boolean') errors.push(`${at}.on is not a boolean`)
    })
  }
  return { ok: errors.length === 0, errors }
}

const storeOptions = (driver: StorageDriver) => ({
  kind: 'cover' as const,
  surface: 'cover' as const,
  driver,
  validate: validateCover,
})

/**
 * The cover document in force, or null with the reason.
 *
 * A v1 document is upgraded in memory — `v: 2` and `props: {}` — and the stored bytes are
 * left alone, so the next edit is what writes v2.
 */
export function readCover(driver: StorageDriver): { doc: CoverDoc | null; source: string; upgraded: boolean } {
  const result = readDocument<CoverDoc | CoverDocV1>(storeOptions(driver))
  const stored = result.doc
  if (!stored || !Array.isArray(stored.blocks) || !Array.isArray(stored.dock)) {
    return { doc: null, source: result.source, upgraded: false }
  }
  // A document from a newer build is passed through untouched, as the store promises:
  // reshaping it into v2 would quietly drop fields this build does not know.
  if (result.source === 'newer') return { doc: stored as CoverDoc, source: result.source, upgraded: false }
  const upgraded = (stored as { v?: unknown }).v !== COVER_DOC_VERSION
  /*
   * Every field the stored document carries rides through: the spread is the rule, not a list of the fields this
   * build happens to know. A new cover field therefore survives a read the day it is added, instead of being
   * written, read back by nothing, and silently forgotten — the bug that left `reference`, `multiSelect` and
   * `critique` on disk but never in the document.
   *
   * `validateCover` has already accepted the stored value before this runs, so a field reached here is one the face
   * can paint. The four values the read normalises — the version, the background, the block props a v1 document
   * lacks, and the dock — are replaced after the spread.
   */
  const doc: CoverDoc = {
    ...(stored as CoverDoc),
    v: COVER_DOC_VERSION,
    bg: stored.bg,
    blocks: stored.blocks.map((block) => {
      const props = (block as CoverBlock & { props?: unknown }).props
      return { ...block, props: (props ?? {}) as JsonObject }
    }),
    dock: stored.dock,
  }
  return { doc, source: result.source, upgraded }
}

/** Write the cover document through the store's atomic path. */
export function writeCover(driver: StorageDriver, doc: CoverDoc): { ok: boolean; errors: string[] } {
  const result = writeDocument(storeOptions(driver), doc)
  return { ok: result.ok, errors: result.errors }
}

/**
 * Read the cover layout from a parsed v7 value — the one place the nesting is
 * asserted.
 *
 * No fallback keys and no scan of the other screens: the prototype's shape is the
 * contract, so a document that does not have a cover layout with a piece array is
 * refused. That is what keeps a shape change from silently migrating an empty or
 * wrong screen. The layout's `bg` and `dock` ride along; whether they are usable is
 * decided when the document is built, so a bad colour cannot lose the blocks.
 */
function coverLayoutFromLegacy(parsed: unknown): Record<string, unknown> | null {
  if (typeof parsed !== 'object' || parsed === null) return null
  const layouts = (parsed as { layouts?: unknown }).layouts
  if (typeof layouts !== 'object' || layouts === null) return null
  const cover = (layouts as { cover?: unknown }).cover
  if (typeof cover !== 'object' || cover === null) return null
  const pieces = (cover as { pieces?: unknown }).pieces
  if (!Array.isArray(pieces)) return null
  return cover as Record<string, unknown>
}

/** The face background, falling back to the prototype's own `#121212`. */
function bgFromLegacy(value: unknown): string {
  return isCoverColour(value) ? value : COVER_BG
}

/**
 * The dock row, normalised the way the prototype's `D()` draws it: the first eight
 * slots, an unknown kind read as an app, `on` only when it is really on. A face with
 * no row at all gets Ink's, which is what `adopt()` does.
 */
function dockFromLegacy(value: unknown): CoverDockSlot[] {
  if (!Array.isArray(value)) return defaultCoverDock()
  return value.slice(0, DOCK_SLOTS).map((entry) => {
    const slot = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>
    const kind = COVER_DOCK_KINDS.find((candidate) => candidate === slot.kind) ?? 'app'
    return { name: typeof slot.name === 'string' ? slot.name : '', kind, on: slot.on === true }
  })
}

/**
 * The `piece.props` keys each block type may carry into the repo document. A field the
 * face does not paint is not carried, and a type the face does not know carries nothing,
 * so a newer prototype cannot inject paint data this build would misread.
 */
const LEGACY_PROPS_KEYS: Readonly<Record<string, readonly string[]>> = {
  text: ['text', 'role', 'size', 'weight', 'tracking', 'lineHeight', 'va'],
  number: ['text', 'size', 'weight', 'tracking', 'lineHeight', 'va'],
  clock: ['face', 'scale'],
  ring: ['value', 'max', 'label', 'thickness'],
  dots: ['count', 'on', 'text'],
  apps: ['page'],
  widget: ['widgetId', 'size'],
  image: ['assetId', 'fit'],
}

/** The allowlisted fields of one piece's `props`, as paint data. */
function propsFromLegacy(piece: Record<string, unknown>, type: string): JsonObject {
  const allowed = LEGACY_PROPS_KEYS[type]
  const source = piece.props
  if (!allowed || typeof source !== 'object' || source === null) return {}
  const picked: JsonObject = {}
  for (const key of allowed) {
    if (!(key in source)) continue
    const value = (source as Record<string, unknown>)[key]
    // A field that would not pass the document validator is dropped, not carried.
    if (jsonProblem(value, 2) !== null) continue
    picked[key] = value as JsonValue
  }
  // Oversized or otherwise unusable paint data falls back to an empty tile rather than
  // failing the whole migration and losing the user's face.
  return propsProblem(picked) === null ? picked : {}
}

/**
 * The `piece.style` fields the face paints — its solid `paint`, its corner `radius` and its
 * alpha — read once and checked field by field, so a value the face cannot paint is dropped
 * rather than failing the whole migration and losing the user's face.
 */
function styleFromLegacy(piece: Record<string, unknown>): Pick<CoverBlockDoc, 'paint' | 'radius' | 'opacity'> {
  const style = piece.style
  if (typeof style !== 'object' || style === null) return {}
  const { paint, radius, opacity } = style as Record<string, unknown>
  return {
    ...(isCoverPaint(paint) ? { paint } : {}),
    ...(isCoverRadius(radius) ? { radius } : {}),
    ...(isCoverOpacity(opacity) ? { opacity } : {}),
  }
}

const toBlock = (piece: unknown, index: number): CoverBlockDoc | null => {
  if (typeof piece !== 'object' || piece === null) return null
  const source = piece as Record<string, unknown>
  const { col, row, w, h } = source
  if (!isInt(col) || !isInt(row) || !isInt(w) || !isInt(h)) return null
  const type = typeof source.type === 'string' && source.type ? source.type : 'rect'
  /* The prototype's `bind` is carried only when the pair fits, which is the same rule its own
     audit applies (`bindOk`): a text piece claiming `goal` loses the bind instead of inheriting
     a binding the face cannot paint. */
  const bind =
    isCoverSourceId(source.bind) && sourcesFor(type).some((entry) => entry.id === source.bind) ? source.bind : undefined
  const fullAt =
    isInt(source.fullAt) && source.fullAt >= 1 && source.fullAt <= COVER_FULL_AT_MAX ? source.fullAt : undefined
  return {
    id: typeof source.id === 'string' && source.id ? source.id : `block-${index + 1}`,
    type,
    col,
    row,
    w,
    h,
    props: propsFromLegacy(source, type),
    ...styleFromLegacy(source),
    ...(bind ? { bind } : {}),
    ...(fullAt === undefined ? {} : { fullAt }),
    ...(isCoverAct(source.act) && Object.keys(source.act).length ? { act: source.act } : {}),
    ...(isCoverMotion(source.motion) && source.motion !== 'still' ? { motion: source.motion } : {}),
    ...(source.hidden === true ? { hidden: true } : {}),
  }
}

/** Map a parsed v7 value to the repo document, or null when it cannot be trusted. */
export function documentFromLegacy(parsed: unknown): CoverDoc | null {
  const layout = coverLayoutFromLegacy(parsed)
  if (!layout) return null
  const blocks: CoverBlockDoc[] = []
  for (const [index, piece] of (layout.pieces as unknown[]).entries()) {
    const block = toBlock(piece, index)
    if (!block) return null
    blocks.push(block)
  }
  /* The prototype keeps its theme at the root of v7, so a face migrated from Clay keeps wearing Clay. */
  const theme = (parsed as { theme?: unknown }).theme
  const doc: CoverDoc = {
    v: COVER_DOC_VERSION,
    bg: bgFromLegacy(layout.bg),
    ...(isCoverThemeId(theme) ? { theme } : {}),
    blocks,
    dock: dockFromLegacy(layout.dock),
  }
  return validateCover(doc).ok ? doc : null
}

/**
 * Run the one-way migration: read `coveros.editor.v7`, write `lumen.cover.v1`, set
 * the guard. Nothing here writes, rewrites or removes the legacy value.
 *
 * Order matters. The guard is checked before the legacy read, so a user who later
 * clears the repo document does not silently re-import a face they abandoned.
 */
export function migrateFromCoverOs(driver: StorageDriver, now = new Date()): MigrationResult {
  const current = readCover(driver)
  if (current.doc) return { status: 'present', detail: current.source, doc: current.doc }
  if (driver.get(LEGACY_GUARD_KEY)) {
    return { status: 'guard', detail: 'migration already ran; legacy key ignored', doc: null }
  }

  const raw = driver.get(LEGACY_KEY)
  if (!raw) return { status: 'absent', detail: 'no legacy document', doc: null }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { status: 'unreadable', detail: 'legacy value is not JSON', doc: null }
  }

  const version = typeof parsed === 'object' && parsed !== null ? (parsed as { v?: unknown }).v : undefined
  if (version !== 7) {
    return { status: 'invalid', detail: `legacy version is ${String(version)}, expected 7`, doc: null }
  }

  const doc = documentFromLegacy(parsed)
  if (!doc) return { status: 'invalid', detail: 'legacy pieces failed validation', doc: null }

  const written = writeCover(driver, doc)
  if (!written.ok) return { status: 'write-failed', detail: written.errors.join('; '), doc: null }

  driver.set(
    LEGACY_GUARD_KEY,
    JSON.stringify({ from: LEGACY_KEY, at: now.toISOString(), blocks: doc.blocks.length, bytes: raw.length }),
  )
  return { status: 'migrated', detail: `${doc.blocks.length} blocks`, doc }
}

/** Boot entry: migrate once, then hand back the document in force. */
export function openCover(driver: StorageDriver): { doc: CoverDoc | null; migration: MigrationStatus } {
  const migration = migrateFromCoverOs(driver)
  return { doc: migration.doc ?? readCover(driver).doc, migration: migration.status }
}
