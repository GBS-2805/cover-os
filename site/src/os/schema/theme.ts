/**
 * ThemeDoc v2: the authorable theme document.
 *
 * Phase 0 fixed this interface in `contracts/documents.ts`. Phase 1 owns its
 * defaults, limits and validator. Unknown fields are tolerated on read so a
 * document written by a newer build passes through an older one unchanged
 * instead of being rewritten; the validator only judges the fields it knows.
 */
import { MATERIAL_STATE_LAYERS } from '../contracts/documents'
import { TARGET_FLOOR_LIMITS } from '../a11yTargets'
import { FRAME_BUDGET_LIMITS } from '../perf/frameBudget'
import { EFFECT_LIMITS } from '../perf/effects'
import { TEXT_ART } from '../typeArt'
import type { ThemeDoc } from '../contracts/documents'

export const THEME_VERSION = 2 as const

export const THEME_LIMITS = {
  scale: { min: 0.9, max: 1.3 },
  tracking: { min: -0.04, max: 0.02 },
  lineHeight: { min: 1, max: 1.6 },
  step: { min: 8, max: 160 },
  radius: { min: 0, max: 96 },
  border: { min: 0, max: 3 },
  opacity: { min: 0, max: 1 },
  spaceUnit: { min: 2, max: 8 },
  gutter: { min: 0, max: 32 },
  margin: { min: 0, max: 64 },
  baseline: { min: 4, max: 20 },
  motionSpeed: { min: 0, max: 2 },
  wallpaperDim: { min: 0, max: 100 },
  grain: { min: 0, max: 1 },
  stateAlpha: { min: 0, max: 1 },
  gridCols: { min: 1, max: 12 },
  labelScale: { min: 1, max: 1.8 },
  restraint: { min: 1, max: 12 },
  sceneUnit: { min: 0, max: 100 },
  clockScale: { min: 0.8, max: 1.6 },
} as const

export interface ThemeValidation {
  ok: boolean
  errors: string[]
}

type Bag = Record<string, unknown>

const MODES = ['dark', 'light'] as const
const CORNERS = ['soft', 'round', 'square', 'custom'] as const
const SHADOWS = ['none', 'hard', 'soft'] as const
const DENSITIES = ['airy', 'compact', 'custom'] as const
const SPRINGS = ['soft', 'snappy', 'none'] as const
const HIERARCHIES = ['editorial', 'functional', 'expressive'] as const
const CONTRASTS = ['soft', 'standard', 'high'] as const
const RHYTHMS = ['tight', 'regular', 'airy'] as const
const MATERIALS = ['flat', 'paper', 'grain', 'glass', 'none'] as const
const COMPOSITIONS = ['symmetry', 'asymmetry', 'modular', 'collage'] as const
const ICON_STYLES = ['soft', 'pixel', 'mono'] as const
const ICON_SIZES = ['small', 'medium', 'large'] as const
const ICON_SHAPES = ['auto', 'rounded', 'circle', 'square'] as const
const DIRECTIONS = ['ltr', 'rtl'] as const
const SCENE_KINDS = [
  'text',
  'card',
  'metric',
  'media',
  'orb',
  'illustration',
  'timer',
  'waveform',
  'instrument',
  'image',
  'clock',
  'apps',
] as const
const SCENE_TONES = ['ink', 'paper', 'accent', 'glass', 'line'] as const
const TEXT_ROLES = ['display', 'title', 'body', 'caption', 'eyebrow', 'folio'] as const
const ALIGNS = ['left', 'center', 'right'] as const
const CHART_SHAPES = ['bars', 'spark', 'none'] as const
const ILLUSTRATIONS = ['orbit', 'route', 'wave', 'ticket'] as const
const ORB_SHAPES = ['orb', 'blob', 'sphere'] as const
const LOCK_LAYOUTS = ['classic', 'stacked', 'editorial', 'alarm'] as const
const SCENE_MAX_LAYERS = 32
const CLOCK_FACES = ['orbit', 'editorial', 'ledger', 'stack', 'analog', 'aurora'] as const
const WEIGHTS = [400, 500, 600, 700] as const

/* These are the families the stylesheet actually defines. Aliases stay for the
   defaults and for older saved documents that used the role names. */
const FONT_FAMILIES = new Set([
  'sans',
  'display',
  'mono',
  'fraunces',
  'instrument-serif',
  'space-grotesk',
  'ibm-plex-mono',
])

/* Built-in legacy wallpapers, bundled shelf images and procedural shelf tiles. */
const WALLPAPER_IDS = new Set([
  'abyss',
  'bloom',
  'dusk',
  'ink',
  'rings',
  'grain',
  'petal',
  'grid',
  'paper',
  'flux',
  'mono',
  'custom',
  'wall-great-wave',
  'wall-wanderer',
  'wall-earthrise',
  'wall-blue-marble',
  'wall-impression-sunrise',
  'wall-starry-night',
  'pattern-rule-grid',
  'pattern-dot-matrix',
  'pattern-halftone',
  'pattern-diagonal',
  'pattern-concentric',
  'pattern-index-lines',
])

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/i
const CUSTOM_WALLPAPER = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i
const CUSTOM_WALLPAPER_MAX = 4_500_000

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGB = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i

const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value)
const isColour = (value: unknown): boolean => typeof value === 'string' && (HEX.test(value) || RGB.test(value))

function bag(value: unknown, path: string, errors: string[]): Bag | undefined {
  if (!isBag(value)) {
    errors.push(`${path} must be an object`)
    return undefined
  }
  return value
}

function number(value: unknown, path: string, errors: string[], min: number, max: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    errors.push(`${path} must be a number between ${min} and ${max}`)
  }
}

function colour(value: unknown, path: string, errors: string[]): void {
  if (!isColour(value)) errors.push(`${path} must be a hex or rgb(a) colour`)
}

function oneOf(value: unknown, path: string, errors: string[], allowed: readonly unknown[]): void {
  if (!allowed.includes(value)) errors.push(`${path} must be one of ${allowed.join(', ')}`)
}

function flag(value: unknown, path: string, errors: string[]): void {
  if (typeof value !== 'boolean') errors.push(`${path} must be a boolean`)
}

/** A complete, valid document seeded from today's rendering. */
export function themeDefaults(mode: ThemeDoc['mode'] = 'dark'): ThemeDoc {
  const dark = mode === 'dark'
  return {
    v: THEME_VERSION,
    mode,
    color: {
      bg: dark ? '#0B0C11' : '#F4F2EC',
      surface: dark ? '#14151D' : '#F6F4EF',
      surfaceAlt: dark ? '#1A1B25' : '#FFFDF8',
      ink: dark ? '#F5F6FA' : '#14151B',
      inkMuted: dark ? 'rgba(245, 246, 250, 0.78)' : 'rgba(20, 21, 27, 0.76)',
      line: dark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(20, 22, 30, 0.16)',
      accent: dark ? '#EDEDED' : '#1F5FDB',
      accentAlt: dark ? '#9C9C9C' : '#7A5CFF',
      state: { ...MATERIAL_STATE_LAYERS },
    },
    type: {
      families: { sans: 'sans', display: 'display', mono: 'mono' },
      scale: 1,
      steps: { display: 72, title: 30, body: 16, caption: 12 },
      displayWeight: 600,
      tracking: -0.012,
      uppercaseLabels: false,
      lineHeight: 1.35,
      opentype: [],
    },
    geometry: {
      corner: 'soft',
      radii: { tile: 30, card: 38, sheet: 46 },
      border: 1,
      ruleOpacity: dark ? 0.12 : 0.16,
      shadow: 'none',
    },
    density: 'airy',
    spacing: { unit: 4, gutter: 12, margin: 24, baseline: 8 },
    motion: { speed: 1, spring: 'soft', reduced: false },
    principles: {
      grid: { cols: 4, baseline: 8, gutter: 12 },
      hierarchy: 'editorial',
      contrast: 'standard',
      rhythm: 'regular',
      restraint: { maxFamilies: 2, maxWeights: 4, maxAccents: 2, maxTreatments: 3 },
      material: 'flat',
      composition: 'symmetry',
    },
    icons: 'soft',
    wallpaper: { id: 'mono', dim: 12, grain: 0 },
    direction: 'ltr',
  }
}

function shortString(value: unknown, path: string, errors: string[], max: number): void {
  if (typeof value !== 'string' || value.length === 0 || value.length > max) {
    errors.push(`${path} must be a string of 1–${max} characters`)
  }
}

function validateScene(scene: Bag, errors: string[]): void {
  if (scene.v !== 1) errors.push('scene.v must be 1')
  if (scene.name !== undefined) shortString(scene.name, 'scene.name', errors, 60)
  if (scene.active !== undefined) flag(scene.active, 'scene.active', errors)
  flag(scene.dock, 'scene.dock', errors)

  if (!Array.isArray(scene.layers)) {
    errors.push('scene.layers must be an array')
    return
  }
  if (scene.layers.length > SCENE_MAX_LAYERS) {
    errors.push(`scene.layers must contain at most ${SCENE_MAX_LAYERS} layers`)
  }

  const seen = new Set<string>()
  scene.layers.forEach((raw, index) => {
    const path = `scene.layers[${index}]`
    const layer = bag(raw, path, errors)
    if (!layer) return
    if (typeof layer.id !== 'string' || !SLUG.test(layer.id)) errors.push(`${path}.id must be a short slug`)
    else if (seen.has(layer.id)) errors.push(`${path}.id must be unique`)
    else seen.add(layer.id)
    oneOf(layer.kind, `${path}.kind`, errors, SCENE_KINDS)
    for (const key of ['x', 'y', 'w', 'h']) {
      number(layer[key], `${path}.${key}`, errors, key === 'w' || key === 'h' ? 1 : 0, THEME_LIMITS.sceneUnit.max)
    }
    if (layer.rotation !== undefined) number(layer.rotation, `${path}.rotation`, errors, -180, 180)
    if (layer.opacity !== undefined) number(layer.opacity, `${path}.opacity`, errors, 0, 1)
    if (layer.tone !== undefined) oneOf(layer.tone, `${path}.tone`, errors, SCENE_TONES)

    switch (layer.kind) {
      case 'text':
        shortString(layer.text, `${path}.text`, errors, 240)
        if (layer.label !== undefined) shortString(layer.label, `${path}.label`, errors, 40)
        if (layer.role !== undefined) oneOf(layer.role, `${path}.role`, errors, TEXT_ROLES)
        if (layer.align !== undefined) oneOf(layer.align, `${path}.align`, errors, ALIGNS)
        break
      case 'card':
        shortString(layer.title, `${path}.title`, errors, 80)
        if (layer.eyebrow !== undefined) shortString(layer.eyebrow, `${path}.eyebrow`, errors, 40)
        if (layer.body !== undefined) shortString(layer.body, `${path}.body`, errors, 180)
        if (layer.image !== undefined && (typeof layer.image !== 'string' || !WALLPAPER_IDS.has(layer.image))) {
          errors.push(`${path}.image must name a bundled wallpaper`)
        }
        break
      case 'metric':
        shortString(layer.label, `${path}.label`, errors, 40)
        shortString(layer.value, `${path}.value`, errors, 16)
        if (layer.caption !== undefined) shortString(layer.caption, `${path}.caption`, errors, 80)
        if (layer.chart !== undefined) oneOf(layer.chart, `${path}.chart`, errors, CHART_SHAPES)
        break
      case 'media':
        if (layer.label !== undefined) shortString(layer.label, `${path}.label`, errors, 40)
        if (layer.fallbackTitle !== undefined) shortString(layer.fallbackTitle, `${path}.fallbackTitle`, errors, 80)
        if (layer.fallbackArtist !== undefined) shortString(layer.fallbackArtist, `${path}.fallbackArtist`, errors, 80)
        break
      case 'orb':
        if (layer.color !== undefined) colour(layer.color, `${path}.color`, errors)
        if (layer.color2 !== undefined) colour(layer.color2, `${path}.color2`, errors)
        if (layer.shape !== undefined) oneOf(layer.shape, `${path}.shape`, errors, ORB_SHAPES)
        if (layer.blur !== undefined) number(layer.blur, `${path}.blur`, errors, 0, 120)
        break
      case 'illustration':
        oneOf(layer.variant, `${path}.variant`, errors, ILLUSTRATIONS)
        if (layer.color !== undefined) colour(layer.color, `${path}.color`, errors)
        break
      case 'timer':
        if (layer.label !== undefined) shortString(layer.label, `${path}.label`, errors, 40)
        number(layer.minutes, `${path}.minutes`, errors, 1, 180)
        number(layer.progress, `${path}.progress`, errors, 0, 1)
        break
      case 'waveform':
        if (layer.label !== undefined) shortString(layer.label, `${path}.label`, errors, 40)
        number(layer.bars, `${path}.bars`, errors, 4, 64)
        if (typeof layer.bars === 'number' && !Number.isInteger(layer.bars)) errors.push(`${path}.bars must be a whole number`)
        if (layer.color !== undefined) colour(layer.color, `${path}.color`, errors)
        break
      case 'instrument':
        if (layer.title !== undefined) shortString(layer.title, `${path}.title`, errors, 60)
        if (layer.chart !== undefined) oneOf(layer.chart, `${path}.chart`, errors, ['bars', 'none'] as const)
        if (!Array.isArray(layer.rows)) errors.push(`${path}.rows must be an array`)
        else {
          if (layer.rows.length > 8) errors.push(`${path}.rows must contain at most 8 rows`)
          layer.rows.forEach((row, rowIndex) => {
            const rowPath = `${path}.rows[${rowIndex}]`
            const entry = bag(row, rowPath, errors)
            if (!entry) return
            shortString(entry.label, `${rowPath}.label`, errors, 40)
            shortString(entry.value, `${rowPath}.value`, errors, 16)
            if (entry.unit !== undefined) shortString(entry.unit, `${rowPath}.unit`, errors, 8)
          })
        }
        break
      case 'image':
        if (typeof layer.wallpaper !== 'string' || !WALLPAPER_IDS.has(layer.wallpaper) || layer.wallpaper === 'custom') {
          errors.push(`${path}.wallpaper must name a bundled wallpaper`)
        }
        if (layer.fit !== undefined) oneOf(layer.fit, `${path}.fit`, errors, ['cover', 'contain'] as const)
        if (layer.overlay !== undefined) number(layer.overlay, `${path}.overlay`, errors, 0, 1)
        if (layer.radius !== undefined) number(layer.radius, `${path}.radius`, errors, 0, THEME_LIMITS.radius.max)
        break
      case 'clock':
        if (layer.face !== undefined) oneOf(layer.face, `${path}.face`, errors, CLOCK_FACES)
        if (layer.label !== undefined) shortString(layer.label, `${path}.label`, errors, 40)
        if (layer.scale !== undefined) number(layer.scale, `${path}.scale`, errors, 0.5, 1.8)
        break
      case 'apps':
        if (layer.columns !== undefined) number(layer.columns, `${path}.columns`, errors, 2, 6)
        if (typeof layer.columns === 'number' && !Number.isInteger(layer.columns)) errors.push(`${path}.columns must be a whole number`)
        if (layer.labels !== undefined) flag(layer.labels, `${path}.labels`, errors)
        break
    }
  })
}

/** Structural + range validation. Collects every problem, never throws. */
export function validateTheme(value: unknown): ThemeValidation {
  const errors: string[] = []
  if (!isBag(value)) return { ok: false, errors: ['theme must be an object'] }

  if (value.v !== THEME_VERSION) errors.push(`v must be ${THEME_VERSION}`)
  oneOf(value.mode, 'mode', errors, MODES)

  const color = bag(value.color, 'color', errors)
  if (color) {
    for (const key of ['bg', 'surface', 'surfaceAlt', 'ink', 'inkMuted', 'line', 'accent', 'accentAlt']) {
      colour(color[key], `color.${key}`, errors)
    }
    const state = bag(color.state, 'color.state', errors)
    if (state) {
      for (const key of ['rest', 'hover', 'focus', 'pressed', 'dragged']) {
        number(state[key], `color.state.${key}`, errors, 0, 1)
      }
    }
  }

  const type = bag(value.type, 'type', errors)
  if (type) {
    const families = bag(type.families, 'type.families', errors)
    if (families) {
      for (const key of ['sans', 'display', 'mono']) {
        const family = families[key]
        if (typeof family !== 'string' || !FONT_FAMILIES.has(family)) {
          errors.push(`type.families.${key} must name a bundled font family`)
        }
      }
    }
    number(type.scale, 'type.scale', errors, THEME_LIMITS.scale.min, THEME_LIMITS.scale.max)
    const steps = bag(type.steps, 'type.steps', errors)
    if (steps) {
      for (const key of ['display', 'title', 'body', 'caption']) {
        number(steps[key], `type.steps.${key}`, errors, THEME_LIMITS.step.min, THEME_LIMITS.step.max)
      }
    }
    oneOf(type.displayWeight, 'type.displayWeight', errors, WEIGHTS)
    number(type.tracking, 'type.tracking', errors, THEME_LIMITS.tracking.min, THEME_LIMITS.tracking.max)
    flag(type.uppercaseLabels, 'type.uppercaseLabels', errors)
    if (type.art !== undefined) oneOf(type.art, 'type.art', errors, TEXT_ART)
    number(type.lineHeight, 'type.lineHeight', errors, THEME_LIMITS.lineHeight.min, THEME_LIMITS.lineHeight.max)
    if (type.axes !== undefined) {
      const axes = bag(type.axes, 'type.axes', errors)
      if (axes) {
        const entries = Object.entries(axes)
        if (entries.length > 32) errors.push('type.axes must contain at most 32 axes')
        for (const [axis, weight] of entries) {
          if (!SLUG.test(axis)) errors.push(`type.axes.${axis} is not a valid axis name`)
          number(weight, `type.axes.${axis}`, errors, 0, 1000)
        }
      }
    }
    if (type.opentype !== undefined) {
      if (
        !Array.isArray(type.opentype) ||
        type.opentype.length > 24 ||
        type.opentype.some((entry) => typeof entry !== 'string' || entry.length === 0 || entry.length > 32)
      ) {
        errors.push('type.opentype must be an array of up to 24 short feature strings')
      }
    }
  }

  const geometry = bag(value.geometry, 'geometry', errors)
  if (geometry) {
    oneOf(geometry.corner, 'geometry.corner', errors, CORNERS)
    const radii = bag(geometry.radii, 'geometry.radii', errors)
    if (radii) {
      for (const key of ['tile', 'card', 'sheet']) {
        number(radii[key], `geometry.radii.${key}`, errors, THEME_LIMITS.radius.min, THEME_LIMITS.radius.max)
      }
    }
    oneOf(geometry.border, 'geometry.border', errors, [0, 1, 2, 3])
    number(geometry.ruleOpacity, 'geometry.ruleOpacity', errors, 0, 1)
    oneOf(geometry.shadow, 'geometry.shadow', errors, SHADOWS)
  }

  oneOf(value.density, 'density', errors, DENSITIES)

  const spacing = bag(value.spacing, 'spacing', errors)
  if (spacing) {
    number(spacing.unit, 'spacing.unit', errors, THEME_LIMITS.spaceUnit.min, THEME_LIMITS.spaceUnit.max)
    number(spacing.gutter, 'spacing.gutter', errors, THEME_LIMITS.gutter.min, THEME_LIMITS.gutter.max)
    number(spacing.margin, 'spacing.margin', errors, THEME_LIMITS.margin.min, THEME_LIMITS.margin.max)
    number(spacing.baseline, 'spacing.baseline', errors, THEME_LIMITS.baseline.min, THEME_LIMITS.baseline.max)
  }

  const motion = bag(value.motion, 'motion', errors)
  if (motion) {
    number(motion.speed, 'motion.speed', errors, THEME_LIMITS.motionSpeed.min, THEME_LIMITS.motionSpeed.max)
    oneOf(motion.spring, 'motion.spring', errors, SPRINGS)
    flag(motion.reduced, 'motion.reduced', errors)
  }

  if (value.a11y !== undefined) {
    const a11y = bag(value.a11y, 'a11y', errors)
    if (a11y) {
      number(a11y.targets, 'a11y.targets', errors, TARGET_FLOOR_LIMITS.min, TARGET_FLOOR_LIMITS.max)
      /* A floor is a whole number of px, the same rule the cover's document keeps: no control offers 44.5. */
      if (typeof a11y.targets === 'number' && !Number.isInteger(a11y.targets)) {
        errors.push('a11y.targets must be a whole number of px')
      }
    }
  }

  if (value.performance !== undefined) {
    const performance = bag(value.performance, 'performance', errors)
    if (performance) {
      /* Optional, like every field of a document stored before the row existed: absent is the shipped 16. */
      if (performance.frameBudget !== undefined) {
        number(performance.frameBudget, 'performance.frameBudget', errors, FRAME_BUDGET_LIMITS.min, FRAME_BUDGET_LIMITS.max)
        if (typeof performance.frameBudget === 'number' && !Number.isInteger(performance.frameBudget)) {
          errors.push('performance.frameBudget must be a whole number of ms')
        }
      }
      /* Optional, like every field of a document stored before the row existed: absent is the shipped 2. */
      if (performance.effects !== undefined) {
        number(performance.effects, 'performance.effects', errors, EFFECT_LIMITS.min, EFFECT_LIMITS.max)
        if (typeof performance.effects === 'number' && !Number.isInteger(performance.effects)) {
          errors.push('performance.effects must be a whole number of effects')
        }
      }
    }
  }

  const principles = bag(value.principles, 'principles', errors)
  if (principles) {
    const grid = bag(principles.grid, 'principles.grid', errors)
    if (grid) {
      number(grid.cols, 'principles.grid.cols', errors, THEME_LIMITS.gridCols.min, THEME_LIMITS.gridCols.max)
      number(grid.baseline, 'principles.grid.baseline', errors, 0, 64)
      number(grid.gutter, 'principles.grid.gutter', errors, 0, 64)
    }
    oneOf(principles.hierarchy, 'principles.hierarchy', errors, HIERARCHIES)
    oneOf(principles.contrast, 'principles.contrast', errors, CONTRASTS)
    oneOf(principles.rhythm, 'principles.rhythm', errors, RHYTHMS)
    const restraint = bag(principles.restraint, 'principles.restraint', errors)
    if (restraint) {
      for (const key of ['maxFamilies', 'maxWeights', 'maxAccents', 'maxTreatments']) {
        number(restraint[key], `principles.restraint.${key}`, errors, THEME_LIMITS.restraint.min, THEME_LIMITS.restraint.max)
      }
    }
    oneOf(principles.material, 'principles.material', errors, MATERIALS)
    oneOf(principles.composition, 'principles.composition', errors, COMPOSITIONS)
  }

  if (value.layout !== undefined) {
    const layout = bag(value.layout, 'layout', errors)
    if (layout) {
      oneOf(layout.iconSize, 'layout.iconSize', errors, ICON_SIZES)
      oneOf(layout.iconShape, 'layout.iconShape', errors, ICON_SHAPES)
      number(layout.appLabelScale, 'layout.appLabelScale', errors, THEME_LIMITS.labelScale.min, THEME_LIMITS.labelScale.max)
      flag(layout.appLabels, 'layout.appLabels', errors)
    }
  }

  if (value.scene !== undefined) {
    const scene = bag(value.scene, 'scene', errors)
    if (scene) validateScene(scene, errors)
  }

  if (value.lock !== undefined) {
    const lock = bag(value.lock, 'lock', errors)
    if (lock) {
      oneOf(lock.layout, 'lock.layout', errors, LOCK_LAYOUTS)
      number(lock.clockScale, 'lock.clockScale', errors, THEME_LIMITS.clockScale.min, THEME_LIMITS.clockScale.max)
    }
  }

  if (typeof value.icons === 'string') oneOf(value.icons, 'icons', errors, ICON_STYLES)
  else {
    const icons = bag(value.icons, 'icons', errors)
    if (icons) {
      const pack = icons.assetPack
      if (typeof pack !== 'string' || !SLUG.test(pack)) errors.push('icons.assetPack must be a short asset-pack id')
    }
  }

  const wallpaper = bag(value.wallpaper, 'wallpaper', errors)
  if (wallpaper) {
    if (typeof wallpaper.id !== 'string' || !WALLPAPER_IDS.has(wallpaper.id)) {
      errors.push('wallpaper.id must name a bundled wallpaper or custom')
    }
    number(wallpaper.dim, 'wallpaper.dim', errors, THEME_LIMITS.wallpaperDim.min, THEME_LIMITS.wallpaperDim.max)
    if (wallpaper.custom !== undefined) {
      if (
        typeof wallpaper.custom !== 'string' ||
        wallpaper.custom.length > CUSTOM_WALLPAPER_MAX ||
        !CUSTOM_WALLPAPER.test(wallpaper.custom)
      ) {
        errors.push('wallpaper.custom must be a PNG, JPEG or WebP data URL under 4.5 MB')
      }
    }
    if (wallpaper.grain !== undefined) number(wallpaper.grain, 'wallpaper.grain', errors, 0, THEME_LIMITS.grain.max)
  }

  if (value.direction !== undefined) oneOf(value.direction, 'direction', errors, DIRECTIONS)

  if (value.perAppIcons !== undefined) {
    const icons = bag(value.perAppIcons, 'perAppIcons', errors)
    if (icons) {
      const entries = Object.entries(icons)
      if (entries.length > 120) errors.push('perAppIcons must contain at most 120 entries')
      for (const [app, icon] of entries) {
        if (!SLUG.test(app)) errors.push(`perAppIcons.${app} is not a valid app id`)
        if (typeof icon !== 'string' || !SLUG.test(icon)) errors.push(`perAppIcons.${app} must name a short icon id`)
      }
    }
  }

  return { ok: errors.length === 0, errors }
}

export function isThemeDoc(value: unknown): value is ThemeDoc {
  return validateTheme(value).ok
}
