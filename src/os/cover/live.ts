/**
 * The cover face's live data: five sources, the fit rule, and the arithmetic that turns a source
 * into the value a piece paints.
 *
 * The table is the prototype's own `SOURCES` (`_incoming/cover-os/index.html`, b87, line ~1544):
 * each source names the block types it can drive (`can`), how it reads into words (`read`) and,
 * for bars and dials, the raw number behind the reading (`raw`). The editor lists a source only
 * when `can` holds the selected piece's type — the brief's rule is never to offer a piece
 * something it cannot show — and the document validator applies the same rule on the way in.
 *
 * Everything here is pure and takes the input it needs (`LiveInput`), so a gate can pin `8:05`,
 * `SAT 28 NOV` and `50%` instead of racing a clock. The tick itself lives in `useLive.ts`; the
 * painter reads whatever this module last returned and never calls `Date` on its own.
 */
import type { CoverBlockDoc, CoverDoc } from './storage'

export const COVER_SOURCE_IDS = ['time', 'date', 'steps', 'battery', 'goal'] as const

export type CoverSourceId = (typeof COVER_SOURCE_IDS)[number]

/** What a source is read against: the wall clock, a step count and a battery level from 0 to 1. */
export interface LiveInput {
  now: Date
  steps: number
  battery: number
}

/**
 * `text` sources read into words, `percent` ones into a 0–100 number, `both` into either — a
 * battery reads `78%` on a text piece and fills a ring to 78.
 */
export type CoverSourceKind = 'text' | 'percent' | 'both'

export interface CoverSource {
  id: CoverSourceId
  name: string
  kind: CoverSourceKind
  /** The block types this source fits, verbatim from the prototype. */
  can: readonly string[]
  /** The default ceiling: the reading that counts as 100 % for a bar or a dial. */
  of?: number
  /** The reading as words; `of` is the piece's own Full at, so a goal reads its own percentage. */
  read(input: LiveInput, of: number): string
  /** The number behind the reading, before `of` turns it into a percentage. */
  raw?(input: LiveInput): number
}

/** The prototype's default step goal, and the ceiling its steps and goal readings use. */
export const STEP_GOAL = 8000

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const

const clampPercent = (value: number): number => Math.max(0, Math.min(100, value))

/** The five sources the prototype ships, in its own order. */
export const COVER_SOURCES: readonly CoverSource[] = [
  {
    id: 'time',
    name: 'Time',
    kind: 'text',
    can: ['text', 'dots', 'number', 'clock', 'seven', 'marquee'],
    // 12-hour, no meridiem: the prototype's `(hours % 12 || 12) + ':' + minutes`.
    read: ({ now }) => `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`,
  },
  {
    id: 'date',
    name: 'Date',
    kind: 'text',
    can: ['text', 'marquee'],
    read: ({ now }) => `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`,
  },
  {
    id: 'steps',
    name: 'Steps',
    kind: 'both',
    can: [
      'text', 'dots', 'number', 'seven', 'progress', 'gauge', 'graph', 'compass',
      'level', 'barmeter', 'button', 'toggle', 'slider', 'stepper', 'chips', 'knob',
      'heatmap', 'stacked',
    ],
    of: STEP_GOAL,
    read: ({ steps }) => steps.toLocaleString('en-US'),
    raw: ({ steps }) => steps,
  },
  {
    id: 'battery',
    name: 'Battery',
    kind: 'both',
    can: [
      'text', 'ring', 'number', 'seven', 'progress', 'gauge', 'graph', 'compass',
      'level', 'barmeter', 'button', 'toggle', 'slider', 'stepper', 'chips', 'knob',
      'heatmap', 'stacked',
    ],
    of: 100,
    read: ({ battery }) => `${Math.round(battery * 100)}%`,
    raw: ({ battery }) => battery * 100,
  },
  {
    id: 'goal',
    name: 'Goal %',
    kind: 'percent',
    can: [
      'ring', 'number', 'seven', 'progress', 'gauge', 'graph', 'compass', 'level',
      'barmeter', 'pagedots', 'button', 'toggle', 'slider', 'stepper', 'chips', 'knob',
      'heatmap', 'stacked',
    ],
    of: STEP_GOAL,
    read: ({ steps }, of) => String(Math.round(clampPercent((steps / of) * 100))),
    raw: ({ steps }) => steps,
  },
]

/** A source by id, or undefined for a name this build does not carry. */
export function sourceById(id: string): CoverSource | undefined {
  return COVER_SOURCES.find((source) => source.id === id)
}

/** True for a value the face can bind to. */
export function isCoverSourceId(value: unknown): value is CoverSourceId {
  return typeof value === 'string' && (COVER_SOURCE_IDS as readonly string[]).includes(value)
}

/**
 * The sources the editor may offer for a piece type: the fit rule, in one place.
 *
 * A prototype type this build does not paint yet still gets its list — the table is the
 * prototype's, so a `progress` piece added later needs no edit here.
 */
export function sourcesFor(type: string): readonly CoverSource[] {
  return COVER_SOURCES.filter((source) => source.can.includes(type))
}

/** The ceiling a piece's percentage is measured against: its own `fullAt`, or the source's default. */
export function fullAtFor(block: CoverBlockDoc): number {
  if (typeof block.fullAt === 'number' && Number.isFinite(block.fullAt) && block.fullAt > 0) return block.fullAt
  const source = block.bind ? sourceById(block.bind) : undefined
  return source?.of ?? 100
}

/** The words a bound piece paints, or null when it is not bound to a source this build carries. */
export function liveText(block: CoverBlockDoc, input: LiveInput): string | null {
  const source = block.bind ? sourceById(block.bind) : undefined
  if (!source) return null
  return source.read(input, fullAtFor(block))
}

/** The 0–100 value a bound piece fills to, or null for a text-only source. */
export function livePercent(block: CoverBlockDoc, input: LiveInput): number | null {
  const source = block.bind ? sourceById(block.bind) : undefined
  if (!source?.raw) return null
  const of = fullAtFor(block)
  if (of <= 0) return null
  const raw = source.raw(input)
  if (!Number.isFinite(raw)) return null
  return clampPercent((raw / of) * 100)
}

/** One block's live values: its reading in words and, when the source has one, its percentage. */
export interface CoverBlockLive {
  text?: string
  percent?: number
}

/** Values keyed by block id — what the painter takes, so it never has to read a clock itself. */
export type CoverLive = Readonly<Record<string, CoverBlockLive>>

/**
 * Every live value a document needs for one instant.
 *
 * A `clock` reads the wall time even when nothing is bound to it, which is the prototype's own
 * rule; everything else contributes only when it carries a bind this build can paint.
 */
export function coverLive(doc: CoverDoc, input: LiveInput): CoverLive {
  const values: Record<string, CoverBlockLive> = {}
  const time = sourceById('time')
  for (const block of doc.blocks) {
    const source = block.bind ? sourceById(block.bind) : undefined
    if (!source) {
      if (block.type === 'clock' && time) values[block.id] = { text: time.read(input, 0) }
      continue
    }
    const percent = livePercent(block, input)
    values[block.id] = {
      text: source.read(input, fullAtFor(block)),
      ...(percent === null ? {} : { percent }),
    }
  }
  return values
}
