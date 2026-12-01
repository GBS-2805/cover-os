/**
 * Typed access to the committed, offline asset shelf.
 *
 * Presets and the wallpaper picker refer to these ids; the manifest is the
 * provenance record, while these imports are what Vite bundles into the app.
 * There is deliberately no fetch, CDN URL or `new URL(remote)` here.
 */
import frauncesUrl from '../../assets/library/fonts/fraunces.woff2'
import ibmPlexMonoUrl from '../../assets/library/fonts/ibm-plex-mono.woff2'
import instrumentSerifUrl from '../../assets/library/fonts/instrument-serif.woff2'
import spaceGroteskUrl from '../../assets/library/fonts/space-grotesk.woff2'

import blueMarbleCover from '../../assets/library/walls/blue-marble-cover.avif'
import blueMarbleInner from '../../assets/library/walls/blue-marble-inner.avif'
import blueMarbleThumb from '../../assets/library/walls/blue-marble-thumb.webp'
import earthriseCover from '../../assets/library/walls/earthrise-cover.avif'
import earthriseInner from '../../assets/library/walls/earthrise-inner.avif'
import earthriseThumb from '../../assets/library/walls/earthrise-thumb.webp'
import greatWaveCover from '../../assets/library/walls/great-wave-cover.avif'
import greatWaveInner from '../../assets/library/walls/great-wave-inner.avif'
import greatWaveThumb from '../../assets/library/walls/great-wave-thumb.webp'
import impressionCover from '../../assets/library/walls/impression-sunrise-cover.avif'
import impressionInner from '../../assets/library/walls/impression-sunrise-inner.avif'
import impressionThumb from '../../assets/library/walls/impression-sunrise-thumb.webp'
import starryNightCover from '../../assets/library/walls/starry-night-cover.avif'
import starryNightInner from '../../assets/library/walls/starry-night-inner.avif'
import starryNightThumb from '../../assets/library/walls/starry-night-thumb.webp'
import wandererCover from '../../assets/library/walls/wanderer-cover.avif'
import wandererInner from '../../assets/library/walls/wanderer-inner.avif'
import wandererThumb from '../../assets/library/walls/wanderer-thumb.webp'

import concentricUrl from '../../assets/library/patterns/concentric.svg'
import diagonalUrl from '../../assets/library/patterns/diagonal.svg'
import dotMatrixUrl from '../../assets/library/patterns/dot-matrix.svg'
import halftoneUrl from '../../assets/library/patterns/halftone.svg'
import indexLinesUrl from '../../assets/library/patterns/index-lines.svg'
import ruleGridUrl from '../../assets/library/patterns/rule-grid.svg'

export interface ShelfFont {
  id: string
  name: string
  family: string
  cssFamily: string
  src: string
  weight: string
  style: 'normal'
}

export interface ShelfWallpaper {
  id: string
  name: string
  kind: 'wallpaper'
  cover: string
  inner: string
  thumb: string
}

export interface ShelfPattern {
  id: string
  name: string
  kind: 'pattern'
  src: string
}

export type ShelfImage = ShelfWallpaper | ShelfPattern

export const SHELF_FONTS: Record<string, ShelfFont> = {
  fraunces: {
    id: 'font-fraunces',
    name: 'Fraunces',
    family: 'Fraunces',
    cssFamily: 'fraunces',
    src: frauncesUrl,
    weight: '100 900',
    style: 'normal',
  },
  'instrument-serif': {
    id: 'font-instrument-serif',
    name: 'Instrument Serif',
    family: 'Instrument Serif',
    cssFamily: 'instrument-serif',
    src: instrumentSerifUrl,
    weight: '400',
    style: 'normal',
  },
  'space-grotesk': {
    id: 'font-space-grotesk',
    name: 'Space Grotesk',
    family: 'Space Grotesk',
    cssFamily: 'space-grotesk',
    src: spaceGroteskUrl,
    weight: '300 700',
    style: 'normal',
  },
  'ibm-plex-mono': {
    id: 'font-ibm-plex-mono',
    name: 'IBM Plex Mono',
    family: 'IBM Plex Mono',
    cssFamily: 'ibm-plex-mono',
    src: ibmPlexMonoUrl,
    weight: '400',
    style: 'normal',
  },
}

/** CSS families used by ThemeDoc.type.families; the stylesheet defines each var. */
export const SHELF_FONT_FAMILIES = {
  fraunces: 'fraunces',
  'instrument-serif': 'instrument-serif',
  'space-grotesk': 'space-grotesk',
  'ibm-plex-mono': 'ibm-plex-mono',
} as const

export const SHELF_WALLPAPERS: Record<string, ShelfWallpaper> = {
  'wall-great-wave': {
    id: 'wall-great-wave',
    name: 'Great Wave',
    kind: 'wallpaper',
    cover: greatWaveCover,
    inner: greatWaveInner,
    thumb: greatWaveThumb,
  },
  'wall-wanderer': {
    id: 'wall-wanderer',
    name: 'Wanderer',
    kind: 'wallpaper',
    cover: wandererCover,
    inner: wandererInner,
    thumb: wandererThumb,
  },
  'wall-earthrise': {
    id: 'wall-earthrise',
    name: 'Earthrise',
    kind: 'wallpaper',
    cover: earthriseCover,
    inner: earthriseInner,
    thumb: earthriseThumb,
  },
  'wall-blue-marble': {
    id: 'wall-blue-marble',
    name: 'Blue Marble',
    kind: 'wallpaper',
    cover: blueMarbleCover,
    inner: blueMarbleInner,
    thumb: blueMarbleThumb,
  },
  'wall-impression-sunrise': {
    id: 'wall-impression-sunrise',
    name: 'Impression',
    kind: 'wallpaper',
    cover: impressionCover,
    inner: impressionInner,
    thumb: impressionThumb,
  },
  'wall-starry-night': {
    id: 'wall-starry-night',
    name: 'Starry Night',
    kind: 'wallpaper',
    cover: starryNightCover,
    inner: starryNightInner,
    thumb: starryNightThumb,
  },
}

export const SHELF_PATTERNS: Record<string, ShelfPattern> = {
  'pattern-rule-grid': {
    id: 'pattern-rule-grid',
    name: 'Rule Grid',
    kind: 'pattern',
    src: ruleGridUrl,
  },
  'pattern-dot-matrix': {
    id: 'pattern-dot-matrix',
    name: 'Dot Matrix',
    kind: 'pattern',
    src: dotMatrixUrl,
  },
  'pattern-halftone': {
    id: 'pattern-halftone',
    name: 'Halftone',
    kind: 'pattern',
    src: halftoneUrl,
  },
  'pattern-diagonal': {
    id: 'pattern-diagonal',
    name: 'Diagonal',
    kind: 'pattern',
    src: diagonalUrl,
  },
  'pattern-concentric': {
    id: 'pattern-concentric',
    name: 'Concentric',
    kind: 'pattern',
    src: concentricUrl,
  },
  'pattern-index-lines': {
    id: 'pattern-index-lines',
    name: 'Index Lines',
    kind: 'pattern',
    src: indexLinesUrl,
  },
}

export const SHELF_WALLPAPER_LIST: readonly ShelfWallpaper[] = Object.values(SHELF_WALLPAPERS)
export const SHELF_IMAGE_LIST: readonly ShelfImage[] = [...Object.values(SHELF_WALLPAPERS), ...Object.values(SHELF_PATTERNS)]

export function shelfImage(id: string): ShelfImage | undefined {
  return SHELF_WALLPAPERS[id] ?? SHELF_PATTERNS[id]
}

export function shelfFont(id: string): ShelfFont | undefined {
  return SHELF_FONTS[id]
}
