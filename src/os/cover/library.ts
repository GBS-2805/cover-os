/**
 * The dock's block library, in one place.
 *
 * A type's defaults — the size the dock adds it at, the props a new piece starts with and the fill it
 * paints — live here, and both readers import them: `editor.ts` writes a new piece from an entry, and
 * `render.ts` falls back to the entry's numbers when a piece names none of its own. The painter therefore
 * cannot drift from what the dock adds: `text` paints at the library's 40 / 600 because that is the entry,
 * and a ring with no thickness paints the library's 9.
 *
 * The entries are the prototype's own `BLOCKS` table (its sizes, its props and its `defaultStyle()` paint),
 * and its synonyms ride along as `aliases`, so a `label` paints as a `text` and a `gauge` as a `ring`.
 */
import type { JsonObject } from '../contracts/plugins'

/**
 * The per-type text metrics in one place: the weight, tracking and leading a piece of that type paints when it
 * carries none of its own. The library's fields, the painter's fallback and the registry's three element rows
 * (`typography.weight|tracking|leading`) all read this table, so a control and the face cannot disagree about what
 * a piece with no value of its own paints.
 */
export const TEXT_METRIC_DEFAULTS = {
  text: { weight: 600, tracking: -0.02, lineHeight: 1.05 },
  number: { weight: 700, tracking: -0.035, lineHeight: 0.86 },
} as const

/** The size and weight the `text` entry paints at; the weight is the table's own, not a second copy of it. */
export const TEXT_METRICS = { size: 40, weight: TEXT_METRIC_DEFAULTS.text.weight } as const

/** The metrics a piece of `type` paints at when it names none, its aliases resolved to their library entry. */
export function textMetricDefaults(type: string): { weight: number; tracking: number; lineHeight: number } {
  return blockTemplate(type)?.type === 'number' ? TEXT_METRIC_DEFAULTS.number : TEXT_METRIC_DEFAULTS.text
}

/** The thickness a ring paints at when its piece names none; the `ring` entry's own number. */
export const RING_THICKNESS = 9

/** The longest words a piece's text field stores: a label on a cover face, not a paragraph. */
export const COVER_TEXT_MAX = 60

/**
 * One field of a piece's own props: the prototype's `props` schema, kept as data so the Edit tab and
 * `setBlockProp` read the same range. A number is clamped to `min`..`max` and rounded to `step`; a
 * choice must be one of `options`; a bool is true or false.
 */
export interface CoverBlockField {
  key: string
  label: string
  kind: 'number' | 'choice' | 'bool' | 'text'
  min?: number
  max?: number
  step?: number
  unit?: string
  options?: readonly { value: string; name: string }[]
  default: string | number | boolean
}

/**
 * One entry of the block library: a prototype `BLOCKS` entry reduced to what the face needs to paint the
 * piece — its type, the name the picker shows, its own size, its default props, its own fields and its fill.
 */
export interface CoverBlockTemplate {
  type: string
  /** Other names the same piece paints under (the prototype's synonyms). */
  aliases?: readonly string[]
  label: string
  w: number
  h: number
  props: JsonObject
  /** The per-type controls Edit renders, and the ranges `setBlockProp` enforces. */
  fields?: readonly CoverBlockField[]
  /** The solid fill `defaultStyle()` gives the type; absent when the prototype paints none. */
  paint?: string
}

/**
 * The types the dock offers, in the prototype's library order, at the sizes, props and fills its
 * `BLOCKS` table declares them with (`props` defaults included, so a new piece is not a blank tile).
 */
export const BLOCK_LIBRARY: readonly CoverBlockTemplate[] = [
  { type: 'rect', label: 'Rectangle', w: 2, h: 1, props: {}, paint: 'paper' },
  {
    type: 'text',
    aliases: ['label'],
    label: 'Text',
    w: 2,
    h: 1,
    props: { text: 'Thursday', ...TEXT_METRICS },
    paint: 'paper',
    fields: [
      { key: 'text', label: 'Words', kind: 'text', default: 'Thursday' },
      { key: 'size', label: 'Size', kind: 'number', min: 8, max: 160, step: 1, unit: 'px', default: TEXT_METRICS.size },
      /* P8: the three metrics the registry's type rows bind to a selected piece. The defaults are the ones the
         painter uses when a piece carries none of its own, read from the one table both of them use. */
      { key: 'weight', label: 'Weight', kind: 'number', min: 100, max: 900, step: 100, default: TEXT_METRIC_DEFAULTS.text.weight },
      { key: 'tracking', label: 'Tracking', kind: 'number', min: -0.08, max: 0.08, step: 0.005, default: TEXT_METRIC_DEFAULTS.text.tracking },
      /* The step is 0.01 so every default in `TEXT_METRIC_DEFAULTS` (1.05 and 0.86) is a value the control can hold. */
      { key: 'lineHeight', label: 'Leading', kind: 'number', min: 0.8, max: 1.6, step: 0.01, default: TEXT_METRIC_DEFAULTS.text.lineHeight },
      /* P8: what a bound piece shows while its source has no reading; empty keeps the words above. */
      { key: 'fallback', label: 'Fallback', kind: 'text', default: '' },
    ],
  },
  {
    type: 'number',
    label: 'Number',
    w: 2,
    h: 1,
    props: { text: '0', size: 96, weight: TEXT_METRIC_DEFAULTS.number.weight },
    paint: 'paper',
    fields: [
      { key: 'text', label: 'Words', kind: 'text', default: '0' },
      { key: 'size', label: 'Size', kind: 'number', min: 8, max: 240, step: 1, unit: 'px', default: 96 },
      { key: 'weight', label: 'Weight', kind: 'number', min: 100, max: 900, step: 100, default: TEXT_METRIC_DEFAULTS.number.weight },
      { key: 'tracking', label: 'Tracking', kind: 'number', min: -0.08, max: 0.08, step: 0.005, default: TEXT_METRIC_DEFAULTS.number.tracking },
      /* The step is 0.01 so every default in `TEXT_METRIC_DEFAULTS` (1.05 and 0.86) is a value the control can hold. */
      { key: 'lineHeight', label: 'Leading', kind: 'number', min: 0.8, max: 1.6, step: 0.01, default: TEXT_METRIC_DEFAULTS.number.lineHeight },
      /* P8: what a bound piece shows while its source has no reading; empty keeps the words above. */
      { key: 'fallback', label: 'Fallback', kind: 'text', default: '' },
    ],
  },
  {
    type: 'dots',
    label: 'Dot text',
    w: 3,
    h: 1,
    props: { text: '8:38' },
    paint: 'paper',
    fields: [
      { key: 'text', label: 'Words', kind: 'text', default: '8:38' },
      /* Empty the words and the piece paints a row of dots instead — a level, a countdown, a signal. */
      { key: 'count', label: 'Dots (no words)', kind: 'number', min: 0, max: 12, step: 1, default: 0 },
      { key: 'on', label: 'Lit dots', kind: 'number', min: 0, max: 12, step: 1, default: 0 },
      /* P8: what a bound piece shows while its source has no reading; empty keeps the words above. */
      { key: 'fallback', label: 'Fallback', kind: 'text', default: '' },
    ],
  },
  {
    type: 'ring',
    aliases: ['gauge'],
    label: 'Ring',
    w: 2,
    h: 2,
    props: { value: 64, thickness: RING_THICKNESS },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Value', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      /* The painter draws the arc 24 px thick at most (`SHAPE_MAX_RING`), so the field stops where the paint does. */
      { key: 'thickness', label: 'Thickness', kind: 'number', min: 2, max: 24, step: 1, unit: 'px', default: RING_THICKNESS },
      /* The brief's dot-text ring draws its arc as dots; the same ring with this off is a solid band. */
      { key: 'dotted', label: 'Dotted arc', kind: 'bool', default: false },
    ],
  },
  {
    type: 'image',
    aliases: ['photo'],
    label: 'Image',
    w: 2,
    h: 2,
    props: {},
    fields: [
      /* P8: the framing rows the registry binds to a selected photo. Each default is the frame every image painted
         before these fields existed — the whole picture, centred, unmasked, untinted, no scrim — so an old photo
         keeps exactly the paint it had. */
      { key: 'crop', label: 'Crop', kind: 'number', min: 100, max: 300, step: 5, unit: '%', default: 100 },
      { key: 'focalPoint', label: 'Focus', kind: 'number', min: 0, max: 100, step: 5, unit: '%', default: 50 },
      {
        key: 'mask',
        label: 'Mask',
        kind: 'choice',
        default: 'none',
        options: [
          { value: 'none', name: 'None' },
          { value: 'circle', name: 'Circle' },
          { value: 'arch', name: 'Arch' },
        ],
      },
      /* A tint colour; blank is no tone, because a control has to have an off value. */
      { key: 'palette', label: 'Tone (#rrggbb)', kind: 'text', default: '' },
      { key: 'textScrim', label: 'Text scrim', kind: 'bool', default: false },
    ],
  },
  {
    type: 'progress',
    label: 'Progress bar',
    w: 4,
    h: 1,
    props: { value: 64, thickness: 54, ends: 'round' },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Progress', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'thickness', label: 'Thickness', kind: 'number', min: 16, max: 100, step: 2, unit: '%', default: 54 },
      /* 0 is off, so a bar without a marker keeps exactly the paint it had before the field existed. */
      { key: 'marker', label: 'Marker % (0 off)', kind: 'number', min: 0, max: 100, step: 1, default: 0 },
      {
        key: 'ends',
        label: 'Ends',
        kind: 'choice',
        default: 'round',
        options: [
          { value: 'round', name: 'Round' },
          { value: 'square', name: 'Square' },
        ],
      },
    ],
  },
  {
    type: 'barmeter',
    label: 'Bar meter',
    w: 3,
    h: 2,
    props: { value: 64, count: 10, vertical: true },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'count', label: 'Segments', kind: 'number', min: 4, max: 24, step: 1, default: 10 },
      { key: 'vertical', label: 'Vertical', kind: 'bool', default: true },
    ],
  },
  {
    type: 'ruler',
    label: 'Ruler / ticks',
    w: 6,
    h: 1,
    props: { count: 24, major: 6, thick: 2 },
    paint: 'paper',
    fields: [
      { key: 'count', label: 'Ticks', kind: 'number', min: 6, max: 48, step: 2, default: 24 },
      { key: 'major', label: 'Every', kind: 'number', min: 2, max: 12, step: 1, default: 6 },
      { key: 'thick', label: 'Weight', kind: 'number', min: 1, max: 6, step: 1, unit: 'px', default: 2 },
      { key: 'marker', label: 'Marker % (0 off)', kind: 'number', min: 0, max: 100, step: 1, default: 0 },
    ],
  },
  {
    type: 'graph',
    label: 'Graph',
    w: 4,
    h: 2,
    props: { value: 64, count: 10 },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'count', label: 'Columns', kind: 'number', min: 4, max: 40, step: 1, default: 10 },
    ],
  },
  {
    type: 'compass',
    label: 'Compass',
    w: 2,
    h: 2,
    props: { value: 64, bearing: 45, thickness: RING_THICKNESS },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'bearing', label: 'Bearing', kind: 'number', min: 0, max: 359, step: 1, unit: '°', default: 45 },
      { key: 'thickness', label: 'Thickness', kind: 'number', min: 2, max: 24, step: 1, unit: 'px', default: RING_THICKNESS },
    ],
  },
  {
    type: 'level',
    label: 'Level',
    w: 4,
    h: 1,
    props: { value: 50, size: 18 },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 50 },
      { key: 'size', label: 'Bubble', kind: 'number', min: 8, max: 40, step: 1, unit: '%', default: 18 },
    ],
  },
  {
    type: 'knob',
    label: 'Knob',
    w: 2,
    h: 2,
    props: { value: 64, count: 24, major: 6, thick: 6 },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'count', label: 'Ticks', kind: 'number', min: 8, max: 48, step: 2, default: 24 },
      { key: 'major', label: 'Every', kind: 'number', min: 2, max: 12, step: 1, default: 6 },
      { key: 'thick', label: 'Weight', kind: 'number', min: 2, max: 12, step: 1, unit: 'px', default: 6 },
      /* Off, the knob is a 270° dial; on, its ticks close into one full circle of equal dots. */
      { key: 'dotted', label: 'Dotted ring', kind: 'bool', default: false },
    ],
  },
  {
    type: 'chips',
    label: 'Chips',
    w: 4,
    h: 1,
    props: { value: 64, count: 4, vertical: false },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'count', label: 'Chips', kind: 'number', min: 1, max: 6, step: 1, default: 4 },
      { key: 'vertical', label: 'Vertical', kind: 'bool', default: false },
    ],
  },
  {
    type: 'stepper',
    label: 'Stepper',
    w: 4,
    h: 1,
    props: { value: 64 },
    paint: 'accent',
    fields: [{ key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 }],
  },
  {
    type: 'toggle',
    label: 'Toggle',
    w: 2,
    h: 1,
    props: { on: false },
    paint: 'accent',
    fields: [{ key: 'on', label: 'On', kind: 'bool', default: false }],
  },
  {
    type: 'slider',
    label: 'Slider',
    w: 4,
    h: 1,
    props: { value: 64 },
    paint: 'accent',
    fields: [{ key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 }],
  },
  { type: 'button', label: 'Button', w: 1, h: 1, props: {}, paint: 'paper' },
  {
    type: 'heatmap',
    label: 'Heat map',
    w: 3,
    h: 2,
    props: { value: 64, cols: 8, rows: 4 },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'cols', label: 'Columns', kind: 'number', min: 4, max: 12, step: 1, default: 8 },
      { key: 'rows', label: 'Rows', kind: 'number', min: 2, max: 8, step: 1, default: 4 },
    ],
  },
  {
    type: 'stacked',
    label: 'Stacked bars',
    w: 3,
    h: 2,
    props: { value: 64, count: 5 },
    paint: 'accent',
    fields: [
      { key: 'value', label: 'Reading', kind: 'number', min: 0, max: 100, step: 1, unit: '%', default: 64 },
      { key: 'count', label: 'Bars', kind: 'number', min: 2, max: 8, step: 1, default: 5 },
    ],
  },
]

/**
 * The library entry a type paints from: its own, or the entry that names it as an alias. Undefined for a
 * type the dock does not offer, which the painter treats as the quiet tile.
 */
export function blockTemplate(type: string): CoverBlockTemplate | undefined {
  return BLOCK_LIBRARY.find((entry) => entry.type === type || entry.aliases?.includes(type))
}

/**
 * What a bound gauge paints while its source has no reading: the words' fallback, for a piece that has no words. 0 is
 * off, so a gauge that names no fallback keeps painting the value its own fields carry.
 */
const FALLBACK_VALUE_FIELD: CoverBlockField = {
  key: 'fallbackValue',
  label: 'Fallback % (0 off)',
  kind: 'number',
  min: 0,
  max: 100,
  step: 1,
  default: 0,
}

/** The types whose paint follows a reading, so a fallback value has something to stand in for. */
const GAUGE_TYPES = new Set([
  'ring',
  'gauge',
  'progress',
  'barmeter',
  'graph',
  'compass',
  'level',
  'knob',
  'chips',
  'stepper',
  'slider',
  'heatmap',
  'stacked',
])

/** The contrast floor a piece's words are checked against when it names none: WCAG AA body text. */
export const CONTRAST_FLOOR = 4.5

/** The range a piece's own floor takes: large text's 3:1 up to black on white's 21:1. */
export const CONTRAST_RANGE = { min: 3, max: 21, step: 0.5 } as const

/** Whether a value is a contrast ratio a piece's word can be held to. */
export function isCoverContrast(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= CONTRAST_RANGE.min && value <= CONTRAST_RANGE.max
}

/** P4: the ratio a piece's words must reach against the face behind them; the registry's `a11y.contrast` row. */
const CONTRAST_FIELD: CoverBlockField = {
  key: 'contrast',
  label: 'Contrast floor',
  kind: 'number',
  min: CONTRAST_RANGE.min,
  max: CONTRAST_RANGE.max,
  step: CONTRAST_RANGE.step,
  unit: ':1',
  default: CONTRAST_FLOOR,
}

/** The types that paint words, so a contrast floor has something to hold to it. */
const WORD_TYPES = new Set(['text', 'number'])

/** The controls a piece of this type has: its own fields, its gauge fallback and a word's contrast floor. */
export function blockFields(type: string): readonly CoverBlockField[] {
  const template = blockTemplate(type)
  const fields = template?.fields ?? []
  return [
    ...fields,
    ...(GAUGE_TYPES.has(type) ? [FALLBACK_VALUE_FIELD] : []),
    ...(WORD_TYPES.has(template?.type ?? type) ? [CONTRAST_FIELD] : []),
  ]
}
