/**
 * WidgetDoc v1: the authorable widget document.
 *
 * Defaults are built from a small atlas reference so a fixture can name a
 * widget without spelling out every frame token, and the validator checks the
 * whole block tree (depth, counts and per-kind fields) rather than the top
 * level only.
 */
import type { Block, Binding, WidgetDoc, WidgetRecipeId, WidgetSize } from '../contracts/documents'

export const WIDGET_VERSION = 1 as const

export const WIDGET_LIMITS = {
  blocks: { min: 1, max: 48 },
  depth: { min: 0, max: 3 },
  rows: { min: 1, max: 24 },
  radius: { min: 0, max: 96 },
  padding: { min: 0, max: 48 },
  border: { min: 0, max: 3 },
  gap: { min: 0, max: 32 },
  segments: { min: 2, max: 24 },
  name: { min: 1, max: 60 },
} as const

export interface Validation {
  ok: boolean
  errors: string[]
}

const SIZES: readonly WidgetSize[] = ['small', 'medium', 'large', 'lock']
const RECIPES: readonly WidgetRecipeId[] = [
  'metric',
  'index',
  'photo',
  'chart',
  'quote',
  'feed',
  'clock',
  'wallet',
  'custom',
]
const TONES = ['auto', 'light', 'dark', 'tinted'] as const
const FRAME_BACKGROUNDS = ['none', 'solid', 'image', 'glass'] as const
const MASKS = ['none', 'rounded', 'circle', 'arch', 'cutout'] as const
const MATERIALS = ['flat', 'glass', 'grain'] as const
const SHADOWS = ['none', 'hard', 'soft'] as const
const LAYOUTS = ['stack', 'grid', 'free'] as const
const DENSITIES = ['airy', 'balanced', 'dense'] as const
const TEXT_ROLES = ['display', 'title', 'body', 'caption', 'eyebrow', 'folio'] as const
const ALIGNS = ['left', 'center', 'right'] as const
const AGGREGATES = ['count', 'next', 'sum', 'latest', 'top'] as const
const FORMATS = ['number', 'percent', 'time', 'relative', 'duration', 'text'] as const
const CHART_VARIANTS = ['bar', 'ring', 'progress', 'sparkline', 'timeline', 'bars'] as const
const SHAPES = ['rule', 'rect', 'dot', 'badge'] as const
const LIST_TEMPLATES = ['index', 'plain', 'check'] as const
const DIRECTIONS = ['row', 'column'] as const
const GROUP_ALIGNS = ['start', 'center', 'end', 'between'] as const
const BUTTON_STYLES = ['solid', 'ghost'] as const

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/i
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i

const isBag = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function bag(value: unknown, path: string, errors: string[]): Record<string, unknown> | undefined {
  if (!isBag(value)) {
    errors.push(`${path} must be an object`)
    return undefined
  }
  return value
}

function num(value: unknown, path: string, errors: string[], min: number, max: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    errors.push(`${path} must be a number between ${min} and ${max}`)
  }
}

function int(value: unknown, path: string, errors: string[], min: number, max: number): void {
  num(value, path, errors, min, max)
  if (typeof value === 'number' && Number.isFinite(value) && !Number.isInteger(value)) {
    errors.push(`${path} must be a whole number`)
  }
}

function text(value: unknown, path: string, errors: string[], max: number): void {
  if (typeof value !== 'string' || value.length === 0 || value.length > max) {
    errors.push(`${path} must be a string of 1–${max} characters`)
  }
}

function oneOf(value: unknown, path: string, errors: string[], allowed: readonly unknown[]): void {
  if (!allowed.includes(value)) errors.push(`${path} must be one of ${allowed.join(', ')}`)
}

function point(value: unknown, path: string, errors: string[]): void {
  const p = bag(value, path, errors)
  if (!p) return
  num(p.x, `${path}.x`, errors, 0, 1)
  num(p.y, `${path}.y`, errors, 0, 1)
}

export interface WidgetReference {
  id: string
  name: string
  recipe?: WidgetRecipeId
  size?: WidgetSize
  surface?: WidgetDoc['surface']
}

/** A complete, valid widget seeded from an atlas reference. */
export function widgetDefaults(ref: WidgetReference): WidgetDoc {
  return {
    v: WIDGET_VERSION,
    id: ref.id,
    name: ref.name,
    surface: ref.surface ?? 'both',
    size: ref.size ?? 'medium',
    recipe: ref.recipe ?? 'metric',
    artDirection: { density: 'balanced' },
    tone: 'auto',
    frame: {
      background: 'solid',
      material: 'flat',
      mask: 'rounded',
      border: 1,
      radius: 26,
      shadow: 'none',
      padding: 14,
    },
    layout: 'stack',
    style: {},
    blocks: [
      { kind: 'label', text: ref.name, role: 'eyebrow' },
      { kind: 'text', fallback: '—', role: 'display' },
    ],
  }
}

function validateBinding(raw: unknown, path: string, errors: string[]): void {
  const binding = bag(raw, path, errors)
  if (!binding) return
  text(binding.source, `${path}.source`, errors, 40)
  text(binding.field, `${path}.field`, errors, 60)
  if (binding.aggregate !== undefined) oneOf(binding.aggregate, `${path}.aggregate`, errors, AGGREGATES)
  if (binding.format !== undefined) oneOf(binding.format, `${path}.format`, errors, FORMATS)
  if (binding.decimals !== undefined) int(binding.decimals, `${path}.decimals`, errors, 0, 4)
  if (binding.prefix !== undefined) text(binding.prefix, `${path}.prefix`, errors, 8)
  if (binding.suffix !== undefined) text(binding.suffix, `${path}.suffix`, errors, 8)
  if (binding.fallback !== undefined) text(binding.fallback, `${path}.fallback`, errors, 80)
  if (binding.visibleWhen !== undefined) {
    const when = bag(binding.visibleWhen, `${path}.visibleWhen`, errors)
    if (when) {
      text(when.field, `${path}.visibleWhen.field`, errors, 60)
      oneOf(when.op, `${path}.visibleWhen.op`, errors, ['eq', 'neq', 'gt', 'lt'] as const)
    }
  }
}

function validateBlocks(raw: unknown, path: string, errors: string[], depth: number, remaining: { count: number }): void {
  if (!Array.isArray(raw)) {
    errors.push(`${path} must be an array`)
    return
  }
  if (depth > WIDGET_LIMITS.depth.max) {
    errors.push(`${path} nests deeper than ${WIDGET_LIMITS.depth.max} groups`)
    return
  }
  for (const [index, entry] of raw.entries()) {
    const itemPath = `${path}[${index}]`
    remaining.count -= 1
    if (remaining.count < 0) {
      errors.push(`${path} exceeds ${WIDGET_LIMITS.blocks.max} blocks`)
      return
    }
    const block = bag(entry, itemPath, errors)
    if (!block) continue
    const kind = block.kind
    switch (kind) {
      case 'label':
        text(block.text, `${itemPath}.text`, errors, 80)
        if (block.role !== undefined) oneOf(block.role, `${itemPath}.role`, errors, ['eyebrow', 'caption'] as const)
        break
      case 'text':
        text(block.fallback, `${itemPath}.fallback`, errors, 120)
        oneOf(block.role, `${itemPath}.role`, errors, TEXT_ROLES)
        if (block.align !== undefined) oneOf(block.align, `${itemPath}.align`, errors, ALIGNS)
        if (block.binding !== undefined) validateBinding(block.binding, `${itemPath}.binding`, errors)
        break
      case 'richtext':
        if (!Array.isArray(block.spans) || block.spans.length === 0) errors.push(`${itemPath}.spans must be a non-empty array`)
        break
      case 'number':
        validateBinding(block.binding, `${itemPath}.binding`, errors)
        if (block.max !== undefined) num(block.max, `${itemPath}.max`, errors, 1, 1_000_000)
        break
      case 'chart':
        oneOf(block.variant, `${itemPath}.variant`, errors, CHART_VARIANTS)
        validateBinding(block.binding, `${itemPath}.binding`, errors)
        if (block.segments !== undefined) {
          int(block.segments, `${itemPath}.segments`, errors, WIDGET_LIMITS.segments.min, WIDGET_LIMITS.segments.max)
        }
        break
      case 'icon':
        if (block.asset !== undefined) text(block.asset, `${itemPath}.asset`, errors, 60)
        if (block.from !== undefined) validateBinding(block.from, `${itemPath}.from`, errors)
        break
      case 'icons':
        if (block.binding !== undefined) validateBinding(block.binding, `${itemPath}.binding`, errors)
        int(block.size, `${itemPath}.size`, errors, 8, 96)
        break
      case 'image':
        oneOf(block.fit, `${itemPath}.fit`, errors, ['cover', 'contain'] as const)
        if (block.binding !== undefined) validateBinding(block.binding, `${itemPath}.binding`, errors)
        break
      case 'shape':
        oneOf(block.shape, `${itemPath}.shape`, errors, SHAPES)
        if (block.fill !== undefined && (typeof block.fill !== 'string' || !HEX.test(block.fill))) {
          errors.push(`${itemPath}.fill must be a hex colour`)
        }
        break
      case 'list':
        validateBinding(block.binding, `${itemPath}.binding`, errors)
        int(block.rows, `${itemPath}.rows`, errors, WIDGET_LIMITS.rows.min, WIDGET_LIMITS.rows.max)
        oneOf(block.template, `${itemPath}.template`, errors, LIST_TEMPLATES)
        break
      case 'group':
        oneOf(block.direction, `${itemPath}.direction`, errors, DIRECTIONS)
        oneOf(block.align, `${itemPath}.align`, errors, GROUP_ALIGNS)
        num(block.gap, `${itemPath}.gap`, errors, WIDGET_LIMITS.gap.min, WIDGET_LIMITS.gap.max)
        validateBlocks(block.blocks, `${itemPath}.blocks`, errors, depth + 1, remaining)
        break
      case 'button':
        text(block.label, `${itemPath}.label`, errors, 40)
        if (block.style !== undefined) oneOf(block.style, `${itemPath}.style`, errors, BUTTON_STYLES)
        break
      case 'plugin':
        text(block.pluginId, `${itemPath}.pluginId`, errors, 60)
        text(block.entry, `${itemPath}.entry`, errors, 60)
        break
      case 'spacer':
        num(block.flex, `${itemPath}.flex`, errors, 0, 100)
        break
      case 'layer':
        validateBlocks(block.blocks, `${itemPath}.blocks`, errors, depth + 1, remaining)
        break
      default:
        errors.push(`${itemPath}.kind is not a known block kind`)
    }
  }
}

/** Structural + range validation. Collects every problem, never throws. */
export function validateWidget(value: unknown): Validation {
  const errors: string[] = []
  if (!isBag(value)) return { ok: false, errors: ['widget must be an object'] }

  if (value.v !== WIDGET_VERSION) errors.push(`v must be ${WIDGET_VERSION}`)
  if (typeof value.id !== 'string' || !SLUG.test(value.id)) errors.push('id must be a short slug')
  text(value.name, 'name', errors, WIDGET_LIMITS.name.max)
  oneOf(value.surface, 'surface', errors, ['cover', 'main', 'both'] as const)
  oneOf(value.size, 'size', errors, SIZES)
  oneOf(value.recipe, 'recipe', errors, RECIPES)
  oneOf(value.tone, 'tone', errors, TONES)
  oneOf(value.layout, 'layout', errors, LAYOUTS)

  const art = bag(value.artDirection, 'artDirection', errors)
  if (art) {
    oneOf(art.density, 'artDirection.density', errors, DENSITIES)
    if (art.focalPoint !== undefined) point(art.focalPoint, 'artDirection.focalPoint', errors)
  }

  const frame = bag(value.frame, 'frame', errors)
  if (frame) {
    oneOf(frame.background, 'frame.background', errors, FRAME_BACKGROUNDS)
    oneOf(frame.mask, 'frame.mask', errors, MASKS)
    if (frame.material !== undefined) oneOf(frame.material, 'frame.material', errors, MATERIALS)
    oneOf(frame.shadow, 'frame.shadow', errors, SHADOWS)
    int(frame.border, 'frame.border', errors, WIDGET_LIMITS.border.min, WIDGET_LIMITS.border.max)
    num(frame.radius, 'frame.radius', errors, WIDGET_LIMITS.radius.min, WIDGET_LIMITS.radius.max)
    num(frame.padding, 'frame.padding', errors, WIDGET_LIMITS.padding.min, WIDGET_LIMITS.padding.max)
    if (frame.overlay !== undefined) num(frame.overlay, 'frame.overlay', errors, 0, 1)
  }

  if (!isBag(value.style)) errors.push('style must be an object')

  const remaining = { count: WIDGET_LIMITS.blocks.max }
  if (!Array.isArray(value.blocks) || value.blocks.length === 0) {
    errors.push('blocks must be a non-empty array')
  } else {
    validateBlocks(value.blocks, 'blocks', errors, 0, remaining)
  }

  return { ok: errors.length === 0, errors }
}

export function isWidgetDoc(value: unknown): value is WidgetDoc {
  return validateWidget(value).ok
}

/** A binding as authored, used by fixtures and tests. */
export type { Binding, Block }
