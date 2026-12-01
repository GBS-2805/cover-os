/**
 * LayoutDoc v2: the authorable composition document.
 *
 * Same contract shape as `schema/theme.ts`: a version constant, authorable
 * limits, defaults seeded from what the shell already renders, and a validator
 * that collects every problem instead of throwing. Unknown fields are tolerated
 * so a newer document passes through an older build unchanged.
 */
import { isNodeId, makeNodeId, parseNodeId } from '../contracts/documents'
import type { LayoutDoc, Layer, LayerKind, ScreenId, Surface } from '../contracts/documents'

export const LAYOUT_VERSION = 2 as const

export const LAYOUT_LIMITS = {
  cols: { min: 1, max: 32 },
  rows: { min: 1, max: 32 },
  layers: { min: 0, max: 64 },
  margin: { min: 0, max: 96 },
  gutter: { min: 0, max: 64 },
  baseline: { min: 4, max: 20 },
  safeArea: { min: 0, max: 96 },
  opacity: { min: 0, max: 1 },
  rotation: { min: -180, max: 180 },
  z: { min: 0, max: 999 },
  scale: { min: 0.1, max: 4 },
  radius: { min: 0, max: 96 },
  duration: { min: 0, max: 60 },
} as const

export interface Validation {
  ok: boolean
  errors: string[]
}

const SCREENS: readonly ScreenId[] = ['home', 'lock', 'shade', 'drawer', 'recents', 'split', 'folder', 'search', 'quick']
const KINDS: readonly LayerKind[] = [
  'apps',
  'widget',
  'text',
  'shape',
  'image',
  'status',
  'dock',
  'gesture',
  'folder',
  'plugin',
  'native-widget',
  'stack',
]
const SHAPES = ['rule', 'rect', 'dot', 'badge'] as const
const ANCHORS = {
  x: ['left', 'center', 'right'],
  y: ['top', 'center', 'bottom'],
} as const
const SNAP = ['grid', 'baseline', 'free'] as const
const NEGATIVE_SPACE = ['low', 'medium', 'high'] as const
const SYMMETRY = ['symmetric', 'asymmetric'] as const
const STACK_MODES = ['swipe', 'rotate'] as const

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/i
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGB = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i

const isBag = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isColour = (value: unknown) => typeof value === 'string' && (HEX.test(value) || RGB.test(value))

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

function oneOf(value: unknown, path: string, errors: string[], allowed: readonly unknown[]): void {
  if (!allowed.includes(value)) errors.push(`${path} must be one of ${allowed.join(', ')}`)
}

function text(value: unknown, path: string, errors: string[], max: number): void {
  if (typeof value !== 'string' || value.length === 0 || value.length > max) {
    errors.push(`${path} must be a string of 1–${max} characters`)
  }
}

function rect(value: unknown, path: string, errors: string[]): void {
  const box = bag(value, path, errors)
  if (!box) return
  num(box.x, `${path}.x`, errors, 0, 100)
  num(box.y, `${path}.y`, errors, 0, 100)
  num(box.w, `${path}.w`, errors, 1, 100)
  num(box.h, `${path}.h`, errors, 1, 100)
}

function point(value: unknown, path: string, errors: string[]): void {
  const p = bag(value, path, errors)
  if (!p) return
  num(p.x, `${path}.x`, errors, 0, 1)
  num(p.y, `${path}.y`, errors, 0, 1)
}

/** A complete document for one surface, seeded from the shipped shell. */
export function layoutDefaults(surface: Surface): LayoutDoc {
  const home: Layer[] = [
    {
      id: 'apps',
      nodeId: makeNodeId('home', 'apps/grid'),
      kind: 'apps',
      rect: { x: 6, y: 22, w: 88, h: 52 },
      rotation: 0,
      scale: { x: 1, y: 1 },
      skew: { x: 0, y: 0 },
      opacity: 1,
      blend: 'normal',
      z: 10,
      anchor: { x: 'center', y: 'top' },
      constraints: {},
      props: { kind: 'apps', page: 'grid', showLabels: true },
    },
    {
      id: 'dock',
      nodeId: makeNodeId('home', 'dock'),
      kind: 'dock',
      rect: { x: 10, y: 84, w: 80, h: 10 },
      rotation: 0,
      scale: { x: 1, y: 1 },
      skew: { x: 0, y: 0 },
      opacity: 1,
      blend: 'normal',
      z: 20,
      anchor: { x: 'center', y: 'bottom' },
      constraints: {},
      props: { kind: 'dock' },
    },
    {
      id: 'gesture',
      kind: 'gesture',
      rect: { x: 38, y: 96, w: 24, h: 2 },
      rotation: 0,
      scale: { x: 1, y: 1 },
      skew: { x: 0, y: 0 },
      opacity: 1,
      blend: 'normal',
      z: 30,
      anchor: { x: 'center', y: 'bottom' },
      constraints: {},
      props: { kind: 'gesture' },
    },
  ]

  const screens = Object.fromEntries(
    SCREENS.map((screen) => [
      screen,
      {
        background: { color: '#0B0C11' },
        layers: screen === 'home' ? home : [],
      },
    ]),
  ) as unknown as LayoutDoc['screens']

  return {
    v: LAYOUT_VERSION,
    surface,
    screens,
    grid: { cols: 16, rows: 32, gutter: 0, margin: 24, baseline: 8, snap: 'grid', visible: false },
    pageGrid: {},
    stacks: [],
    artDirection: { recipe: 'blank', negativeSpace: 'medium', symmetry: 'asymmetric' },
    safeArea: { top: 0, bottom: 0, sides: 0 },
  }
}

function validateLayer(raw: unknown, path: string, errors: string[], seen: Set<string>): void {
  const layer = bag(raw, path, errors)
  if (!layer) return

  if (typeof layer.id !== 'string' || !SLUG.test(layer.id)) errors.push(`${path}.id must be a short slug`)
  else if (seen.has(layer.id)) errors.push(`${path}.id must be unique`)
  else seen.add(layer.id)

  if (layer.nodeId !== undefined && !isNodeId(layer.nodeId)) {
    errors.push(`${path}.nodeId must be a screen/layer path`)
  }
  oneOf(layer.kind, `${path}.kind`, errors, KINDS)
  rect(layer.rect, `${path}.rect`, errors)
  num(layer.rotation, `${path}.rotation`, errors, LAYOUT_LIMITS.rotation.min, LAYOUT_LIMITS.rotation.max)
  num(layer.opacity, `${path}.opacity`, errors, LAYOUT_LIMITS.opacity.min, LAYOUT_LIMITS.opacity.max)
  int(layer.z, `${path}.z`, errors, LAYOUT_LIMITS.z.min, LAYOUT_LIMITS.z.max)
  oneOf(layer.blend, `${path}.blend`, errors, ['normal', 'multiply', 'screen', 'overlay'] as const)

  const scale = bag(layer.scale, `${path}.scale`, errors)
  if (scale) {
    num(scale.x, `${path}.scale.x`, errors, LAYOUT_LIMITS.scale.min, LAYOUT_LIMITS.scale.max)
    num(scale.y, `${path}.scale.y`, errors, LAYOUT_LIMITS.scale.min, LAYOUT_LIMITS.scale.max)
  }
  const skew = bag(layer.skew, `${path}.skew`, errors)
  if (skew) {
    num(skew.x, `${path}.skew.x`, errors, -45, 45)
    num(skew.y, `${path}.skew.y`, errors, -45, 45)
  }
  const anchor = bag(layer.anchor, `${path}.anchor`, errors)
  if (anchor) {
    oneOf(anchor.x, `${path}.anchor.x`, errors, ANCHORS.x)
    oneOf(anchor.y, `${path}.anchor.y`, errors, ANCHORS.y)
  }
  if (layer.constraints !== undefined) {
    const constraints = bag(layer.constraints, `${path}.constraints`, errors)
    if (constraints) {
      for (const key of ['minW', 'minH', 'maxW', 'maxH'] as const) {
        if (constraints[key] !== undefined) num(constraints[key], `${path}.constraints.${key}`, errors, 0, 100)
      }
    }
  }

  const props = bag(layer.props, `${path}.props`, errors)
  if (!props) return
  if (props.kind !== layer.kind) errors.push(`${path}.props.kind must match ${String(layer.kind)}`)
  switch (layer.kind) {
    case 'apps':
      if (props.page !== undefined) oneOf(props.page, `${path}.props.page`, errors, ['grid', 'list'] as const)
      break
    case 'widget':
      text(props.widgetId, `${path}.props.widgetId`, errors, 60)
      break
    case 'text':
      text(props.text, `${path}.props.text`, errors, 240)
      break
    case 'shape':
      oneOf(props.shape, `${path}.props.shape`, errors, SHAPES)
      if (props.fill !== undefined && !isColour(props.fill)) errors.push(`${path}.props.fill must be a colour`)
      break
    case 'image':
      if (props.fit !== undefined) oneOf(props.fit, `${path}.props.fit`, errors, ['cover', 'contain'] as const)
      break
    case 'folder':
      text(props.folderId, `${path}.props.folderId`, errors, 60)
      break
    case 'widget':
      text(props.widgetId, `${path}.props.widgetId`, errors, 60)
      if (props.size !== undefined) oneOf(props.size, `${path}.props.size`, errors, ['small', 'medium', 'large', 'lock'] as const)
      break
    case 'plugin':
      text(props.pluginId, `${path}.props.pluginId`, errors, 60)
      text(props.entry, `${path}.props.entry`, errors, 60)
      break
    case 'native-widget':
      text(props.hostId, `${path}.props.hostId`, errors, 80)
      break
    case 'stack':
      if (props.label !== undefined) text(props.label, `${path}.props.label`, errors, 60)
      if (props.focus !== undefined) text(props.focus, `${path}.props.focus`, errors, 80)
      for (const key of ['pinned', 'locked'] as const) {
        if (props[key] !== undefined && typeof props[key] !== 'boolean') errors.push(`${path}.props.${key} must be a boolean`)
      }
      break
    default:
      break
  }
}

function validateScreen(raw: unknown, path: string, errors: string[]): void {
  const screen = bag(raw, path, errors)
  if (!screen) return
  const background = bag(screen.background, `${path}.background`, errors)
  if (background) {
    if (background.color !== undefined && !isColour(background.color)) {
      errors.push(`${path}.background.color must be a colour`)
    }
    if (background.overlay !== undefined) num(background.overlay, `${path}.background.overlay`, errors, 0, 1)
  }
  if (!Array.isArray(screen.layers)) {
    errors.push(`${path}.layers must be an array`)
    return
  }
  if (screen.layers.length > LAYOUT_LIMITS.layers.max) {
    errors.push(`${path}.layers must contain at most ${LAYOUT_LIMITS.layers.max} layers`)
  }
  const seen = new Set<string>()
  screen.layers.forEach((layer, index) => validateLayer(layer, `${path}.layers[${index}]`, errors, seen))
}

/** Structural + range validation. Collects every problem, never throws. */
export function validateLayout(value: unknown): Validation {
  const errors: string[] = []
  if (!isBag(value)) return { ok: false, errors: ['layout must be an object'] }

  if (value.v !== LAYOUT_VERSION) errors.push(`v must be ${LAYOUT_VERSION}`)
  oneOf(value.surface, 'surface', errors, ['cover', 'main'] as const)

  const screens = bag(value.screens, 'screens', errors)
  if (screens) {
    for (const screen of SCREENS) {
      if (!(screen in screens)) errors.push(`screens.${screen} is required`)
      else validateScreen(screens[screen], `screens.${screen}`, errors)
    }
    for (const extra of Object.keys(screens)) {
      if (!SCREENS.includes(extra as ScreenId)) errors.push(`screens.${extra} is not a known screen`)
    }
  }

  const grid = bag(value.grid, 'grid', errors)
  if (grid) {
    int(grid.cols, 'grid.cols', errors, LAYOUT_LIMITS.cols.min, LAYOUT_LIMITS.cols.max)
    int(grid.rows, 'grid.rows', errors, LAYOUT_LIMITS.rows.min, LAYOUT_LIMITS.rows.max)
    num(grid.gutter, 'grid.gutter', errors, LAYOUT_LIMITS.gutter.min, LAYOUT_LIMITS.gutter.max)
    num(grid.margin, 'grid.margin', errors, LAYOUT_LIMITS.margin.min, LAYOUT_LIMITS.margin.max)
    num(grid.baseline, 'grid.baseline', errors, LAYOUT_LIMITS.baseline.min, LAYOUT_LIMITS.baseline.max)
    oneOf(grid.snap, 'grid.snap', errors, SNAP)
    if (typeof grid.visible !== 'boolean') errors.push('grid.visible must be a boolean')
  }

  if (!isBag(value.pageGrid)) errors.push('pageGrid must be an object')

  if (!Array.isArray(value.stacks)) errors.push('stacks must be an array')
  else {
    if (value.stacks.length > 12) errors.push('stacks must contain at most 12 entries')
    value.stacks.forEach((raw, index) => {
      const path = `stacks[${index}]`
      const stack = bag(raw, path, errors)
      if (!stack) return
      if (typeof stack.id !== 'string' || !SLUG.test(stack.id)) errors.push(`${path}.id must be a short slug`)
      if (!Array.isArray(stack.widgetIds) || stack.widgetIds.length > 12) {
        errors.push(`${path}.widgetIds must be an array of at most 12 ids`)
      }
      oneOf(stack.mode, `${path}.mode`, errors, STACK_MODES)
      if (stack.interval !== undefined) num(stack.interval, `${path}.interval`, errors, 1, 120)
    })
  }

  const art = bag(value.artDirection, 'artDirection', errors)
  if (art) {
    text(art.recipe, 'artDirection.recipe', errors, 40)
    if (art.focalPoint !== undefined) point(art.focalPoint, 'artDirection.focalPoint', errors)
    oneOf(art.negativeSpace, 'artDirection.negativeSpace', errors, NEGATIVE_SPACE)
    oneOf(art.symmetry, 'artDirection.symmetry', errors, SYMMETRY)
  }

  const safe = bag(value.safeArea, 'safeArea', errors)
  if (safe) {
    for (const key of ['top', 'bottom', 'sides'] as const) {
      num(safe[key], `safeArea.${key}`, errors, LAYOUT_LIMITS.safeArea.min, LAYOUT_LIMITS.safeArea.max)
    }
  }

  return { ok: errors.length === 0, errors }
}

export function isLayoutDoc(value: unknown): value is LayoutDoc {
  return validateLayout(value).ok
}

/** Every node id in a document, with the screen it belongs to. */
export function layoutNodeIds(doc: LayoutDoc): { id: string; screen: ScreenId; layer: string }[] {
  const out: { id: string; screen: ScreenId; layer: string }[] = []
  for (const screen of SCREENS) {
    for (const layer of doc.screens[screen].layers) {
      if (!layer.nodeId) continue
      const { screen: parsed, path } = parseNodeId(layer.nodeId)
      out.push({ id: layer.nodeId, screen: parsed, layer: path })
    }
  }
  return out
}
