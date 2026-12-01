/**
 * The themes a cover face can wear.
 *
 * A theme is a palette and a surface, never a layout: it names the face's own colour, what the `paper` and
 * `accent` paint tokens resolve to, the ink the face mixes its faint tracks from, the block corner it starts a
 * piece with, and the depth a filled piece takes when its paint names none. The editor's own chrome stays dark
 * in every theme, so this module is read by the painter and the Face tab only (`tokens.ts` still owns that
 * chrome's colours).
 *
 * Clay is the brief's second theme (`docs/agents/cover-os.md`), with the prototype's own numbers: soft light
 * grey `#E2E2E0`, charcoal `paper` for its pieces and text, brick `accent`, raised and pressed surfaces, and a
 * soft top light while the face still wears the theme's own background.
 *
 * A palette is written for its own face, but the face can be repainted on its own (`setCoverBg`), so the painter
 * resolves the theme's ink against the background actually worn: `coverThemeOn` keeps a theme's corner and depth and
 * flips its paper, quiet mix and accent to whichever face they read on.
 */
import { contrastRatio } from '../lib/contrast'
import type { CoverDepth } from './storage'

/** The themes this build carries. Paper, Sea and Bloom are later steps. */
export const COVER_THEME_IDS = ['ink', 'clay'] as const
export type CoverThemeId = (typeof COVER_THEME_IDS)[number]

export interface CoverTheme {
  id: CoverThemeId
  name: string
  /** The face's own colour when this theme is picked. */
  face: string
  /** What the `paper` paint token resolves to. */
  paper: string
  /** What the `accent` paint token resolves to. */
  accent: string
  /** The ink every faint track and low-alpha on-face surface is mixed from, as `r,g,b`. */
  quiet: string
  /** The corner a piece starts with, before its own `radius`. */
  radius: number
  /** The light the face carries while its background is still the theme's own, if any. */
  wash?: string
  /** The surface a filled piece takes when its paint names no depth. */
  depth: CoverDepth
}

export const COVER_THEMES: Readonly<Record<CoverThemeId, CoverTheme>> = {
  ink: {
    id: 'ink',
    name: 'Ink',
    face: '#121212',
    paper: '#ECEAE2',
    accent: '#FF5C30',
    /* The face is dark, so its quiet channel is the paper. */
    quiet: '236,234,226',
    radius: 34,
    depth: 'flat',
  },
  clay: {
    id: 'clay',
    name: 'Clay',
    face: '#E2E2E0',
    /* Charcoal, not the face's grey: `paper` is the theme's foreground, which is why text painted it reads. */
    paper: '#3A3A3C',
    accent: '#B83418',
    /* The face is light, so its quiet channel is the charcoal. */
    quiet: '58,58,60',
    radius: 26,
    wash: 'radial-gradient(130% 76% at 50% -12%, rgba(255,255,255,.62) 0%, rgba(226,226,224,0) 72%)',
    depth: 'raised',
  },
}

/** A theme id the build carries. */
export function isCoverThemeId(value: unknown): value is CoverThemeId {
  return typeof value === 'string' && (COVER_THEME_IDS as readonly string[]).includes(value)
}

/** The theme a document wears; a document without one, or with one this build dropped, wears Ink. */
export function coverTheme(id: CoverThemeId | undefined): CoverTheme {
  return id === 'clay' ? COVER_THEMES.clay : COVER_THEMES.ink
}

/** A faint surface of the theme's ink, the way the painter writes a ring's track. */
export function coverQuietOn(theme: CoverTheme, alpha: number): string {
  return `rgba(${theme.quiet},${alpha})`
}

/** How visible a colour is on a face: its WCAG contrast, or 0 when it cannot be parsed. */
const readableOn = (face: string, colour: string): number => contrastRatio(face, colour) ?? 0

/**
 * A theme's ink resolved against every colour a surface actually paints.
 *
 * A theme's palette is written for its own face — Clay inks charcoal on soft grey, Ink inks paper on near-black —
 * so painting one theme's tokens onto the other's background hides them: charcoal pieces on `#121212`, or paper
 * pieces on `#E2E2E0`. The ink channels therefore take whichever carried theme reads best on the real surface,
 * while the surface stays the theme's: its face colour, corner, radius, depth and wash are the theme's identity,
 * and its inks belong to whatever it is drawn on.
 *
 * The surface can be more than one colour: a gradient fill sweeps between stops, and the ink has to serve all of
 * them. The winner is the carried theme whose **worst** stop reads best, so no stop is picked first and the rest
 * left without a word. On its own background a theme resolves to itself, so nothing a face already paints moves.
 */
export function coverThemeOnStops(theme: CoverTheme, stops: readonly string[]): CoverTheme {
  const carried = COVER_THEME_IDS.map((id) => COVER_THEMES[id])
  const worstOn =
    (inkOf: (entry: CoverTheme) => string) =>
    (entry: CoverTheme): number =>
      stops.reduce((worst, stop) => Math.min(worst, readableOn(stop, inkOf(entry))), stops.length ? Number.POSITIVE_INFINITY : 1)
  const readsBest = (inkOf: (entry: CoverTheme) => string): CoverTheme =>
    carried.reduce((winner, entry) => (worstOn(inkOf)(entry) > worstOn(inkOf)(winner) ? entry : winner))
  const paper = readsBest((entry) => entry.paper)
  const accent = readsBest((entry) => entry.accent)
  return paper === theme && accent === theme ? theme : { ...theme, paper: paper.paper, quiet: paper.quiet, accent: accent.accent }
}

/** A theme's ink resolved against one colour: the single-stop case of `coverThemeOnStops`. */
export function coverThemeOn(theme: CoverTheme, face: string): CoverTheme {
  return coverThemeOnStops(theme, [face])
}

/** A theme's quiet channel as a hex colour, for a caller that has to composite it onto another colour. */
export function coverQuietHex(theme: CoverTheme): string {
  const channels = theme.quiet.split(',').map((part) => Number(part.trim()))
  if (channels.length !== 3 || channels.some((value) => !Number.isFinite(value))) return theme.paper
  return `#${channels
    .map((value) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0'))
    .join('')}`
}
