/**
 * P4: the cover's critique pass — the one renderer the `authoring.critique` row was waiting for.
 *
 * A critique is a document, not a verdict: every piece that paints words is measured against the contrast floor it
 * carries, and each piece that misses becomes a finding. Running it again replaces the document; a face with no
 * words is a clean critique with nothing checked, not an invented pass.
 */
import { contrastRatio } from '../lib/contrast'
import { blockRect } from './geometry'
import { CONTRAST_FLOOR, isCoverContrast } from './library'
import { coverFaceColourAt, coverPaintColour } from './render'
import { coverTheme } from './themes'
import type { CoverDoc } from './storage'

export type CoverCritiqueFinding = {
  /** The piece the finding is about. */
  piece: string
  /** What missed and by how much, in words the panel can show as it is. */
  detail: string
}

/** What the editor stores after a pass: how many pieces were checked and what missed. */
export type CoverCritiqueDoc = {
  v: 1
  checked: number
  findings: readonly CoverCritiqueFinding[]
}

/** The critique of a face with no words: nothing checked, nothing found. Shared so a read is one stable value. */
export const EMPTY_CRITIQUE: CoverCritiqueDoc = Object.freeze({
  v: 1 as const,
  checked: 0,
  findings: Object.freeze([]) as readonly CoverCritiqueFinding[],
})

const isBag = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether a value is a critique document this build can store and show. */
export function isCoverCritique(value: unknown): value is CoverCritiqueDoc {
  if (!isBag(value)) return false
  if (value.v !== 1) return false
  if (typeof value.checked !== 'number' || !Number.isInteger(value.checked) || value.checked < 0) return false
  if (!Array.isArray(value.findings)) return false
  return value.findings.every(
    (entry) => isBag(entry) && typeof entry.piece === 'string' && typeof entry.detail === 'string',
  )
}

/**
 * A finding's sentence as the panel shows it.
 *
 * A critique stored before this shape dropped the piece id still opens with `<piece> paints its words at `, and the
 * panel already names the piece beside the sentence. The legacy prefix is removed on the way out rather than the
 * stored document being rewritten, so an old critique reads cleanly and a new one reads the same.
 */
export function coverFindingSentence(finding: CoverCritiqueFinding): string {
  const legacy = `${finding.piece} paints its words at `
  return finding.detail.startsWith(legacy) ? finding.detail.slice(legacy.length) : finding.detail
}

/**
 * Measure every piece that paints words: its ink against the face colour behind it, against the floor the piece
 * carries. A piece with no paint, no words or an unreadable colour is not measured rather than guessed at.
 */
export function critiqueCover(doc: CoverDoc): CoverCritiqueDoc {
  const theme = coverTheme(doc.theme)
  const findings: CoverCritiqueFinding[] = []
  let checked = 0
  for (const block of doc.blocks) {
    const words = block.props.text
    if (typeof words !== 'string' || !words.trim()) continue
    const ink = coverPaintColour(block.paint, theme)
    if (!ink || ink === 'transparent') continue
    const behind = coverFaceColourAt(doc, blockRect(block.col, block.row, block.w, block.h), theme)
    const ratio = contrastRatio(ink, behind)
    if (ratio == null) continue
    checked += 1
    const floor = isCoverContrast(block.props.contrast) ? block.props.contrast : CONTRAST_FLOOR
    if (ratio + 1e-9 < floor) {
      findings.push({
        piece: block.id,
        detail: `${ratio.toFixed(2)}:1 against ${behind}, below its ${floor}:1 floor`,
      })
    }
  }
  return { v: 1, checked, findings }
}
