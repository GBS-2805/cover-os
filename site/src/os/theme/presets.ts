/**
 * Presets as complete ThemeDoc v2 documents.
 *
 * A preset is a document, not a bag of Settings fields: applying one goes
 * through the same store write as any other edit, so the legacy settings mirror
 * and the persistence path cannot diverge from a hand edit. The six that shipped
 * before keep their names and accents; Archive, Signal and Catalogue add
 * different art directions rather than more accent swaps. Blue Marble and
 * Terracotta join the consumer gallery with their own wallpaper and type
 * pairings.
 */
import { SHELF_FONT_FAMILIES } from '../assets/registry'
import type { ThemeDoc } from '../contracts/documents'
import { themeDefaults } from '../schema/theme'
import type { CornerStyle, IconStyle, ThemeMode, UiFont } from '../types'
import { radiiFor } from './migrate'

export interface ThemePresetDoc {
  id: string
  name: string
  detail: string
  doc: ThemeDoc
}

interface PresetSeed {
  id: string
  name: string
  detail: string
  mode: ThemeMode
  accent: string
  accent2: string
  wallpaper: string
  wallDim: number
  font: UiFont
  families?: { sans: string; display: string; mono: string }
  corner: CornerStyle
  icon: IconStyle
  gridGap?: number
  ruleOpacity?: number
  tracking?: number
  uppercaseLabels?: boolean
}

function preset(seed: PresetSeed): ThemePresetDoc {
  const doc = themeDefaults(seed.mode)
  doc.color.accent = seed.accent
  doc.color.accentAlt = seed.accent2
  doc.wallpaper = { id: seed.wallpaper, dim: seed.wallDim, grain: 0 }
  doc.type.families.sans = seed.font
  if (seed.families) doc.type.families = seed.families
  doc.type.tracking = seed.tracking ?? doc.type.tracking
  doc.type.uppercaseLabels = seed.uppercaseLabels ?? false
  doc.geometry.corner = seed.corner
  doc.geometry.radii = radiiFor(seed.corner)
  doc.geometry.ruleOpacity = seed.ruleOpacity ?? doc.geometry.ruleOpacity
  doc.icons = seed.icon
  doc.density = (seed.gridGap ?? 12) <= 9 ? 'compact' : 'airy'
  doc.spacing.gutter = seed.gridGap ?? 12
  doc.principles.grid.gutter = doc.spacing.gutter
  doc.principles.contrast = seed.mode === 'light' ? 'standard' : 'standard'
  return { id: seed.id, name: seed.name, detail: seed.detail, doc }
}

export const THEME_PRESET_DOCS: ThemePresetDoc[] = [
  // The first eight are the consumer gallery; the remaining three are Studio
  // explorations that are available in the full editor.
  preset({
    id: 'mono',
    name: 'Mono',
    detail: 'Graphite surfaces, white signal, no colour',
    mode: 'dark',
    accent: '#EDEDED',
    accent2: '#9C9C9C',
    wallpaper: 'pattern-rule-grid',
    wallDim: 12,
    font: 'mono',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES.fraunces,
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'square',
    icon: 'pixel',
  }),
  preset({
    id: 'abyss',
    name: 'Abyss Pixel',
    detail: 'Deep teal, cyan glow, pixel icons',
    mode: 'dark',
    accent: '#78B7FF',
    accent2: '#7FF2D0',
    wallpaper: 'abyss',
    wallDim: 10,
    font: 'mono',
    corner: 'square',
    icon: 'pixel',
  }),
  preset({
    id: 'bloom',
    name: 'Bloom Glass',
    detail: 'Violet bloom, soft glass, rounded icons',
    mode: 'dark',
    accent: '#8B7BFF',
    accent2: '#FF7BC4',
    wallpaper: 'bloom',
    wallDim: 24,
    font: 'display',
    corner: 'round',
    icon: 'soft',
  }),
  preset({
    id: 'ember',
    name: 'Ember Dusk',
    detail: 'Warm sunset, coral light, editorial type',
    mode: 'dark',
    accent: '#FF7A59',
    accent2: '#FFC46B',
    wallpaper: 'wall-starry-night',
    wallDim: 16,
    font: 'display',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES.fraunces,
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'round',
    icon: 'soft',
  }),
  preset({
    id: 'paper',
    name: 'Paper Mono',
    detail: 'Warm paper, ink type, quiet icons',
    mode: 'light',
    accent: '#3B3A33',
    accent2: '#8B826D',
    wallpaper: 'pattern-halftone',
    wallDim: 2,
    font: 'mono',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES['instrument-serif'],
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'square',
    icon: 'soft',
  }),
  preset({
    id: 'terminal',
    name: 'Mint Terminal',
    detail: 'Black grid, mint signal, pixel icons',
    mode: 'dark',
    accent: '#62F3C3',
    accent2: '#8FE9FF',
    wallpaper: 'grid',
    wallDim: 20,
    font: 'mono',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES['space-grotesk'],
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'square',
    icon: 'pixel',
    uppercaseLabels: true,
    tracking: 0.01,
  }),
  preset({
    id: 'marble',
    name: 'Blue Marble',
    detail: 'Ocean blues, serif headlines, airy glass',
    mode: 'dark',
    accent: '#8CC8FF',
    accent2: '#C7E4FF',
    wallpaper: 'wall-blue-marble',
    wallDim: 18,
    font: 'sans',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES['instrument-serif'],
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'round',
    icon: 'soft',
    gridGap: 16,
    tracking: -0.012,
  }),
  preset({
    id: 'terracotta',
    name: 'Terracotta',
    detail: 'Warm clay, serif headings, concentric rings',
    mode: 'light',
    accent: '#B4552F',
    accent2: '#D99A52',
    wallpaper: 'pattern-concentric',
    wallDim: 4,
    font: 'sans',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES.fraunces,
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'soft',
    icon: 'soft',
    gridGap: 14,
    ruleOpacity: 0.2,
    tracking: -0.006,
  }),
  preset({
    id: 'archive',
    name: 'Archive',
    detail: 'Warm paper, bookish type, hairline rules',
    mode: 'light',
    accent: '#8A6D3B',
    accent2: '#C2A878',
    wallpaper: 'wall-impression-sunrise',
    wallDim: 18,
    font: 'display',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES.fraunces,
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'soft',
    icon: 'soft',
    ruleOpacity: 0.22,
    tracking: -0.006,
  }),
  preset({
    id: 'signal',
    name: 'Signal',
    detail: 'Black field, lime signal, tight grid',
    mode: 'dark',
    accent: '#B6FF3B',
    accent2: '#5AE0A8',
    wallpaper: 'pattern-dot-matrix',
    wallDim: 8,
    font: 'mono',
    families: {
      sans: SHELF_FONT_FAMILIES['space-grotesk'],
      display: SHELF_FONT_FAMILIES['space-grotesk'],
      mono: SHELF_FONT_FAMILIES['ibm-plex-mono'],
    },
    corner: 'square',
    icon: 'pixel',
    gridGap: 8,
    uppercaseLabels: true,
    tracking: 0.014,
  }),
  preset({
    id: 'catalogue',
    name: 'Catalogue',
    detail: 'Cool neutrals, systematic type, wide air',
    mode: 'light',
    accent: '#2E5BFF',
    accent2: '#8B9CFF',
    wallpaper: 'mono',
    wallDim: 0,
    font: 'sans',
    corner: 'soft',
    icon: 'soft',
    gridGap: 18,
    tracking: -0.018,
  }),
]

export function presetDoc(id: string): ThemeDoc | undefined {
  return THEME_PRESET_DOCS.find((entry) => entry.id === id)?.doc
}
