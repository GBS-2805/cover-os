/**
 * Cover OS design tokens.
 *
 * The prototype declares twelve custom properties and leans on raw hex for
 * everything else (its most repeated literal, `#ECEAE2`, appears 34 times).
 * This module is the single place those values may live: the shell reads them
 * as `--cover-*` custom properties, and a component never carries a colour of
 * its own. That is the same rule the repo already applies through
 * `src/os/contracts/tokens.ts`; registering the cover roles there is a separate,
 * gate-visible step, so nothing here edits the token contract.
 *
 * Values are taken from `_incoming/cover-os/index.html`, not from memory, and
 * the two font stacks name the families the app already bundles.
 */
import { contrastRatio } from '../lib/contrast'

/**
 * The colours the face paints: the prototype's twelve custom properties plus the
 * two literals the face cannot be drawn without (its most-used paper, and the
 * camera glass). A component takes every colour from here, through `--cover-*`.
 */
export const COVER_COLOURS = {
  /** Page and chrome ink: the darkest surface. */
  ink: '#0B0B0C',
  /** Primary text and icon colour on ink surfaces. */
  ui: '#EDEAE4',
  /** The one signal accent. */
  orange: '#FF5C30',
  /** The accent's warm partner, used for emphasis without a second signal. */
  amber: '#FFB59A',
  /** Positive state. */
  mint: '#6FD3A8',
  /** Secondary text. */
  muted: '#9A968C',
  /** Tertiary text and disabled marks. */
  mutedDeep: '#8A867C',
  /** Hairline rules. */
  line: '#232329',
  /** Rules that need to read above a surface. */
  lineStrong: '#2E2E36',
  /** The phone sheet's surface. */
  sheet: '#101013',
  /** The bar behind the canvas. */
  bar: '#111114',
  /** The cover face itself; the 6 × 6 grid is drawn on this. */
  paper: '#ECEAE2',
  /** The camera lens glass, from the prototype's `.cutout` rule. */
  lens: '#070708',
  /** The lens's inner 3 px ring, from the same `.cutout` rule. */
  lensRing: '#1C1C20',
} as const

/**
 * The corner scale. The prototype carries nine radii (10/11/12/14/15/16 px plus
 * three computed and a pill); its own audit asks for four, and the port adopts
 * that scale so every corner has one destination.
 */
export const COVER_RADII = {
  /** Chips, swatches, small controls. */
  small: 8,
  /** Cards, block tiles, list rows. */
  medium: 14,
  /** Sheets and panels. */
  large: 22,
  /** Pills and the dock's circular affordances. */
  pill: 999,
} as const

/**
 * The default corner of a block on the face: the Ink theme's `radius` in the prototype
 * (`THEMES.ink.radius`), which a piece's own `style.radius` overrides. It is not one of
 * the four UI steps above, so it lives beside them instead of inside `COVER_RADII`.
 */
export const COVER_BLOCK_RADIUS = 34

/**
 * Type.

 * The prototype names Inter and Space Mono. The bundle ships Inter
 * (`@fontsource-variable/inter`, imported by `styles.css`) and does not ship
 * Space Mono, but it does ship a committed IBM Plex Mono (`ibm-plex-mono.woff2`,
 * declared with `@font-face` in the same file). So the cover reads the two
 * families the app already loads: Inter for the face's sans text and Plex Mono
 * for its labels. Nothing is downloaded, no `@font-face` is added and no Fonts
 * dependency is introduced to imitate a family the port never needed.
 */
export const COVER_FONTS = {
  sans: "'Inter Variable', ui-sans-serif, system-ui, -apple-system, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace",
} as const

/** Sizes in px that the layout depends on, as opposed to type steps. */
export const COVER_SIZES = {
  /** The phone sheet's expanded height (`--sheet-h`). */
  sheetHeight: 330,
  /** The sheet's resting height: a prototype measure, emitted but not read by any cover surface. */
  sheetPeek: 70,
  /** Face label size in grid units. */
  faceLabelUnits: 22,
  /** Dock slot name size in grid units. */
  dockLabelUnits: 26,
} as const

/** Motion: the prototype's one shared transition, kept short by requirement. */
export const COVER_MOTION = {
  /** Milliseconds for a state change that is not a layout move. */
  fast: 160,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
} as const

export type CoverCssVariables = Record<`--cover-${string}`, string>

/**
 * The tokens as custom properties. `--cover-` namespacing keeps them from
 * colliding with the shell's existing `--ink` / `--line`, which a theme still
 * owns; the wiring step maps each cover role onto the semantic token it
 * replaces once the face actually renders.
 */
export function coverCssVariables(): CoverCssVariables {
  return {
    '--cover-ink': COVER_COLOURS.ink,
    '--cover-ui': COVER_COLOURS.ui,
    '--cover-accent': COVER_COLOURS.orange,
    '--cover-accent-soft': COVER_COLOURS.amber,
    '--cover-positive': COVER_COLOURS.mint,
    '--cover-muted': COVER_COLOURS.muted,
    '--cover-muted-deep': COVER_COLOURS.mutedDeep,
    '--cover-line': COVER_COLOURS.line,
    '--cover-line-strong': COVER_COLOURS.lineStrong,
    '--cover-sheet': COVER_COLOURS.sheet,
    '--cover-bar': COVER_COLOURS.bar,
    '--cover-paper': COVER_COLOURS.paper,
    '--cover-lens': COVER_COLOURS.lens,
    '--cover-lens-ring': COVER_COLOURS.lensRing,

    '--cover-radius-sm': `${COVER_RADII.small}px`,
    '--cover-radius-md': `${COVER_RADII.medium}px`,
    '--cover-radius-lg': `${COVER_RADII.large}px`,
    '--cover-radius-pill': `${COVER_RADII.pill}px`,

    '--cover-sans': COVER_FONTS.sans,
    '--cover-mono': COVER_FONTS.mono,

    '--cover-sheet-height': `${COVER_SIZES.sheetHeight}px`,
    '--cover-sheet-peek': `${COVER_SIZES.sheetPeek}px`,
    '--cover-motion': `${COVER_MOTION.fast}ms ${COVER_MOTION.easing}`,
  }
}

/** Wrap a radius token in a length, for inline style objects. */
export function coverRadius(step: keyof typeof COVER_RADII): string {
  return `${COVER_RADII[step]}px`
}

export interface CoverFaceInk {
  /** The ink as a hex colour, for a solid fill. */
  hex: string
  /** The same ink as `r,g,b`, for the face's low-alpha surfaces. */
  rgb: string
}

/** The dark ink the prototype compares a background against (`18,18,18`). */
const FACE_INK_DARK = '#121212'

/** Ink's quiet channel as `r,g,b`: the paper, which every low-alpha surface on the face is mixed from. */
const QUIET_RGB = '236,234,226'

/**
 * The prototype's `q(a)`: a quiet surface at a low alpha. The ring's track under its arc
 * is the one it still needs.
 */
export function coverQuiet(alpha: number): string {
  return `rgba(${QUIET_RGB},${alpha})`
}

/**
 * The ink the face draws on its own background — the prototype's `faceInk()`:
 * compare the background against the dark ink and against the paper, and keep
 * whichever clears more of the two. A face is a colour the user picked, so the
 * ink has to be resolved from that colour instead of assumed.
 */
export function coverFaceInk(bg: string): CoverFaceInk {
  const againstDark = contrastRatio(bg, FACE_INK_DARK) ?? 0
  const againstPaper = contrastRatio(bg, COVER_COLOURS.paper) ?? 0
  return againstDark >= againstPaper
    ? { hex: FACE_INK_DARK, rgb: '18,18,18' }
    : { hex: COVER_COLOURS.paper, rgb: QUIET_RGB }
}
