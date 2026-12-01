/**
 * Reference-screen compositions.
 *
 * Each template is a complete ThemeDoc, so applying one goes through the same
 * scope, undo, pack and merge path as every other Studio edit. The scene layer
 * list is intentionally small and declarative: Home, Lock and Studio all read
 * the same document, so the reference cluster can be rebuilt without a second
 * preview-only layout format.
 */
import type { SceneDoc, SceneLayer, ThemeDoc } from '../contracts/documents'
import { themeDefaults } from '../schema/theme'
import { mergeTheme } from './store'

export interface ReferenceScene {
  id: string
  name: string
  detail: string
  target: 'home' | 'lock'
  swatch: string
  doc: ThemeDoc
}

const base = (mode: 'dark' | 'light', patch: Record<string, unknown>): ThemeDoc =>
  mergeTheme(themeDefaults(mode), patch)

const layer = <T extends SceneLayer>(entry: T): T => entry

function scene(name: string, layers: SceneLayer[], dock = true): SceneDoc {
  return { v: 1, name, dock, layers }
}

export const REFERENCE_SCENES: readonly ReferenceScene[] = [
  {
    id: 'signal-board',
    name: 'Signal board',
    detail: 'Off-white poster, one orange signal, oversized sans and a live media card.',
    target: 'home',
    swatch: '#FF4D00',
    doc: base('light', {
      color: {
        bg: '#ECEAE3',
        surface: '#FFFDF7',
        surfaceAlt: '#F4F0E6',
        ink: '#101114',
        inkMuted: 'rgba(16, 17, 20, 0.72)',
        line: 'rgba(16, 17, 20, 0.2)',
        accent: '#FF4D00',
        accentAlt: '#1B46FF',
      },
      type: {
        families: { sans: 'space-grotesk', display: 'space-grotesk', mono: 'ibm-plex-mono' },
        scale: 1.04,
        steps: { display: 88, title: 32, body: 16, caption: 12 },
        displayWeight: 700,
        tracking: -0.02,
        uppercaseLabels: true,
        lineHeight: 1.08,
      },
      geometry: {
        corner: 'square',
        radii: { tile: 8, card: 3, sheet: 20 },
        border: 2,
        ruleOpacity: 0.2,
        shadow: 'none',
      },
      density: 'compact',
      spacing: { unit: 4, gutter: 10, margin: 20, baseline: 8 },
      principles: {
        grid: { cols: 4, baseline: 8, gutter: 10 },
        hierarchy: 'editorial',
        contrast: 'high',
        rhythm: 'tight',
        restraint: { maxFamilies: 2, maxWeights: 3, maxAccents: 2, maxTreatments: 2 },
        material: 'paper',
        composition: 'collage',
      },
      wallpaper: { id: 'pattern-rule-grid', dim: 0, grain: 0.18 },
      scene: scene('Signal board', [
        layer({ id: 'signal-title', kind: 'text', x: 5, y: 1, w: 58, h: 17, text: 'SIGNAL\nSTUDY', role: 'display', align: 'left', tone: 'ink' }),
        layer({ id: 'signal-folio', kind: 'text', x: 66, y: 2, w: 29, h: 5, label: 'STUDIO 04 / OFF-WHITE', text: 'INDEX 009', role: 'caption', align: 'right', tone: 'ink' }),
        layer({ id: 'signal-throughput', kind: 'metric', x: 66, y: 8, w: 29, h: 13, label: 'THROUGHPUT', value: '084', caption: '+12.4% / TODAY', chart: 'bars', tone: 'ink' }),
        layer({ id: 'signal-story', kind: 'card', x: 5, y: 21, w: 40, h: 19, eyebrow: 'CASE 009', title: 'Orange line', body: 'A poster system for a city that never sits still.', tone: 'paper' }),
        layer({ id: 'signal-media', kind: 'media', x: 50, y: 21, w: 45, h: 22, label: 'NOW PLAYING', fallbackTitle: 'Soft Focus', fallbackArtist: 'Nocturne', tone: 'ink' }),
        layer({ id: 'signal-route', kind: 'illustration', x: 5, y: 44, w: 28, h: 17, variant: 'route', color: '#FF4D00' }),
        layer({ id: 'signal-deck', kind: 'instrument', x: 38, y: 43, w: 57, h: 20, title: 'FLIGHT DECK', rows: [
          { label: 'ALT', value: '034', unit: 'K' },
          { label: 'SPD', value: '412', unit: 'KT' },
          { label: 'HDG', value: '270', unit: '°' },
        ], chart: 'bars', tone: 'paper' }),
        layer({ id: 'signal-apps', kind: 'apps', x: 5, y: 67, w: 42, h: 30, columns: 4, labels: true }),
        layer({ id: 'signal-caption', kind: 'text', x: 52, y: 67, w: 42, h: 7, label: 'ONE SIGNAL / HARD SHAPES', text: 'PILL + PLATE', role: 'title', align: 'left', tone: 'ink' }),
        layer({ id: 'signal-image', kind: 'image', x: 52, y: 77, w: 42, h: 18, wallpaper: 'wall-blue-marble', fit: 'cover', overlay: 0.12, radius: 3 }),
      ]),
    }),
  },
  {
    id: 'floating-cards',
    name: 'Floating cards',
    detail: 'Dark patterned field with a 2×2 composition of white cards.',
    target: 'home',
    swatch: '#F4F2EC',
    doc: base('dark', {
      color: {
        bg: '#08090D',
        surface: '#F4F2EC',
        surfaceAlt: '#11131A',
        ink: '#F4F2EC',
        inkMuted: 'rgba(244, 242, 236, 0.68)',
        line: 'rgba(255, 255, 255, 0.18)',
        accent: '#F4F2EC',
        accentAlt: '#FF6B94',
      },
      type: {
        families: { sans: 'space-grotesk', display: 'space-grotesk', mono: 'ibm-plex-mono' },
        scale: 1,
        steps: { display: 82, title: 30, body: 16, caption: 12 },
        displayWeight: 600,
        tracking: -0.025,
        uppercaseLabels: true,
        lineHeight: 1.14,
      },
      geometry: { corner: 'round', radii: { tile: 20, card: 18, sheet: 32 }, border: 1, ruleOpacity: 0.16, shadow: 'soft' },
      density: 'airy',
      spacing: { unit: 4, gutter: 14, margin: 24, baseline: 8 },
      principles: {
        grid: { cols: 4, baseline: 8, gutter: 14 },
        hierarchy: 'expressive',
        contrast: 'high',
        rhythm: 'regular',
        restraint: { maxFamilies: 2, maxWeights: 3, maxAccents: 2, maxTreatments: 2 },
        material: 'grain',
        composition: 'modular',
      },
      wallpaper: { id: 'pattern-dot-matrix', dim: 4, grain: 0.24 },
      scene: scene('Floating cards', [
        layer({ id: 'float-title', kind: 'text', x: 5, y: 0, w: 60, h: 12, text: 'FOUR\nCARDS', role: 'display', align: 'left', tone: 'ink' }),
        layer({ id: 'float-index', kind: 'text', x: 67, y: 2, w: 28, h: 5, label: 'VISU.HAUS / STUDY', text: '2 × 2', role: 'caption', align: 'right', tone: 'ink' }),
        layer({ id: 'float-card-1', kind: 'card', x: 5, y: 16, w: 43, h: 24, eyebrow: '01 / FIELD', title: 'Pattern', body: 'A dark ground, white objects, nothing else.', tone: 'paper' }),
        layer({ id: 'float-card-2', kind: 'metric', x: 52, y: 16, w: 43, h: 24, label: 'SIGNAL', value: '68', caption: 'UP 04', chart: 'bars', tone: 'paper' }),
        layer({ id: 'float-card-3', kind: 'metric', x: 5, y: 43, w: 43, h: 24, label: 'DEPTH', value: '12', caption: 'LAYERS', chart: 'spark', tone: 'paper' }),
        layer({ id: 'float-card-4', kind: 'card', x: 52, y: 43, w: 43, h: 24, eyebrow: '04 / TYPE', title: 'Mono', body: 'A quiet caption beside a loud number.', tone: 'paper' }),
        layer({ id: 'float-caption', kind: 'text', x: 5, y: 71, w: 56, h: 8, text: 'FLOATING / 2×2', role: 'title', align: 'left', tone: 'ink' }),
        layer({ id: 'float-art', kind: 'illustration', x: 66, y: 69, w: 29, h: 19, variant: 'orbit', color: '#F4F2EC' }),
        layer({ id: 'float-foot', kind: 'text', x: 5, y: 88, w: 56, h: 5, label: 'DARK FIELD / WHITE CARDS', text: 'COMPOSITION', role: 'caption', align: 'left', tone: 'ink' }),
      ]),
    }),
  },
  {
    id: 'ambient-forms',
    name: 'Ambient forms',
    detail: 'Blurred orbs, a soft sphere and a sparse breathing screen.',
    target: 'home',
    swatch: '#8B7BFF',
    doc: base('dark', {
      color: {
        bg: '#07080C',
        surface: '#11131C',
        surfaceAlt: '#181B28',
        ink: '#F7F5FF',
        inkMuted: 'rgba(247, 245, 255, 0.7)',
        line: 'rgba(255, 255, 255, 0.16)',
        accent: '#B7A6FF',
        accentAlt: '#FF8BC4',
      },
      type: {
        families: { sans: 'space-grotesk', display: 'fraunces', mono: 'ibm-plex-mono' },
        scale: 1,
        steps: { display: 78, title: 30, body: 16, caption: 12 },
        displayWeight: 500,
        tracking: -0.02,
        uppercaseLabels: true,
        lineHeight: 1.2,
      },
      geometry: { corner: 'round', radii: { tile: 32, card: 28, sheet: 46 }, border: 1, ruleOpacity: 0.1, shadow: 'soft' },
      density: 'airy',
      spacing: { unit: 4, gutter: 16, margin: 24, baseline: 8 },
      principles: {
        grid: { cols: 4, baseline: 8, gutter: 16 },
        hierarchy: 'expressive',
        contrast: 'soft',
        rhythm: 'airy',
        restraint: { maxFamilies: 2, maxWeights: 2, maxAccents: 2, maxTreatments: 1 },
        material: 'glass',
        composition: 'asymmetry',
      },
      wallpaper: { id: 'bloom', dim: 28, grain: 0.1 },
      scene: scene('Ambient forms', [
        layer({ id: 'ambient-orb', kind: 'orb', x: 0, y: 0, w: 70, h: 52, color: '#8B7BFF', color2: '#FF6BAE', shape: 'orb', blur: 64 }),
        layer({ id: 'ambient-blob', kind: 'orb', x: 48, y: 16, w: 62, h: 56, color: '#4BE0A8', color2: '#2A4BFF', shape: 'blob', blur: 78 }),
        layer({ id: 'ambient-sphere', kind: 'orb', x: 26, y: 30, w: 40, h: 36, color: '#FFC46B', color2: '#FF4D6D', shape: 'sphere', blur: 14 }),
        layer({ id: 'ambient-title', kind: 'text', x: 6, y: 62, w: 55, h: 10, label: 'BREATHING / WEGO', text: 'Soft focus', role: 'title', align: 'left', tone: 'ink' }),
        layer({ id: 'ambient-timer', kind: 'timer', x: 67, y: 57, w: 27, h: 24, label: 'INHALE', minutes: 4, progress: 0.68, tone: 'glass' }),
        layer({ id: 'ambient-wave', kind: 'waveform', x: 6, y: 78, w: 58, h: 11, bars: 28, label: 'AMBIENT', color: '#F7F5FF' }),
        layer({ id: 'ambient-foot', kind: 'text', x: 6, y: 92, w: 86, h: 4, label: 'NO CARDS. ONLY WEIGHT.', text: 'DRIFT', role: 'caption', align: 'left', tone: 'ink' }),
      ]),
    }),
  },
  {
    id: 'ticket-pass',
    name: 'Ticket pass',
    detail: 'Editorial boarding pass, route line art, dense flight panel and serif type.',
    target: 'home',
    swatch: '#A33B22',
    doc: base('light', {
      color: {
        bg: '#E9E3D6',
        surface: '#F8F1E3',
        surfaceAlt: '#EFE5D4',
        ink: '#191611',
        inkMuted: 'rgba(25, 22, 17, 0.68)',
        line: 'rgba(25, 22, 17, 0.24)',
        accent: '#A33B22',
        accentAlt: '#264C3B',
      },
      type: {
        families: { sans: 'instrument-serif', display: 'instrument-serif', mono: 'ibm-plex-mono' },
        scale: 1.02,
        steps: { display: 92, title: 34, body: 16, caption: 11 },
        displayWeight: 400,
        tracking: -0.015,
        uppercaseLabels: true,
        lineHeight: 1.06,
      },
      geometry: { corner: 'square', radii: { tile: 2, card: 0, sheet: 2 }, border: 1, ruleOpacity: 0.22, shadow: 'none' },
      density: 'compact',
      spacing: { unit: 4, gutter: 10, margin: 20, baseline: 8 },
      principles: {
        grid: { cols: 4, baseline: 8, gutter: 10 },
        hierarchy: 'editorial',
        contrast: 'standard',
        rhythm: 'tight',
        restraint: { maxFamilies: 2, maxWeights: 2, maxAccents: 2, maxTreatments: 2 },
        material: 'paper',
        composition: 'asymmetry',
      },
      wallpaper: { id: 'pattern-halftone', dim: 2, grain: 0.12 },
      scene: scene('Ticket pass', [
        layer({ id: 'ticket-title', kind: 'text', x: 5, y: 0, w: 68, h: 11, label: 'A48 / HEM / FLIGHT 359', text: 'BOARDING\nPASS', role: 'display', align: 'left', tone: 'ink' }),
        layer({ id: 'ticket-gate', kind: 'text', x: 73, y: 1, w: 22, h: 7, label: 'GATE', text: 'B12', role: 'title', align: 'right', tone: 'ink' }),
        layer({ id: 'ticket-art', kind: 'illustration', x: 5, y: 13, w: 55, h: 25, variant: 'ticket', color: '#191611' }),
        layer({ id: 'ticket-passenger', kind: 'card', x: 5, y: 40, w: 47, h: 18, eyebrow: 'PASSENGER', title: 'M. HEM', body: 'LIS → BER / 12 NOV / SEAT 04A', tone: 'paper' }),
        layer({ id: 'ticket-sector', kind: 'instrument', x: 58, y: 13, w: 37, h: 30, title: 'SECTOR', rows: [
          { label: 'ALT', value: '034', unit: 'K' },
          { label: 'SPD', value: '412', unit: 'KT' },
          { label: 'ETA', value: '18:40' },
        ], chart: 'none', tone: 'paper' }),
        layer({ id: 'ticket-orbit', kind: 'illustration', x: 58, y: 45, w: 37, h: 18, variant: 'orbit', color: '#A33B22' }),
        layer({ id: 'ticket-distance', kind: 'metric', x: 5, y: 61, w: 30, h: 16, label: 'DISTANCE', value: '2,314', caption: 'KM / ROUTE', chart: 'spark', tone: 'ink' }),
        layer({ id: 'ticket-apps', kind: 'apps', x: 38, y: 63, w: 57, h: 33, columns: 4, labels: true }),
        layer({ id: 'ticket-foot', kind: 'text', x: 5, y: 80, w: 30, h: 7, label: 'CUSTOM / LINE / TYPE', text: 'HEM', role: 'title', align: 'left', tone: 'ink' }),
      ]),
    }),
  },
  {
    id: 'instrument-panel',
    name: 'Instrument panel',
    detail: 'Circular timer, waveform and data-dense controls in one mono panel.',
    target: 'home',
    swatch: '#62F3C3',
    doc: base('dark', {
      color: {
        bg: '#05080A',
        surface: '#0D1417',
        surfaceAlt: '#111C20',
        ink: '#E8FFF8',
        inkMuted: 'rgba(232, 255, 248, 0.68)',
        line: 'rgba(98, 243, 195, 0.22)',
        accent: '#62F3C3',
        accentAlt: '#FFB86B',
      },
      type: {
        families: { sans: 'ibm-plex-mono', display: 'ibm-plex-mono', mono: 'ibm-plex-mono' },
        scale: 1,
        steps: { display: 76, title: 26, body: 14, caption: 11 },
        displayWeight: 500,
        tracking: 0.01,
        uppercaseLabels: true,
        lineHeight: 1.18,
      },
      geometry: { corner: 'square', radii: { tile: 4, card: 2, sheet: 8 }, border: 1, ruleOpacity: 0.18, shadow: 'none' },
      density: 'compact',
      spacing: { unit: 4, gutter: 8, margin: 16, baseline: 8 },
      principles: {
        grid: { cols: 4, baseline: 8, gutter: 8 },
        hierarchy: 'functional',
        contrast: 'high',
        rhythm: 'tight',
        restraint: { maxFamilies: 1, maxWeights: 3, maxAccents: 2, maxTreatments: 1 },
        material: 'flat',
        composition: 'modular',
      },
      wallpaper: { id: 'grid', dim: 18, grain: 0.04 },
      scene: scene('Instrument panel', [
        layer({ id: 'panel-title', kind: 'text', x: 5, y: 0, w: 52, h: 8, label: 'SQUIGGLY / EAVESCORE / NAV', text: 'INSTRUMENT', role: 'display', align: 'left', tone: 'ink' }),
        layer({ id: 'panel-timer', kind: 'timer', x: 5, y: 10, w: 35, h: 34, label: 'FOCUS', minutes: 25, progress: 0.62, tone: 'glass' }),
        layer({ id: 'panel-wave', kind: 'waveform', x: 43, y: 11, w: 52, h: 18, bars: 36, label: 'SIGNAL / 04', color: '#62F3C3' }),
        layer({ id: 'panel-data', kind: 'instrument', x: 43, y: 32, w: 52, h: 23, title: 'PANEL 01', rows: [
          { label: 'CPU', value: '42', unit: '%' },
          { label: 'MEM', value: '18', unit: 'GB' },
          { label: 'I/O', value: '812', unit: 'MB' },
        ], chart: 'bars', tone: 'paper' }),
        layer({ id: 'panel-tempo', kind: 'metric', x: 5, y: 47, w: 35, h: 16, label: 'TEMPO', value: '128', caption: 'BPM / LIVE', chart: 'bars', tone: 'ink' }),
        layer({ id: 'panel-line', kind: 'illustration', x: 5, y: 66, w: 42, h: 17, variant: 'wave', color: '#62F3C3' }),
        layer({ id: 'panel-apps', kind: 'apps', x: 52, y: 59, w: 43, h: 36, columns: 3, labels: true }),
      ]),
    }),
  },
  {
    id: 'clock-alarm',
    name: 'Alarm clock',
    detail: 'A big lock composition with an alarm-scale clock, coral signal and tight date.',
    target: 'lock',
    swatch: '#FF7A59',
    doc: base('dark', {
      color: {
        bg: '#090708',
        surface: '#151011',
        surfaceAlt: '#1C1516',
        ink: '#FFF4ED',
        inkMuted: 'rgba(255, 244, 237, 0.7)',
        line: 'rgba(255, 122, 89, 0.28)',
        accent: '#FF7A59',
        accentAlt: '#FFC46B',
      },
      type: {
        families: { sans: 'space-grotesk', display: 'space-grotesk', mono: 'ibm-plex-mono' },
        scale: 1.04,
        steps: { display: 100, title: 30, body: 16, caption: 11 },
        displayWeight: 700,
        tracking: -0.03,
        uppercaseLabels: true,
        lineHeight: 1.02,
      },
      geometry: { corner: 'round', radii: { tile: 24, card: 18, sheet: 34 }, border: 1, ruleOpacity: 0.14, shadow: 'soft' },
      density: 'airy',
      spacing: { unit: 4, gutter: 14, margin: 24, baseline: 8 },
      principles: {
        grid: { cols: 4, baseline: 8, gutter: 14 },
        hierarchy: 'expressive',
        contrast: 'high',
        rhythm: 'airy',
        restraint: { maxFamilies: 2, maxWeights: 3, maxAccents: 2, maxTreatments: 1 },
        material: 'glass',
        composition: 'asymmetry',
      },
      wallpaper: { id: 'wall-starry-night', dim: 34, grain: 0.08 },
      lock: { layout: 'alarm', clockScale: 1.45 },
    }),
  },
  {
    id: 'clock-editorial',
    name: 'Editorial clock',
    detail: 'Paper lock screen, huge editorial clock and a quiet rule-led date.',
    target: 'lock',
    swatch: '#1F5FDB',
    doc: base('light', {
      color: {
        bg: '#F4F2EC',
        surface: '#FFFDF8',
        surfaceAlt: '#EAE7DF',
        ink: '#14151B',
        inkMuted: 'rgba(20, 21, 27, 0.68)',
        line: 'rgba(20, 22, 30, 0.18)',
        accent: '#1F5FDB',
        accentAlt: '#A33B22',
      },
      type: {
        families: { sans: 'space-grotesk', display: 'instrument-serif', mono: 'ibm-plex-mono' },
        scale: 1.06,
        steps: { display: 112, title: 30, body: 16, caption: 11 },
        displayWeight: 400,
        tracking: -0.04,
        uppercaseLabels: true,
        lineHeight: 1,
      },
      geometry: { corner: 'square', radii: { tile: 2, card: 0, sheet: 2 }, border: 1, ruleOpacity: 0.18, shadow: 'none' },
      density: 'airy',
      spacing: { unit: 4, gutter: 12, margin: 24, baseline: 8 },
      principles: {
        grid: { cols: 4, baseline: 8, gutter: 12 },
        hierarchy: 'editorial',
        contrast: 'standard',
        rhythm: 'airy',
        restraint: { maxFamilies: 2, maxWeights: 2, maxAccents: 2, maxTreatments: 1 },
        material: 'paper',
        composition: 'symmetry',
      },
      wallpaper: { id: 'paper', dim: 0, grain: 0.16 },
      lock: { layout: 'editorial', clockScale: 1.32 },
    }),
  },
] as const

export function referenceScene(id: string): ReferenceScene | undefined {
  return REFERENCE_SCENES.find((entry) => entry.id === id)
}

export function sceneName(scene: SceneDoc | undefined): string {
  return scene?.name?.trim() || 'Custom scene'
}

export function emptyScene(): SceneDoc {
  return { v: 1, name: 'Custom scene', dock: true, layers: [] }
}

export function defaultLayer(kind: SceneLayer['kind'], index: number): SceneLayer {
  const id = `layer-${index + 1}-${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const column = index % 2
  const row = Math.floor(index / 2)
  const x = 5 + column * 47
  const y = Math.min(78, 8 + row * 22)
  const common = { id, x, y, w: 42, h: 18 }
  switch (kind) {
    case 'text':
      return { ...common, kind, text: 'NEW TEXT', label: 'LABEL', role: 'title', align: 'left', tone: 'ink' }
    case 'card':
      return { ...common, kind, eyebrow: 'CARD', title: 'Floating card', body: 'A small, authored surface.', tone: 'paper' }
    case 'metric':
      return { ...common, kind, label: 'METRIC', value: '084', caption: '+12.4% / TODAY', chart: 'bars', tone: 'ink' }
    case 'media':
      return { ...common, kind, label: 'NOW PLAYING', fallbackTitle: 'Soft Focus', fallbackArtist: 'Nocturne', tone: 'ink' }
    case 'orb':
      return { ...common, kind, shape: 'orb', blur: 48 }
    case 'illustration':
      return { ...common, kind, variant: 'route' }
    case 'timer':
      return { ...common, kind, label: 'FOCUS', minutes: 25, progress: 0.62, tone: 'glass' }
    case 'waveform':
      return { ...common, kind, label: 'SIGNAL', bars: 28 }
    case 'instrument':
      return {
        ...common,
        kind,
        title: 'PANEL',
        rows: [
          { label: 'CPU', value: '42', unit: '%' },
          { label: 'MEM', value: '18', unit: 'GB' },
          { label: 'I/O', value: '812', unit: 'MB' },
        ],
        chart: 'bars',
        tone: 'paper',
      }
    case 'image':
      return { ...common, kind, wallpaper: 'wall-blue-marble', fit: 'cover', overlay: 0.12, radius: 4 }
    case 'clock':
      return { ...common, kind, face: 'orbit', label: 'LOCAL', scale: 1 }
    case 'apps':
      return { ...common, kind, columns: 3, labels: true }
  }
}
