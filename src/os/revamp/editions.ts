/**
 * Lumen Editions: complete art directions, not colour swaps.
 *
 * Folio is the default Home document. An edition stays local to the editorial
 * surface and deliberately does not write the legacy theme store.
 */
import type { CSSProperties } from 'react'

import { LOOK_GRID, type SurfaceLook } from './look'
import type { PatternId } from './patterns'

export type EditionFont = 'instrument-serif' | 'fraunces' | 'space-grotesk'
export type EditionSans = 'space-grotesk' | 'ibm-plex-mono'
export type EditionIcons = 'line' | 'mono' | 'pixel'
export type EditionHero = 'editorial' | 'instrument' | 'poster'

export interface EditionPalette {
  bg: string
  surface: string
  ink: string
  muted: string
  line: string
  accent: string
  accentAlt: string
}

export interface RevampEdition {
  id: string
  name: string
  detail: string
  mode: 'dark' | 'light'
  palette: EditionPalette
  display: EditionFont
  sans: EditionSans
  icons: EditionIcons
  hero: EditionHero
  pattern: PatternId
  evolve: number
  seed: number
  density: 'airy' | 'compact'
  radius: number
  labels: 'sentence' | 'upper'
  guest?: string
}

export interface GuestArtwork {
  id: string
  title: string
  artist: string
  sourceLabel: string
  license: string
  licenseLabel: string
  assetId: string
  publicRelease: 'approved' | 'pending'
  credit: string
  note: string
}

/**
 * The launch guest slot is intentionally a fixed, public-domain print. It is
 * not a Book of Shapes pattern and no Book of Shapes source is bundled. The
 * pending entry documents the future slot without making a permission claim.
 */
export const GUEST_ARTWORKS: readonly GuestArtwork[] = [
  {
    id: 'great-wave',
    title: 'The Great Wave off Kanagawa',
    artist: 'Katsushika Hokusai',
    sourceLabel: 'Woodblock print, public domain',
    license: 'Public domain',
    licenseLabel: 'Public domain',
    assetId: 'wall-great-wave',
    publicRelease: 'approved',
    credit: 'Guest artwork — The Great Wave off Kanagawa, Katsushika Hokusai. Public domain.',
    note: 'A fixed print. Crop and dim may change; the artwork itself is not editable or exportable.',
  },
  {
    id: 'guest-pending',
    title: 'Guest slot',
    artist: 'Pending permission',
    sourceLabel: 'External pattern study',
    license: 'Not bundled',
    licenseLabel: 'Not bundled',
    assetId: '',
    publicRelease: 'pending',
    credit: 'No external pattern artwork is bundled in this build.',
    note: 'Reserved for a future licensed guest artwork. Original Lumen patterns remain the editable system.',
  },
]

export const VISIBLE_GUEST = GUEST_ARTWORKS.filter((guest) => guest.publicRelease === 'approved' && guest.assetId)

const NOCTURNE: RevampEdition = {
  id: 'nocturne',
  name: 'Nocturne',
  detail: 'Graphite, ivory and muted brass. An editorial cover for the evening.',
  mode: 'dark',
  palette: {
    bg: '#0b0c10',
    surface: '#15161b',
    ink: '#f3efe6',
    muted: '#a7a199',
    line: 'rgba(243, 239, 230, 0.17)',
    accent: '#c9a86a',
    accentAlt: '#8d7350',
  },
  display: 'instrument-serif',
  sans: 'space-grotesk',
  icons: 'line',
  hero: 'editorial',
  pattern: 'loom',
  evolve: 46,
  seed: 17,
  density: 'airy',
  radius: 2,
  labels: 'sentence',
}

export const REVAMP_EDITIONS: readonly RevampEdition[] = [
  NOCTURNE,
  {
    id: 'folio',
    name: 'Folio',
    detail: 'Warm paper, ink, signal orange and a cobalt rule. The launcher as a working page.',
    mode: 'light',
    palette: {
      bg: '#f2efe6',
      surface: '#faf8f1',
      ink: '#11120f',
      muted: '#56574e',
      line: 'rgba(17, 18, 15, 0.25)',
      accent: '#f04b18',
      accentAlt: '#173ef2',
    },
    display: 'fraunces',
    sans: 'space-grotesk',
    icons: 'line',
    hero: 'editorial',
    pattern: 'strata',
    evolve: 16,
    seed: 29,
    density: 'airy',
    radius: 0,
    labels: 'sentence',
  },
  {
    id: 'signal',
    name: 'Signal',
    detail: 'Black field, lime signal, tight geometry. Built for the glance.',
    mode: 'dark',
    palette: {
      bg: '#080a07',
      surface: '#11150e',
      ink: '#f2f6e8',
      muted: '#9da88f',
      line: 'rgba(220, 255, 160, 0.17)',
      accent: '#c9f25a',
      accentAlt: '#5ae0a8',
    },
    display: 'space-grotesk',
    sans: 'space-grotesk',
    icons: 'pixel',
    hero: 'poster',
    pattern: 'field',
    evolve: 64,
    seed: 41,
    density: 'compact',
    radius: 0,
    labels: 'upper',
  },
  {
    id: 'terracotta',
    name: 'Terracotta',
    detail: 'Clay, chalk and a slow ring. Warm without becoming soft.',
    mode: 'light',
    palette: {
      bg: '#ead8c5',
      surface: '#f6e9d8',
      ink: '#2a1d16',
      muted: '#6f5646',
      line: 'rgba(42, 29, 22, 0.18)',
      accent: '#a64b2a',
      accentAlt: '#d59a5b',
    },
    display: 'fraunces',
    sans: 'space-grotesk',
    icons: 'line',
    hero: 'instrument',
    pattern: 'ripple',
    evolve: 38,
    seed: 53,
    density: 'airy',
    radius: 4,
    labels: 'sentence',
  },
  {
    id: 'tidal',
    name: 'Tidal',
    detail: 'Deep water, pale copper and a moving line. Quietly technical.',
    mode: 'dark',
    palette: {
      bg: '#08131d',
      surface: '#0f202c',
      ink: '#e9f1f3',
      muted: '#8fa8b0',
      line: 'rgba(180, 220, 230, 0.17)',
      accent: '#7fb6c9',
      accentAlt: '#4e7f98',
    },
    display: 'instrument-serif',
    sans: 'space-grotesk',
    icons: 'mono',
    hero: 'instrument',
    pattern: 'current',
    evolve: 42,
    seed: 67,
    density: 'airy',
    radius: 2,
    labels: 'sentence',
  },
  {
    id: 'bloom',
    name: 'Bloom',
    detail: 'Plum, rose and a seeded flower. One expressive edition, not the default.',
    mode: 'dark',
    palette: {
      bg: '#181116',
      surface: '#241a21',
      ink: '#f6e9ee',
      muted: '#b59aa5',
      line: 'rgba(246, 233, 238, 0.15)',
      accent: '#d7a0b5',
      accentAlt: '#b96e8b',
    },
    display: 'instrument-serif',
    sans: 'space-grotesk',
    icons: 'line',
    hero: 'instrument',
    pattern: 'flora',
    evolve: 52,
    seed: 79,
    density: 'airy',
    radius: 6,
    labels: 'sentence',
  },
]

export function editionById(id: string): RevampEdition | undefined {
  return REVAMP_EDITIONS.find((edition) => edition.id === id)
}

export function cloneEdition(edition: RevampEdition): RevampEdition {
  return {
    ...edition,
    palette: { ...edition.palette },
  }
}

/**
 * The shell's CSS variables. The edition supplies the art direction; when the
 * surface has been customized, its look document supplies the same tokens
 * instead, so the controls and the shell read one source of truth.
 */
export function editionStyle(edition: RevampEdition, look?: SurfaceLook | null): CSSProperties {
  const palette = look?.palette ?? edition.palette
  return {
    '--rv-bg': palette.bg,
    '--rv-surface': palette.surface,
    '--rv-ink': palette.ink,
    '--rv-muted': palette.muted,
    '--rv-line': palette.line,
    '--rv-accent': palette.accent,
    '--rv-accent-2': palette.accentAlt,
    '--rv-display': `var(--font-${look?.families.display ?? edition.display})`,
    '--rv-sans': `var(--font-${look?.families.sans ?? edition.sans})`,
    '--rv-text-scale': String(look?.scale ?? 1),
    '--rv-radius': `${edition.radius}px`,
    '--rv-gap': edition.density === 'compact' ? '10px' : '18px',
    '--rv-pattern-opacity': edition.mode === 'light' ? '0.32' : '0.4',
    '--ed-app-cols': String(look?.grid?.columns ?? LOOK_GRID.columns),
    '--ed-app-gap': `${look?.grid?.gap ?? LOOK_GRID.gap}px`,
  } as CSSProperties
}

export function guestById(id: string): GuestArtwork | undefined {
  return GUEST_ARTWORKS.find((guest) => guest.id === id)
}
