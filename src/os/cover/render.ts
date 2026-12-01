/**
 * P5 step 3: the cover document as the paint vocabulary.
 *
 * `coverScreenNode` is the second node builder the P5 plan calls for. It maps a `CoverDoc` onto the same
 * `RenderNode` tree `layoutScreenNode` produces, so one painter — `paintNode` in `layout/DocumentSurface`
 * — draws both. Nothing here renders, reads a clock or touches storage: the input is the document's blocks
 * and their validated `props`, and the output is pure data a gate can compare.
 *
 * Geometry parity is the contract. A block's face pixels are `blockRect(col, row, w, h)` from `geometry.ts`,
 * and `facePercent` is the one conversion to the percentage rect the render tree uses, so a node's rect can
 * be recomputed from the grid in `verify-cover` instead of trusted.
 *
 * Every node carries its `origin` — the block id, type and grid quad — so the face keeps addressing blocks
 * with `data-cover-block*` after the painter takes over.
 *
 * A piece's `style.paint` becomes its ink: a rect's fill, a text's colour, the ring's arc. Text paints at
 * the size, weight and edge the piece carries, and an image resolves its asset to a bundled URL. Its
 * `style.radius` and `style.opacity` ride on the node as its corner and alpha, and the ring carries the
 * faint track the prototype draws under its arc. A type the face does not paint (anything a newer
 * prototype invents) composes to the quiet `rect` tile.
 */
import type { TextArt, TextRole, WidgetSize } from '../contracts/documents'
import type { JsonObject } from '../contracts/plugins'
import type { NodeOrigin, Rect, RenderNode, TextStyle } from '../contracts/render'
import { resolveWidgetRef } from '../layout/atlas'
import { mixColour } from '../lib/contrast'
import { COVER_IMAGE_FALLBACK, coverImageUrl } from './assets'
import { FACE, blockRect } from './geometry'
import type { Rect as FaceRect } from './geometry'
import type { CoverLive } from './live'
import { RING_THICKNESS, TEXT_METRICS, blockTemplate, textMetricDefaults } from './library'
import { isCoverColour, type CoverBlockDoc,   type CoverDoc,
  type CoverMotionId,
  type CoverMotionSpec, type CoverPaint } from './storage'
import { COVER_THEMES, coverQuietHex, coverQuietOn, coverTheme, coverThemeOn, coverThemeOnStops, type CoverTheme } from './themes'
import { COVER_FONTS } from './tokens'
import { isCoverPluginBlock, type CoverPluginBlock } from './pluginBlock'

/** The `TextRole`s a block may ask for; anything else reads as the fallback. */
const TEXT_ROLES: readonly TextRole[] = ['display', 'title', 'body', 'caption', 'eyebrow', 'folio']

/** The atlas size classes a widget block may name. */
const WIDGET_SIZES: readonly WidgetSize[] = ['small', 'medium', 'large', 'lock']

const stringProp = (props: JsonObject, key: string): string | undefined => {
  const value = props[key]
  return typeof value === 'string' ? value : undefined
}

const numberProp = (props: JsonObject, key: string): number | undefined => {
  const value = props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

const roleProp = (props: JsonObject, fallback: TextRole): TextRole => {
  const value = stringProp(props, 'role')
  return value && (TEXT_ROLES as readonly string[]).includes(value) ? (value as TextRole) : fallback
}

/** A face rect in 948 × 1048 pixels as the percentage rect the render tree carries. */
export function facePercent(rect: FaceRect): Rect {
  return {
    x: (rect.left / FACE.width) * 100,
    y: (rect.top / FACE.height) * 100,
    w: (rect.width / FACE.width) * 100,
    h: (rect.height / FACE.height) * 100,
  }
}

/**
 * A paint value as a CSS colour: `paper` and `accent` are the tokens the face resolves, `none`
 * paints nothing, and a hex is already the colour. Undefined means the piece carries no paint.
 */
export function coverPaintColour(paint: CoverPaint | undefined, theme: CoverTheme = COVER_THEMES.ink): string | undefined {
  if (!paint) return undefined
  switch (paint.value) {
    case 'paper':
      return theme.paper
    case 'accent':
      return theme.accent
    case 'none':
      return 'transparent'
    default:
      return paint.value
  }
}

/**
 * The thermal ramp's two physical ends: near-black cold and a warm glow. They are the ramp's own physics rather
 * than a palette, so the same fill reads as heat on Ink's dark face and on Clay's light one, and the piece's
 * colour is the middle stop the user picks.
 */
const THERMAL_COLD = '#05060B'
const THERMAL_HOT = '#FFF3C4'

/**
 * The five stops a thermal fill sweeps: cold, cool, the piece's own colour, warm, hot. The ramp is what the
 * heat-map piece and the Thermal fill both read, so a face and a heat map built from the same colour agree.
 */
export function coverThermalStops(base: string): string[] {
  return [
    mixColour(base, THERMAL_COLD, 0.9),
    mixColour(base, THERMAL_COLD, 0.55),
    base,
    mixColour(base, THERMAL_HOT, 0.5),
    THERMAL_HOT,
  ]
}

/** The colour a multi-stop fill paints at `t`, 0 at its first stop and 1 at its last. */
function sampleStops(stops: readonly string[], t: number): string {
  if (stops.length === 0) return 'transparent'
  if (stops.length === 1) return stops[0] as string
  const scaled = Math.min(1, Math.max(0, t)) * (stops.length - 1)
  const index = Math.min(stops.length - 2, Math.floor(scaled))
  return mixColour(stops[index] as string, stops[index + 1] as string, scaled - index)
}

/**
 * The paint a piece actually wears: a fill that names no depth takes the theme's surface, so on Clay a paper
 * block is raised without every piece having to say so. A piece that names its own depth keeps it.
 */
function themeSurface(paint: CoverPaint | undefined, theme: CoverTheme): CoverPaint | undefined {
  if (!paint || paint.depth !== undefined || theme.depth === 'flat') return paint
  return { ...paint, depth: theme.depth }
}

/**
 * A depth's shadow, as the offset the light gives it. `light` is the direction the light comes from, and
 * `amount` how far it pushes the shadow; the result is rounded, so the same paint always paints the same box.
 */
function depthOffset(paint: CoverPaint): { dx: number; dy: number } {
  const amount = paint.amount ?? 6
  const light = ((paint.light ?? 135) * Math.PI) / 180
  return { dx: Math.round(Math.sin(light) * amount), dy: Math.round(Math.cos(light) * amount) }
}

/**
 * A piece's fill as a CSS background: a flat colour, a gradient, a mesh of two radial washes, or a base colour
 * under an inline turbulence grain. The grain is a data URI, so the face fetches nothing to paint it.
 */
export function coverPaintBackground(paint: CoverPaint | undefined, theme: CoverTheme = COVER_THEMES.ink): string | undefined {
  if (!paint) return undefined
  const base = coverPaintColour(paint, theme)
  if (!base) return undefined
  const partner = paint.to ? coverPaintColour({ kind: 'solid', value: paint.to }, theme) : theme.paper
  switch (paint.kind) {
    case 'gradient':
      return `linear-gradient(${paint.angle ?? 135}deg, ${base}, ${partner ?? base})`
    case 'mesh':
      return `radial-gradient(at 18% 22%, ${partner ?? base} 0, transparent 58%), radial-gradient(at 82% 74%, ${base} 0, transparent 62%), ${base}`
    case 'thermal':
      return `linear-gradient(${paint.angle ?? 135}deg, ${coverThermalStops(base).join(', ')})`
    case 'noise':
      /* The colour sits inside the same background layer as the grain, not as a second empty layer: `url(…) #hex`
         is one texture over one colour, which is also what the face's drift animates. */
      return `url("${coverPaintNoise(paint.grain ?? 40)}") ${base}`
    default:
      return base
  }
}

/**
 * The face's own background as the painter writes it: its flat colour, or the gradient, mesh or noise its
 * `bgFill` names painted over that colour. A face with no fill returns undefined, so it keeps painting the
 * plain background — and every piece keeps painting on top of whichever it is.
 */
export function coverFaceFill(doc: CoverDoc, theme: CoverTheme = COVER_THEMES.ink): string | undefined {
  const fill = doc.bgFill
  if (!fill) return undefined
  /* A fill with no second colour named lifts the face's own colour with the theme's ink instead of jumping to the
     ink's paper: one tap from Solid must not put a light half under words and the dock that were resolved for the
     dark one. A named second colour is the painter's own colour and is used as given. */
  const to = fill.to ?? `rgba(${theme.quiet},${FACE_FILL_LIFT})`
  const painted = coverPaintBackground({ kind: fill.kind, value: doc.bg, to, angle: fill.angle, grain: fill.grain }, theme)
  /* A gradient layer clears the background colour, so the face colour rides along after it: the lifted stop is a
     translucent ink and has to composite over the face, not over whatever is behind the screen. */
  return fill.kind === 'gradient' && painted ? `${painted} ${doc.bg}` : painted
}

/** How much of the theme's ink a fill without a second colour lifts the face by; enough to see the sweep, not
 *  enough to move the face's luminance out from under the ink resolved for it. */
const FACE_FILL_LIFT = 0.25

/**
 * The opaque colours a face's fill paints between, its own colour first: a named second colour as it resolves on this
 * face, or the lift a fill without one takes. One colour when the face is solid.
 */
export function coverFaceStops(doc: CoverDoc, theme: CoverTheme = COVER_THEMES.ink): string[] {
  const fill = doc.bgFill
  if (!fill) return [doc.bg]
  if (fill.kind === 'thermal') return coverThermalStops(doc.bg)
  const second = fill.to
    ? coverPaintColour({ kind: 'solid', value: fill.to }, theme)
    : mixColour(doc.bg, coverQuietHex(theme), FACE_FILL_LIFT)
  return second ? [doc.bg, second] : [doc.bg]
}

/**
 * The colour a face fill paints behind `box` (face pixels): the gradient's value at the box's centre, or the face's
 * own colour when the fill lays one colour over the whole face.
 */
export function coverFaceColourAt(doc: CoverDoc, box: FaceRect, theme: CoverTheme = COVER_THEMES.ink): string {
  const stops = coverFaceStops(doc, theme)
  const fill = doc.bgFill
  if (stops.length < 2 || (fill?.kind !== 'gradient' && fill?.kind !== 'thermal')) return stops[0] as string
  /* The CSS angle's direction in screen pixels: 0deg points up, 90deg right, and the gradient line runs through the
     face's centre for the length the box projects onto it. */
  const angle = ((fill.angle ?? 135) * Math.PI) / 180
  const dx = Math.sin(angle)
  const dy = -Math.cos(angle)
  const length = Math.abs(FACE.width * dx) + Math.abs(FACE.height * dy)
  const x = box.left + box.width / 2 - FACE.width / 2
  const y = box.top + box.height / 2 - FACE.height / 2
  const t = length === 0 ? 0.5 : Math.min(1, Math.max(0, 0.5 + (x * dx + y * dy) / length))
  return sampleStops(stops, t)
}

/**
 * The theme a face paints with at `box`, its ink resolved against the fill colour actually behind that box, so a
 * word over the light half of a gradient takes the dark ink and one over the dark half the light ink. Without a box
 * the ink is resolved across every stop: the best one ink can do for a piece that spans them.
 */
export function coverFaceTheme(doc: CoverDoc, box?: FaceRect): CoverTheme {
  const authored = coverTheme(doc.theme)
  /* A fill's own token (`accent`, `paper`) is read through the theme the face colour resolves, so `to: accent`
     means the accent this face paints. */
  const tokens = coverThemeOn(authored, doc.bg)
  const behind = box ? coverFaceColourAt(doc, box, tokens) : undefined
  const resolved = coverThemeOnStops(authored, behind ? [behind] : coverFaceStops(doc, tokens))
  return { ...resolved, face: behind ?? doc.bg }
}

/** The inline turbulence a noise fill tiles, at the strength `grain` asks for. */
export function coverPaintNoise(grain: number): string {
  // Grain 0–100 maps to a turbulence alpha of 0–0.5: at 100 the grain is as strong as it can be without the
  // turbulence hiding the colour underneath it.
  const strength = Math.min(100, Math.max(0, grain)) / 200
  /* `seed` is written out rather than left to SVG's default, so the still's determinism is this file's
     statement and not an inherited detail: the raster node's shader uses the same seed. */
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>` +
    `<filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.28' numOctaves='4' seed='0' stitchTiles='stitch'/>` +
    `<feColorMatrix type='saturate' values='0'/></filter>` +
    `<rect width='120' height='120' filter='url(#g)' opacity='${strength.toFixed(2)}'/></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/**
 * A piece's depth as a `box-shadow`: a raised piece casts out from the light and takes a hairline of light on
 * its top edge; a pressed one shadows inward and takes that hairline on its bottom edge instead. A flat piece
 * casts nothing at all.
 *
 * Every depth carries both a dark and a light edge: the face is the user's own colour and is often dark, where a
 * shadow cast in black alone would be invisible.
 */
export function coverPaintShadow(paint: CoverPaint | undefined): string | undefined {
  if (!paint || !paint.depth || paint.depth === 'flat') return undefined
  const { dx, dy } = depthOffset(paint)
  const blur = paint.softness ?? 12
  if (paint.depth === 'pressed') {
    return `inset ${dx}px ${dy}px ${blur}px rgba(0,0,0,.65), inset 0 -1px 0 rgba(255,255,255,.12)`
  }
  return `${dx}px ${dy}px ${blur}px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.28), inset 0 -1px 0 rgba(0,0,0,.35)`
}

/**
 * The same depth for a text piece, which casts a text shadow rather than a box: the dark shadow the light
 * gives it, and a light one on the far side so a raised line still lifts off a dark face.
 */
export function coverPaintTextShadow(paint: CoverPaint | undefined): string | undefined {
  if (!paint || !paint.depth || paint.depth === 'flat') return undefined
  const { dx, dy } = depthOffset(paint)
  const blur = paint.softness ?? 12
  const dark = paint.depth === 'pressed' ? 0.55 : 0.45
  return `${dx}px ${dy}px ${blur}px rgba(0,0,0,${dark}), ${-dx}px ${-dy}px ${blur}px rgba(255,255,255,.12)`
}

/**
 * The `va` a piece names, when it is one the painter places: `top` and `bottom` move the
 * line to the block's edge, and `mid` (or anything else) is the centred default.
 */
function vaProp(props: JsonObject): TextStyle['va'] {
  const value = stringProp(props, 'va')
  return value === 'top' || value === 'bottom' ? value : undefined
}

/** The faint track a ring, a bar's rest and a dial's unlit ticks draw: the theme's quiet channel at 14 %. */
const ringTrack = (theme: CoverTheme): string => coverQuietOn(theme, 0.14)

/**
 * A text piece's fallback metrics: the size its library entry is added at, and the type's weight, tracking and
 * leading from `TEXT_METRIC_DEFAULTS` — the same table the three `typography.*` element rows read, so the painter
 * and the control cannot disagree. A type the library does not carry falls back to the `text` entry's metrics.
 */
function textDefaults(type: string): { size: number; weight: number; tracking: number; lineHeight: number } {
  const library = blockTemplate(type)?.props ?? {}
  return {
    size: numberProp(library, 'size') ?? TEXT_METRICS.size,
    ...textMetricDefaults(type),
  }
}

/**
 * What a bound piece shows while its source has no reading: its own `fallback`, when it has one. A piece with no
 * bind keeps its fixed words, because a fallback is what a missing reading paints, not a second set of words.
 */
function readingFallback(block: CoverBlockDoc): string | undefined {
  if (!block.bind) return undefined
  const fallback = stringProp(block.props, 'fallback')
  return fallback ? fallback : undefined
}

/**
 * P3: the honest fallback for a plugin slot. This build does not run plugin blocks on the cover, so a piece that
 * hosts one paints a labelled slot — its own frame and the block id it stores — instead of its type's content. That
 * is the piece's visible state, never the plugin's output: nothing here pretends the block's data arrived.
 */
function pluginSlotNode(rect: Rect, theme: CoverTheme, slot: CoverPluginBlock): RenderNode {
  const edge = Math.max(0.4, Math.min(rect.w, rect.h) * 0.025)
  const frame = coverQuietOn(theme, 0.55)
  /* The label is readable at the piece's own size, not at the editor's: the face is 948 × 1048 and a 12 px word on it
     is a speck. Both lines scale with the piece and stop at the face's own type steps. */
  const boxW = (rect.w / 100) * FACE.width
  const boxH = (rect.h / 100) * FACE.height
  const eyebrowSize = Math.round(Math.min(18, Math.max(12, boxH * 0.1)))
  const nameSize = Math.round(Math.min(44, Math.max(18, Math.min(boxH * 0.26, boxW * 0.12))))
  const eyebrow: TextStyle = {
    family: COVER_FONTS.mono,
    size: eyebrowSize,
    weight: 500,
    tracking: 0.16,
    lineHeight: 1.2,
    color: coverQuietOn(theme, 0.85),
  }
  const name: TextStyle = {
    family: COVER_FONTS.sans,
    size: nameSize,
    weight: 600,
    tracking: 0.02,
    lineHeight: 1.15,
    color: theme.paper,
  }
  return {
    kind: 'group',
    rect,
    children: [
      { kind: 'shape', shape: 'rect', rect, fill: coverQuietOn(theme, 0.16) },
      { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: rect.y, w: rect.w, h: edge }, fill: frame },
      { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: rect.y + rect.h - edge, w: rect.w, h: edge }, fill: frame },
      { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: rect.y, w: edge, h: rect.h }, fill: frame },
      { kind: 'shape', shape: 'rect', rect: { x: rect.x + rect.w - edge, y: rect.y, w: edge, h: rect.h }, fill: frame },
      {
        kind: 'text',
        rect: { x: rect.x + rect.w * 0.08, y: rect.y + rect.h * 0.26, w: rect.w * 0.84, h: rect.h * 0.24 },
        text: 'PLUGIN SLOT',
        role: 'eyebrow',
        style: eyebrow,
      },
      {
        kind: 'text',
        rect: { x: rect.x + rect.w * 0.08, y: rect.y + rect.h * 0.5, w: rect.w * 0.84, h: rect.h * 0.3 },
        text: slot.block,
        role: 'caption',
        style: name,
      },
    ],
  }
}

/**
 * A text piece's node: its own size and weight, inked by its paint.
 *
 * `bound` is the value the live tick handed in; when it is absent the piece paints its own
 * `props.text`, which is what a static render and a face with nothing bound see.
 */
function textNode(
  block: CoverBlockDoc,
  rect: Rect,
  role: TextRole,
  defaults: { size: number; weight: number; tracking: number; lineHeight: number },
  theme: CoverTheme,
  bound?: string,
  art?: TextArt,
): RenderNode {
  const size = numberProp(block.props, 'size')
  const weight = numberProp(block.props, 'weight')
  /* P8: a piece's own tracking and leading, when the sheet has set them; the type's step otherwise. */
  const ownTracking = numberProp(block.props, 'tracking')
  const ownLineHeight = numberProp(block.props, 'lineHeight')
  /* A word with no paint of its own is inked with the paper behind it. Inheriting the face's one root ink is what left
     words weak on a gradient: the ink has to be the one resolved where the piece sits. */
  const color = coverPaintColour(block.paint, theme) ?? theme.paper
  const va = vaProp(block.props)
  const shadow = coverPaintTextShadow(themeSurface(block.paint, theme))
  const style: TextStyle = {
    family: COVER_FONTS.sans,
    // The prototype's `pr.size || 40`; a size below 1 px is clamped rather than painted.
    size: Math.max(1, Math.round(size ?? defaults.size)),
    weight: Math.max(1, Math.min(1000, Math.round(weight ?? defaults.weight))),
    tracking: ownTracking ?? defaults.tracking,
    lineHeight: ownLineHeight ?? defaults.lineHeight,
    ...(color ? { color } : {}),
    ...(va ? { va } : {}),
    ...(shadow ? { shadow } : {}),
    ...(art && art !== 'fill' ? { art } : {}),
  }
  return { kind: 'text', rect, text: bound ?? stringProp(block.props, 'text') ?? '', role, style }
}

/**
 * A block's grid quad in percent, the kind its type names, its corner and alpha, and the block
 * it came from. The prototype paints corners on a shape and a photo only — a shape takes the
 * piece's `style.radius` or Ink's block radius, a piece with no corner of its own keeps its
 * square corners — while any piece may carry an alpha.
 */
/** The motion a piece paints: its own, or one another piece aimed at it. */
export interface CoverMotionAim {
  motion: CoverMotionId
  spec?: CoverMotionSpec
}

export function coverBlockNode(
  block: CoverBlockDoc,
  live?: CoverLive,
  theme: CoverTheme = COVER_THEMES.ink,
  art?: TextArt,
  /* Another piece's aim at this one, or null when this piece's own motion is aimed elsewhere. */
  aimed?: CoverMotionAim | null,
): RenderNode {
  const rect = facePercent(blockRect(block.col, block.row, block.w, block.h))
  /* A bound piece's reading rides on the origin as text. A dot matrix paints dots, so its own value
     is not in the DOM; this is what a gate or a screen reader can read instead. */
  const reading = live?.[block.id]?.text
  const motion = aimed === null ? undefined : (aimed?.motion ?? block.motion)
  const spec = aimed ? aimed.spec : block.motionSpec
  const origin: NodeOrigin = {
    id: block.id,
    type: block.type,
    cell: `${block.col},${block.row},${block.w},${block.h}`,
    ...(reading ? { reading } : {}),
    ...(motion && motion !== 'still'
      ? {
          motion,
          ...(spec?.dur === undefined ? {} : { motionDur: spec.dur }),
          ...(spec?.ease === undefined ? {} : { motionEase: spec.ease }),
          ...(spec?.delay === undefined ? {} : { motionDelay: spec.delay }),
        }
      : {}),
  }
  /* A piece that hosts a plugin block paints that slot instead of its type's content: the slot is the piece's state. */
  const slot = block.props.plugin
  const node = isCoverPluginBlock(slot) ? pluginSlotNode(rect, theme, slot) : coverBlockKind(block, rect, theme, live, art)
  const rounds = node.kind === 'image' || (node.kind === 'shape' && node.shape === 'rect')
  return {
    ...node,
    ...(rounds ? { radius: block.radius ?? theme.radius } : {}),
    ...(block.opacity === undefined ? {} : { opacity: block.opacity }),
    origin,
  }
}

/** Clamp a prop to the range the type's field spec declares. */
const clampNumber = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * A progress bar: a full-width track and the lit part of it, both `thickness` per cent of the piece's
 * height, centred. Round ends are a pill radius on both parts; square ends are no radius at all. The
 * track is the same faint ink a ring draws under its arc, so a bar on no fill still reads as a bar.
 */
function progressNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const fill = coverPaintColour(block.paint, theme)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const thickness = clampNumber(numberProp(block.props, 'thickness') ?? 54, 16, 100)
  const height = (rect.h * thickness) / 100
  const top = rect.y + (rect.h - height) / 2
  const radius = stringProp(block.props, 'ends') === 'square' ? 0 : ((height / 100) * FACE.height) / 2
  const children: RenderNode[] = [
    { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: top, w: rect.w, h: height }, fill: ringTrack(theme), radius },
    {
      kind: 'shape',
      shape: 'rect',
      rect: { x: rect.x, y: top, w: (rect.w * value) / 100, h: height },
      fill: fill ?? coverQuietOn(theme, 0.9),
      radius,
    },
  ]
  /* The marker is the bar's own reading on a scale: a triangle standing proud of the bar with its point meeting the
     bar at the reading, in the ink the bar is not painted, and off at 0. */
  const marker = clampNumber(numberProp(block.props, 'marker') ?? 0, 0, 100)
  if (marker > 0) {
    const head = markerHead(((top - rect.y) / 100) * FACE.height)
    children.push({
      kind: 'shape',
      shape: 'triangle',
      rect: { x: rect.x + (rect.w * marker) / 100 - head.w / 2, y: top - head.h, w: head.w, h: head.h },
      fill: fill === theme.accent ? theme.paper : theme.accent,
    })
  }
  return { kind: 'group', rect, children }
}

/**
 * A bar meter: `count` segments filling the piece, each `value` per cent of them lit. `vertical` stacks
 * them down the piece and its absence lays them across it; the lit segments take the piece's ink and the
 * rest the faint track, so the reading is the number of lit segments, not a length.
 */
function meterNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const fill = coverPaintColour(block.paint, theme)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const count = Math.round(clampNumber(numberProp(block.props, 'count') ?? 10, 4, 24))
  const vertical = block.props.vertical !== false
  const gap = 1.2
  const span = vertical ? rect.h : rect.w
  const size = (span - gap * (count - 1)) / count
  const lit = Math.round((value / 100) * count)
  const children: RenderNode[] = []
  for (let index = 0; index < count; index++) {
    const offset = index * (size + gap)
    children.push({
      kind: 'shape',
      shape: 'rect',
      rect: vertical
        ? { x: rect.x, y: rect.y + offset, w: rect.w, h: size }
        : { x: rect.x + offset, y: rect.y, w: size, h: rect.h },
      fill: index < lit ? fill ?? coverQuietOn(theme, 0.9) : ringTrack(theme),
      radius: 2,
    })
  }
  return { kind: 'group', rect, children }
}

/**
 * A ruler: a baseline along the bottom edge and `count` ticks rising from it, every `major`-th one full
 * height and the rest a little over half. `thick` is the tick weight in face pixels, so a ruler reads as
 * a measuring edge rather than a row of stripes.
 */
function rulerNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme): RenderNode {
  const fill = coverPaintColour(block.paint, theme)
  const count = Math.round(clampNumber(numberProp(block.props, 'count') ?? 24, 6, 48))
  const major = Math.round(clampNumber(numberProp(block.props, 'major') ?? 6, 2, 12))
  const thick = clampNumber(numberProp(block.props, 'thick') ?? 2, 1, 6)
  const ink = fill ?? coverQuietOn(theme, 0.9)
  const width = (thick / FACE.width) * 100
  const height = (thick / FACE.height) * 100
  const children: RenderNode[] = [
    { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: rect.y + rect.h - height, w: rect.w, h: height }, fill: ink },
  ]
  /* The prototype's ruler draws `count + 1` ticks across the full width, every `major`-th one full height in the
     piece's ink and the rest half height in a quiet one, over a baseline of its own weight. Drawing every tick at
     full ink is what made this read as a picket fence instead of a scale. */
  const gap = rect.w / count
  const quiet = coverQuietOn(theme, 0.45)
  for (let index = 0; index <= count; index++) {
    const isMajor = index % major === 0
    const tick = isMajor ? Math.max(0, rect.h - height) : (rect.h - height) * 0.55
    children.push({
      kind: 'shape',
      shape: 'rect',
      rect: {
        x: rect.x + index * gap - width / 2,
        y: rect.y + rect.h - height - tick,
        w: width,
        h: tick,
      },
      fill: isMajor ? ink : quiet,
      radius: width / 2,
    })
  }
  /* The marker is a triangle at its reading, its point down the scale, in the ink the ticks are not drawn in: a paper
     marker over paper ticks is a hole in the ruler, not a marker. */
  const marker = clampNumber(numberProp(block.props, 'marker') ?? 0, 0, 100)
  if (marker > 0) {
    const head = markerHead(((rect.h / 100) * FACE.height) * 0.5)
    children.push({
      kind: 'shape',
      shape: 'triangle',
      rect: { x: rect.x + (rect.w * marker) / 100 - head.w / 2, y: rect.y, w: head.w, h: head.h },
      fill: ink === theme.accent ? theme.paper : theme.accent,
    })
  }
  return { kind: 'group', rect, children }
}

/**
 * The fixed shape a graph's columns follow, so the same document paints the same chart twice. The reading sets
 * how tall the series sits; the sequence is the prototype's look, not a reading of anything.
 */
const GRAPH_WAVE = [0.38, 0.52, 0.44, 0.7, 0.58, 0.86, 0.66, 0.78, 0.5, 0.92, 0.62, 0.74, 0.46, 0.84, 0.56, 0.68] as const

/**
 * A marker's triangle: 28 face pixels across and 20 tall, capped to the room the piece leaves above the scale so a
 * thin bar still fits it. Shared by the bar and the ruler so both markers are the same size.
 */
function markerHead(roomPx: number): { w: number; h: number } {
  const tallest = Math.max(percentOfHeight(10), Math.min(percentOfHeight(20), percentOfHeight(roomPx)))
  return { w: percentOfWidth(28), h: tallest }
}

/** A pixel length as a percentage of the face's width. */
const percentOfWidth = (px: number) => (px / FACE.width) * 100

/** A pixel length as a percentage of the face's height. */
const percentOfHeight = (px: number) => (px / FACE.height) * 100

/** A rect squared on its shorter side and centred, in the percent units the node tree uses. */
function circleRect(rect: Rect): Rect {
  const side = Math.min((rect.w / 100) * FACE.width, (rect.h / 100) * FACE.height)
  const w = percentOfWidth(side)
  const h = percentOfHeight(side)
  return { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h }
}

/**
 * A graph: `count` columns on a baseline, each its wave height scaled by the reading. `percent` is the live
 * value when the piece is bound, so a graph of the steps sits at the day's progress.
 */
function graphNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const fill = coverPaintColour(block.paint, theme)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const count = Math.round(clampNumber(numberProp(block.props, 'count') ?? 10, 4, 40))
  const gap = 1.2
  const width = (rect.w - gap * (count - 1)) / count
  const baseline = percentOfHeight(1.5)
  const children: RenderNode[] = [
    {
      kind: 'shape',
      shape: 'rect',
      rect: { x: rect.x, y: rect.y + rect.h - baseline, w: rect.w, h: baseline },
      fill: ringTrack(theme),
    },
  ]
  for (let index = 0; index < count; index++) {
    const height = rect.h * GRAPH_WAVE[index % GRAPH_WAVE.length] * (value / 100)
    children.push({
      kind: 'shape',
      shape: 'rect',
      rect: { x: rect.x + index * (width + gap), y: rect.y + rect.h - baseline - height, w: width, h: height },
      fill: fill ?? coverQuietOn(theme, 0.9),
      radius: 2,
    })
  }
  return { kind: 'group', rect, children }
}

/**
 * A compass: the ring arc for the reading — the live percentage when one is bound — and a needle on the ring at
 * `bearing`, zero at the top and clockwise. The needle is a square placed on the circumference, because the paint
 * vocabulary turns nothing; a bearing therefore moves the needle rather than rotating it.
 */
function compassNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const fill = coverPaintColour(block.paint, theme)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const bearing = clampNumber(numberProp(block.props, 'bearing') ?? 0, 0, 359)
  const thickness = clampNumber(numberProp(block.props, 'thickness') ?? RING_THICKNESS, 2, 40)
  const widthPx = (rect.w / 100) * FACE.width
  const heightPx = (rect.h / 100) * FACE.height
  const needle = 16
  /* The needle sits just inside the ring rather than on it, so a reader can tell the arc from the bearing. */
  const radiusPx = Math.max(0, Math.min(widthPx, heightPx) / 2 - thickness - needle / 2)
  const angle = (bearing / 360) * Math.PI * 2
  const needleW = percentOfWidth(needle)
  const needleH = percentOfHeight(needle)
  const x = rect.x + percentOfWidth(widthPx / 2 + Math.sin(angle) * radiusPx) - needleW / 2
  const y = rect.y + percentOfHeight(heightPx / 2 - Math.cos(angle) * radiusPx) - needleH / 2
  return {
    kind: 'group',
    rect,
    children: [
      {
        kind: 'shape',
        shape: 'ring',
        rect,
        ...(fill ? { fill } : {}),
        ring: { value, max: 100, thickness, track: ringTrack(theme) },
      },
      { kind: 'shape', shape: 'rect', rect: { x, y, w: needleW, h: needleH }, fill: fill ?? coverQuietOn(theme, 0.9), radius: needle / 2 },
    ],
  }
}

/**
 * A level: a vial with two centre marks and a bubble that slides with the reading, 0 at the left edge and 100 at
 * the right, so 50 sits between the marks. A bound piece slides to the live percentage.
 */
function levelNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const fill = coverPaintColour(block.paint, theme)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 50, 0, 100)
  const size = clampNumber(numberProp(block.props, 'size') ?? 18, 8, 40)
  const vialH = rect.h * 0.55
  const vialY = rect.y + (rect.h - vialH) / 2
  const bubbleW = (rect.w * size) / 100
  const bubbleH = vialH * 0.7
  const markW = percentOfWidth(2)
  const markH = vialH * 0.9
  const markY = vialY + (vialH - markH) / 2
  const centre = rect.x + rect.w / 2
  return {
    kind: 'group',
    rect,
    children: [
      {
        kind: 'shape',
        shape: 'rect',
        rect: { x: rect.x, y: vialY, w: rect.w, h: vialH },
        fill: ringTrack(theme),
        radius: (vialH / 100) * FACE.height * 0.5,
      },
      { kind: 'shape', shape: 'rect', rect: { x: centre - percentOfWidth(14), y: markY, w: markW, h: markH }, fill: coverQuietOn(theme, 0.45) },
      { kind: 'shape', shape: 'rect', rect: { x: centre + percentOfWidth(12), y: markY, w: markW, h: markH }, fill: coverQuietOn(theme, 0.45) },
      {
        kind: 'shape',
        shape: 'rect',
        rect: {
          x: rect.x + (rect.w - bubbleW) * (value / 100),
          y: vialY + (vialH - bubbleH) / 2,
          w: bubbleW,
          h: bubbleH,
        },
        fill: fill ?? coverQuietOn(theme, 0.9),
        radius: (bubbleH / 100) * FACE.height * 0.5,
      },
    ],
  }
}

/**
 * A knob: the dial a control turns, drawn as a ring of ticks over a 270° sweep — every `major`-th one larger —
 * with the ticks up to the reading lit. The reading counts ticks rather than drawing an arc, so a knob reads as a
 * turned dial and not as the compass's needle.
 */
function knobNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const ink = coverPaintColour(block.paint, theme) ?? coverQuietOn(theme, 0.9)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const count = Math.round(clampNumber(numberProp(block.props, 'count') ?? 24, 8, 48))
  const major = Math.round(clampNumber(numberProp(block.props, 'major') ?? 6, 2, 12))
  const thick = clampNumber(numberProp(block.props, 'thick') ?? 6, 2, 12)
  const lit = Math.round((value / 100) * count)
  const big = thick * 2
  /* A dotted knob closes its ticks into a full circle of one size, starting at the top: the brief's "battery knob
     with a dot ring". The default knob is a 270° dial with every sixth tick larger. */
  const dotted = block.props.dotted === true
  /* One radius, in face pixels, so the dial is a circle: a cell is wider than it is tall, and two radii would draw
     the ticks on an ellipse. */
  const radius = Math.min((rect.w / 100) * FACE.width, (rect.h / 100) * FACE.height) / 2 - big
  const centreX = rect.x + rect.w / 2
  const centreY = rect.y + rect.h / 2
  const children: RenderNode[] = []
  for (let index = 0; index < count; index++) {
    const t = count === 1 ? 0 : dotted ? index / count : index / (count - 1)
    const angle = ((dotted ? 360 * t : -135 + 270 * t) * Math.PI) / 180
    const size = !dotted && index % major === 0 ? big : thick
    const sizeW = percentOfWidth(size)
    const sizeH = percentOfHeight(size)
    children.push({
      kind: 'shape',
      shape: 'rect',
      rect: {
        x: centreX + Math.sin(angle) * percentOfWidth(radius) - sizeW / 2,
        y: centreY - Math.cos(angle) * percentOfHeight(radius) - sizeH / 2,
        w: sizeW,
        h: sizeH,
      },
      fill: index < lit ? ink : coverQuietOn(theme, 0.3),
      radius: size / 2,
    })
  }
  /* A knob reads its value in the dial, as the prototype's does: without it the piece was a ring of marks with no
     number, which is the reading the brief's "battery knob" is for. */
  children.push({
    kind: 'text',
    rect: {
      x: centreX - percentOfWidth(radius),
      y: centreY + percentOfHeight(radius * 0.46) - percentOfHeight(radius * 0.3),
      w: percentOfWidth(radius * 2),
      h: percentOfHeight(radius * 0.6),
    },
    text: String(Math.round(value)),
    role: 'title',
    style: {
      family: COVER_FONTS.sans,
      size: Math.max(12, Math.round(radius * 0.42)),
      weight: 700,
      tracking: -0.02,
      lineHeight: 1,
      color: ink,
    },
  })
  return { kind: 'group', rect, children }
}

/**
 * Chips: `count` pills across the piece (or down it), the first `value` per cent of them lit. A chip is a pill, so
 * its corner is half its own size; the lit ones take the piece's ink and the rest the faint track.
 */
function chipsNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const ink = coverPaintColour(block.paint, theme) ?? coverQuietOn(theme, 0.9)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const count = Math.round(clampNumber(numberProp(block.props, 'count') ?? 4, 1, 6))
  const vertical = block.props.vertical === true
  const lit = Math.round((value / 100) * count)
  const children: RenderNode[] = []
  /* A chip is a label, so across the piece it takes a little over half the height rather than the whole block:
     full height and a pill corner would round it into a circle. */
  if (vertical) {
    const gap = percentOfHeight(8)
    const size = (rect.h - gap * (count - 1)) / count
    const radius = ((size / 100) * FACE.height) / 2
    for (let index = 0; index < count; index++) {
      children.push({
        kind: 'shape',
        shape: 'rect',
        rect: { x: rect.x, y: rect.y + index * (size + gap), w: rect.w, h: size },
        fill: index < lit ? ink : ringTrack(theme),
        radius,
      })
    }
  } else {
    const gap = percentOfWidth(8)
    const size = (rect.w - gap * (count - 1)) / count
    const height = rect.h * 0.55
    const radius = Math.min((size / 100) * FACE.width, (height / 100) * FACE.height) / 2
    for (let index = 0; index < count; index++) {
      children.push({
        kind: 'shape',
        shape: 'rect',
        rect: { x: rect.x + index * (size + gap), y: rect.y + (rect.h - height) / 2, w: size, h: height },
        fill: index < lit ? ink : ringTrack(theme),
        radius,
      })
    }
  }
  return { kind: 'group', rect, children }
}

/**
 * A stepper: a square cap at each end for the minus and the plus, and the value between them as a bar filled to
 * the reading. The caps are square and most of the piece's height, so they read as two buttons rather than slabs.
 */
function stepperNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const ink = coverPaintColour(block.paint, theme) ?? coverQuietOn(theme, 0.9)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const capH = rect.h * 0.78
  const capW = percentOfWidth((capH / 100) * FACE.height)
  const gap = percentOfWidth(8)
  const trackX = rect.x + capW + gap
  const trackW = Math.max(0, rect.w - 2 * (capW + gap))
  const trackH = rect.h * 0.42
  const trackY = rect.y + (rect.h - trackH) / 2
  const trackRadius = ((trackH / 100) * FACE.height) / 2
  const capY = rect.y + (rect.h - capH) / 2
  return {
    kind: 'group',
    rect,
    children: [
      { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: capY, w: capW, h: capH }, fill: ink, radius: 12 },
      { kind: 'shape', shape: 'rect', rect: { x: rect.x + rect.w - capW, y: capY, w: capW, h: capH }, fill: ink, radius: 12 },
      { kind: 'shape', shape: 'rect', rect: { x: trackX, y: trackY, w: trackW, h: trackH }, fill: ringTrack(theme), radius: trackRadius },
      {
        kind: 'shape',
        shape: 'rect',
        rect: { x: trackX, y: trackY, w: (trackW * value) / 100, h: trackH },
        fill: ink,
        radius: trackRadius,
      },
    ],
  }
}

/**
 * A toggle: a pill track and a knob that sits at the left when off and the right when on. The track takes the
 * piece's ink while it is on and the faint track while it is off, and the knob is a paper disc, so the state
 * reads without a label. The piece's own `on` prop is the state.
 */
function toggleNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme): RenderNode {
  const ink = coverPaintColour(block.paint, theme) ?? theme.accent
  const on = block.props.on === true
  const trackH = rect.h * 0.72
  const trackY = rect.y + (rect.h - trackH) / 2
  /* The knob is a circle in face pixels: a percent width and height paint an oval on a 948 × 1048 face. */
  const knob = ((trackH / 100) * FACE.height) * 0.78
  const knobW = percentOfWidth(knob)
  const knobH = percentOfHeight(knob)
  const inset = (((trackH / 100) * FACE.height) - knob) / 2
  return {
    kind: 'group',
    rect,
    children: [
      {
        kind: 'shape',
        shape: 'rect',
        rect: { x: rect.x, y: trackY, w: rect.w, h: trackH },
        fill: on ? ink : ringTrack(theme),
        radius: ((trackH / 100) * FACE.height) / 2,
      },
      {
        kind: 'shape',
        shape: 'rect',
        rect: {
          x: on ? rect.x + rect.w - knobW - percentOfWidth(inset) : rect.x + percentOfWidth(inset),
          y: trackY + percentOfHeight(inset),
          w: knobW,
          h: knobH,
        },
        /* The knob is inked against the track it sits on: Clay's paper is charcoal, which reads as a hole on the
           accent track a lit toggle paints. */
        fill: on ? coverThemeOnStops(theme, [ink]).paper : coverQuietOn(theme, 0.9),
        radius: knob / 2,
      },
    ],
  }
}

/**
 * A slider: a faint track across the piece, the lit part up to the reading and a round thumb on it, so a Now
 * playing card shows volume rather than a bare number. A bound piece slides to the live percentage.
 */
function sliderNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const ink = coverPaintColour(block.paint, theme) ?? coverQuietOn(theme, 0.9)
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 0, 0, 100)
  const trackH = rect.h * 0.24
  const trackY = rect.y + (rect.h - trackH) / 2
  const radius = ((trackH / 100) * FACE.height) / 2
  /* The thumb is a circle in face pixels, and only a little taller than the track: at 0.6 of the cell it was a
     lollipop twice the bar's depth. */
  const thumb = ((trackH / 100) * FACE.height) * 1.7
  const thumbW = percentOfWidth(thumb)
  const thumbH = percentOfHeight(thumb)
  return {
    kind: 'group',
    rect,
    children: [
      { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: trackY, w: rect.w, h: trackH }, fill: ringTrack(theme), radius },
      {
        kind: 'shape',
        shape: 'rect',
        rect: { x: rect.x, y: trackY, w: (rect.w * value) / 100, h: trackH },
        fill: ink,
        radius,
      },
      {
        kind: 'shape',
        shape: 'rect',
        rect: {
          x: rect.x + (rect.w - thumbW) * (value / 100),
          y: rect.y + (rect.h - thumbH) / 2,
          w: thumbW,
          h: thumbH,
        },
        /* The thumb is inked against the track it rides, not with the track's ink: an accent thumb on an accent bar is
           one blob, and the theme's own paper is a hole on a dark card. */
        fill: coverThemeOnStops(theme, [ink]).paper,
        radius: thumb / 2,
      },
    ],
  }
}

/**
 * A button: a round cap with a smaller disc inside it, the shape a Now playing card's play control takes. Its
 * corner is the pill radius whatever the piece's size, so a button is round rather than the theme's rounded
 * square, and the inner disc is the face's own colour so it reads as an icon slot on any paint.
 */
function buttonNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme): RenderNode {
  const ink = coverPaintColour(block.paint, theme) ?? theme.paper
  /* A round cap, squared in face pixels and centred: a percent square would paint an oval on the 948 × 1048 face. */
  const cap = circleRect(rect)
  const side = Math.min((cap.w / 100) * FACE.width, (cap.h / 100) * FACE.height)
  const dot = side * 0.3
  const dotW = percentOfWidth(dot)
  const dotH = percentOfHeight(dot)
  return {
    kind: 'group',
    rect,
    children: [
      { kind: 'shape', shape: 'rect', rect: cap, fill: ink, radius: 999 },
      {
        kind: 'shape',
        shape: 'rect',
        rect: { x: cap.x + (cap.w - dotW) / 2, y: cap.y + (cap.h - dotH) / 2, w: dotW, h: dotH },
        fill: theme.face,
        radius: 999,
      },
    ],
  }
}

/**
 * A heat map: a `cols` × `rows` grid of cells whose heat falls off from a hot centre, coloured along the
 * thermal ramp. The centre follows the piece's reading across the box, so a bound heat map is a different
 * picture at 80 % than at 10 %; without one it reads its own `value`.
 */
function heatNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const fill = coverPaintColour(block.paint, theme) ?? theme.accent
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 64, 0, 100)
  const cols = Math.round(clampNumber(numberProp(block.props, 'cols') ?? 8, 4, 12))
  const rows = Math.round(clampNumber(numberProp(block.props, 'rows') ?? 4, 2, 8))
  const gap = 1.2
  const cellW = (rect.w - gap * (cols - 1)) / cols
  const cellH = (rect.h - gap * (rows - 1)) / rows
  const stops = coverThermalStops(fill)
  const hotX = value / 100
  const children: RenderNode[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = (col + 0.5) / cols
      const y = (row + 0.5) / rows
      /* Heat falls off from where the reading sits: one box across is cold, and the rows are spread a little
         taller than they are wide so a short grid still reads as a blob rather than a stripe. */
      const heat = Math.max(0, 1 - Math.hypot(x - hotX, (y - 0.5) * 1.6) / 0.9)
      children.push({
        kind: 'shape',
        shape: 'rect',
        rect: { x: rect.x + col * (cellW + gap), y: rect.y + row * (cellH + gap), w: cellW, h: cellH },
        fill: sampleStops(stops, 0.18 + heat * 0.82),
        radius: 2,
      })
    }
  }
  return { kind: 'group', rect, children }
}

/**
 * Stacked bars: `count` rows sharing one reading. The top row is the reading itself and every row under it a
 * step further down the stack, coloured along the thermal ramp, so the piece reads as a distribution rather
 * than the same number painted `count` times.
 */
function stackNode(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, percent?: number): RenderNode {
  const fill = coverPaintColour(block.paint, theme) ?? theme.accent
  const value = clampNumber(percent ?? numberProp(block.props, 'value') ?? 64, 0, 100)
  const count = Math.round(clampNumber(numberProp(block.props, 'count') ?? 5, 2, 8))
  const gap = 1.2
  const height = (rect.h - gap * (count - 1)) / count
  const stops = coverThermalStops(fill)
  const children: RenderNode[] = []
  for (let index = 0; index < count; index++) {
    const top = rect.y + index * (height + gap)
    const share = (count - index) / count
    children.push(
      { kind: 'shape', shape: 'rect', rect: { x: rect.x, y: top, w: rect.w, h: height }, fill: ringTrack(theme), radius: 2 },
      {
        kind: 'shape',
        shape: 'rect',
        rect: { x: rect.x, y: top, w: (rect.w * value * share) / 100, h: height },
        fill: sampleStops(stops, 0.3 + 0.7 * (index / (count - 1))),
        radius: 2,
      },
    )
  }
  return { kind: 'group', rect, children }
}

/**
 * The value a bound gauge paints when it has no reading: its own fallback, or undefined so the painter keeps using the
 * value the piece's fields carry. 0 is off.
 */
function fallbackPercent(block: CoverBlockDoc): number | undefined {
  const own = numberProp(block.props, 'fallbackValue')
  return own !== undefined && own > 0 ? clampNumber(Math.round(own), 0, 100) : undefined
}

function coverBlockKind(block: CoverBlockDoc, rect: Rect, theme: CoverTheme, live?: CoverLive, art?: TextArt): RenderNode {
  const { props } = block
  const fill = coverPaintColour(block.paint, theme)
  /* The live tick's value for this block, when there is one. Nothing is read from a clock here:
     the caller decides what the piece shows, so the same document and the same values paint the
     same tree twice. */
  const bound = live?.[block.id]
  /* No reading: a gauge paints the fallback its piece carries before the value its own fields declare. */
  const percent = bound?.percent ?? fallbackPercent(block)
  switch (block.type) {
    case 'text':
    case 'label':
      return textNode(block, rect, roleProp(props, 'caption'), textDefaults(block.type), theme, bound?.text ?? readingFallback(block), art)
    case 'number':
      // The face's count, at the display step the prototype gives a `number` piece.
      return textNode(block, rect, roleProp(props, 'display'), textDefaults(block.type), theme, bound?.text ?? readingFallback(block), art)
    case 'clock':
      // A clock paints the live wall time when one is supplied; without it, its fallback or its own `props.text`.
      return { kind: 'text', rect, text: bound?.text ?? readingFallback(block) ?? stringProp(props, 'text') ?? '', role: roleProp(props, 'title') }
    case 'ring':
    case 'gauge': {
      // A bound ring fills to the live percentage, and its full circle is 100 because the source is
      // already a percentage of the piece's Full at.
      /* A ring is a circle: its arc is a conic gradient behind a corner radius, so a cell wider than it is tall would
         paint an ellipse. The box is squared on its shorter side and centred. */
      return {
        kind: 'shape',
        rect: circleRect(rect),
        shape: 'ring',
        ...(fill ? { fill } : {}),
        ring: {
          value: percent ?? numberProp(props, 'value') ?? 0,
          max: percent === undefined ? numberProp(props, 'max') ?? 100 : 100,
          thickness: numberProp(props, 'thickness') ?? RING_THICKNESS,
          track: ringTrack(theme),
          ...(props.dotted === true ? { dotted: true } : {}),
        },
      }
    }
    case 'dots': {
      // The prototype's dots piece is a dot-matrix of its text; the count row is what a block without one paints.
      const text = bound?.text ?? readingFallback(block) ?? stringProp(props, 'text')
      return {
        kind: 'shape',
        rect,
        shape: 'dots',
        fill: fill ?? theme.paper,
        dots: {
          count: numberProp(props, 'count') ?? 0,
          on: numberProp(props, 'on') ?? 0,
          ...(text ? { text } : {}),
        },
      }
    }
    case 'progress':
      return progressNode(block, rect, theme, percent)
    case 'barmeter':
      return meterNode(block, rect, theme, percent)
    case 'ruler':
      return rulerNode(block, rect, theme)
    case 'graph':
      return graphNode(block, rect, theme, percent)
    case 'compass':
      return compassNode(block, rect, theme, percent)
    case 'level':
      return levelNode(block, rect, theme, percent)
    case 'knob':
      return knobNode(block, rect, theme, percent)
    case 'chips':
      return chipsNode(block, rect, theme, percent)
    case 'stepper':
      return stepperNode(block, rect, theme, percent)
    case 'toggle':
      return toggleNode(block, rect, theme)
    case 'slider':
      return sliderNode(block, rect, theme, percent)
    case 'button':
      return buttonNode(block, rect, theme)
    case 'heatmap':
      return heatNode(block, rect, theme, percent)
    case 'stacked':
      return stackNode(block, rect, theme, percent)
    case 'apps':
      return { kind: 'apps', rect, page: stringProp(props, 'page') === 'list' ? 'list' : 'grid' }
    case 'widget': {
      const widgetId = stringProp(props, 'widgetId')
      // Without an id there is nothing to resolve, so the block stays the quiet tile rather than a nameless widget.
      if (!widgetId) return { kind: 'shape', rect, shape: 'rect', fill: fill ?? 'transparent' }
      const size = stringProp(props, 'size')
      const valid = size !== undefined && (WIDGET_SIZES as readonly string[]).includes(size) ? (size as WidgetSize) : undefined
      return { kind: 'widget', rect, widget: resolveWidgetRef(widgetId, valid).doc }
    }
    case 'image':
    case 'photo': {
      const assetId = stringProp(props, 'assetId') ?? COVER_IMAGE_FALLBACK
      const src = coverImageUrl(assetId)
      /* P8: the framing rows. Each rides on the node only when the piece names something the painter acts on, so a
         photo with no framing composes exactly the node it did before the fields existed. */
      const crop = numberProp(props, 'crop')
      const focus = numberProp(props, 'focalPoint')
      const mask = stringProp(props, 'mask')
      const palette = stringProp(props, 'palette')
      return {
        kind: 'image',
        rect,
        assetId,
        fit: stringProp(props, 'fit') === 'contain' ? 'contain' : 'cover',
        ...(src ? { src } : {}),
        ...(crop !== undefined && crop !== 100 ? { crop: clampNumber(crop, 100, 300) } : {}),
        ...(focus !== undefined && focus !== 50 ? { focus: clampNumber(focus, 0, 100) } : {}),
        ...(mask === 'circle' || mask === 'arch' ? { mask } : {}),
        ...(palette && isCoverColour(palette) ? { palette } : {}),
        ...(props.textScrim === true ? { scrim: true } : {}),
      }
    }
    default: {
      // The prototype's shape case paints its fill, or nothing when it has none. A filled shape carries the
      // whole background — gradient, mesh or grain — and its depth; a type with no paint stays transparent.
      const surface = themeSurface(block.paint, theme)
      const background = coverPaintBackground(surface, theme)
      const shadow = coverPaintShadow(surface)
      return { kind: 'shape', rect, shape: 'rect', fill: background ?? 'transparent', ...(shadow ? { shadow } : {}) }
    }
  }
}

/**
 * The face's tree root: a group over the canvas, children in document order. Declared as
 * the group it is, so a caller can read `children` without narrowing the union first.
 */
export interface CoverScreenNode {
  kind: 'group'
  rect: Rect
  /** The blocks, in document order. A gate counts these against `doc.blocks`, so nothing else rides here. */
  children: RenderNode[]
  /**
   * The face's own fill when it is a shader — the raster node painted behind every block. It is a field
   * rather than a child so `children` stays exactly the blocks; the face paints it first.
   */
  background?: RenderNode
  origin?: NodeOrigin
}

export function coverScreenNode(doc: CoverDoc, live?: CoverLive): CoverScreenNode {
  /* Each piece's ink is resolved against the fill colour behind its own box, not the face's first colour: an Ink
     background with the Clay palette keeps Clay's corner and raised surface but takes the inks that read where the
     piece sits, and a gradient's dark half and light half each get the paper that reads on them. */
  const grain = doc.bgFill?.kind === 'noise' ? (doc.bgFill.grain ?? 40) : null
  /* A tween can be aimed at another piece: the piece that names a target hands its move to that node and stops
     moving itself. The first aim at a piece wins, so two specs on one target resolve by document order. */
  const aims = new Map<string, CoverMotionAim>()
  const handsOff = new Set<string>()
  for (const block of doc.blocks) {
    const target = block.motionSpec?.target
    if (!target || target === block.id || !doc.blocks.some((entry) => entry.id === target)) continue
    handsOff.add(block.id)
    if (block.motion && block.motion !== 'still' && !aims.has(target)) {
      aims.set(target, { motion: block.motion, spec: block.motionSpec })
    }
  }
  return {
    kind: 'group',
    rect: { x: 0, y: 0, w: 100, h: 100 },
    children: doc.blocks.map((block) =>
      coverBlockNode(
        block,
        live,
        coverFaceTheme(doc, blockRect(block.col, block.row, block.w, block.h)),
        doc.textArt,
        handsOff.has(block.id) ? null : aims.get(block.id),
      ),
    ),
    /* A noise face is the raster node's: the shader drifts the grain, and its seeded still is the same
       `feTurbulence` tile the CSS painted before, so a face without WebGL looks exactly as it did. The seed is
       pinned rather than inherited from SVG's default, so the still is a contract a gate can compare. */
    ...(grain === null
      ? {}
      : {
          background: {
            kind: 'raster' as const,
            rect: { x: 0, y: 0, w: 100, h: 100 },
            shader: 'noise' as const,
            params: { grain, seed: 0 },
            still: coverPaintNoise(grain),
          },
        }),
  }
}
