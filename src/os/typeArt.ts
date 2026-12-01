/**
 * P8: display type art, one vocabulary for both surfaces.
 *
 * `typography.textArt` was a row with no implementation: the registry promised a typographic-art renderer
 * and nothing in `src/os` painted one. This module is the vocabulary both surfaces read — main's theme
 * document and the cover's face — so a word painted an outline on one screen means the same thing on the
 * other.
 *
 * The paint itself is one pair of rules in `src/styles.css`, keyed off `currentColor`: main's display type
 * carries `data-type-art` on the shell, a render node carries `data-render-text-art`, and both paint with the
 * ink the word already had, so a themed heading and a cover piece wearing its own paint take the same
 * treatment without a second implementation.
 */
import type { TextArt } from './contracts/documents'

/** Every art a word can wear, in the order the editors offer them. */
export const TEXT_ART: readonly TextArt[] = ['fill', 'outline', 'gradient']

/** The art's name, as the editors show it. */
export const TEXT_ART_NAMES: Readonly<Record<TextArt, string>> = {
  fill: 'Fill',
  outline: 'Outline',
  gradient: 'Gradient',
}

/** An art this build paints; anything else is refused rather than carried into a document. */
export function isTextArt(value: unknown): value is TextArt {
  return typeof value === 'string' && (TEXT_ART as readonly string[]).includes(value)
}

/** The art in force: a document that never named one paints the ink it always had. */
export function textArt(value: TextArt | undefined): TextArt {
  return value ?? 'fill'
}
