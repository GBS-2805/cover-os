/**
 * The five authored documents.
 *
 * Phase 0 fixes these interfaces only. Validators, defaults, migrations and
 * renderers belong to the phase that owns each document.
 */
import type { CompositionRecipeId, DesignPrinciples } from './design'
import type { DataSourceId } from './data'
import type { Action } from './actions'
import type { JsonObject } from './plugins'

export type Surface = 'cover' | 'main'

/**
 * A stable address for one authored layer: `screen/layer/…`.
 *
 * Motion targets, Studio selection, plugin slots and widget bindings all need
 * to point at the same layer across edits, so identity is a path rather than
 * an array index. The path half is lowercase words separated by `/`.
 */
export type NodeId = `${ScreenId}/${string}`

const SCREEN_IDS: readonly ScreenId[] = [
  'home',
  'lock',
  'shade',
  'drawer',
  'recents',
  'split',
  'folder',
  'search',
  'quick',
]

const NODE_PATH = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/

export function makeNodeId(screen: ScreenId, path: string): NodeId {
  return `${screen}/${path}` as NodeId
}

export function isNodeId(value: unknown): value is NodeId {
  if (typeof value !== 'string') return false
  const slash = value.indexOf('/')
  if (slash === -1) return false
  const screen = value.slice(0, slash) as ScreenId
  return SCREEN_IDS.includes(screen) && NODE_PATH.test(value.slice(slash + 1))
}

export function parseNodeId(id: NodeId): { screen: ScreenId; path: string } {
  const slash = id.indexOf('/')
  return { screen: id.slice(0, slash) as ScreenId, path: id.slice(slash + 1) }
}

export type ScreenId =
  | 'home'
  | 'lock'
  | 'shade'
  | 'drawer'
  | 'recents'
  | 'split'
  | 'folder'
  | 'search'
  | 'quick'

export type BlendMode = 'normal' | 'multiply' | 'screen' | 'overlay'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export type StyleValue = string | number | boolean | null
export type StyleOverrides = Record<string, StyleValue>

export interface ImageTreatment {
  fit?: 'cover' | 'contain'
  mask?: string
  overlay?: number
  grayscale?: number
  duotone?: readonly [string, string]
  halftone?: number
  grain?: number
  blur?: number
  blend?: BlendMode
}

/**
 * P8: how display type is painted. `fill` is the ink a word already had; `outline` draws that ink as an
 * edge; `gradient` fades it out along the line. One vocabulary for both surfaces (`src/os/typeArt.ts`).
 */
export type TextArt = 'fill' | 'outline' | 'gradient'

export type TextRole = 'display' | 'title' | 'body' | 'caption' | 'eyebrow' | 'folio'

export type ThemeLayout = {
  iconSize: 'small' | 'medium' | 'large'
  iconShape: 'auto' | 'rounded' | 'circle' | 'square'
  /** Home-tile label multiplier, matching Settings.appLabelScale. */
  appLabelScale: number
  appLabels: boolean
}

export type SceneTone = 'ink' | 'paper' | 'accent' | 'glass' | 'line'

type SceneLayerBase = {
  id: string
  /** Stable address; see NodeId above. */
  nodeId?: NodeId
  /** Position and size are percentages of the scene canvas. */
  x: number
  y: number
  w: number
  h: number
  rotation?: number
  opacity?: number
}

export type SceneLayer = SceneLayerBase &
  (
    | { kind: 'text'; text: string; label?: string; role?: TextRole; align?: 'left' | 'center' | 'right'; tone?: SceneTone }
    | { kind: 'card'; eyebrow?: string; title: string; body?: string; image?: string; tone?: SceneTone }
    | { kind: 'metric'; label: string; value: string; caption?: string; chart?: 'bars' | 'spark' | 'none'; tone?: SceneTone }
    | { kind: 'media'; label?: string; fallbackTitle?: string; fallbackArtist?: string; tone?: SceneTone }
    | { kind: 'orb'; color?: string; color2?: string; shape?: 'orb' | 'blob' | 'sphere'; blur?: number }
    | { kind: 'illustration'; variant: 'orbit' | 'route' | 'wave' | 'ticket'; color?: string }
    | { kind: 'timer'; label?: string; minutes: number; progress: number; tone?: SceneTone }
    | { kind: 'waveform'; label?: string; bars: number; color?: string }
    | {
        kind: 'instrument'
        title?: string
        rows: readonly { label: string; value: string; unit?: string }[]
        chart?: 'bars' | 'none'
        tone?: SceneTone
      }
    | { kind: 'image'; wallpaper: string; fit?: 'cover' | 'contain'; overlay?: number; radius?: number }
    | { kind: 'clock'; face?: string; label?: string; scale?: number }
    | { kind: 'apps'; columns?: number; labels?: boolean }
  )

export interface SceneDoc {
  v: 1
  name?: string
  /** False keeps the authored scene ready but returns Home to the legacy zones. */
  active?: boolean
  /** Keep the seeded dock for launching apps while the custom scene is shown. */
  dock: boolean
  layers: readonly SceneLayer[]
}

export interface LockComposition {
  layout: 'classic' | 'stacked' | 'editorial' | 'alarm'
  clockScale: number
}

export interface ThemeDoc {
  v: 2
  mode: 'dark' | 'light'
  color: {
    bg: string
    surface: string
    surfaceAlt: string
    ink: string
    inkMuted: string
    line: string
    accent: string
    accentAlt: string
    /** State-layer opacities for ink at rest, hover, focus, pressed and dragged. */
    state: { rest: number; hover: number; focus: number; pressed: number; dragged: number }
  }
  type: {
    families: { sans: string; display: string; mono: string }
    scale: number
    steps: { display: number; title: number; body: number; caption: number }
    displayWeight: 400 | 500 | 600 | 700
    tracking: number
    uppercaseLabels: boolean
    lineHeight: number
    /** The art the display steps wear; absent is `fill`, which is what every earlier document means. */
    art?: TextArt
    axes?: Record<string, number>
    opentype?: readonly string[]
  }
  geometry: {
    corner: 'soft' | 'round' | 'square' | 'custom'
    radii: { tile: number; card: number; sheet: number }
    border: 0 | 1 | 2 | 3
    ruleOpacity: number
    shadow: 'none' | 'hard' | 'soft'
  }
  density: 'airy' | 'compact' | 'custom'
  spacing: { unit: number; gutter: number; margin: number; baseline: number }
  motion: { speed: number; spring: 'soft' | 'snappy' | 'none'; reduced: boolean }
  /**
   * P9: the tap-target floor the shell audits itself against, in px. Absent is 44, which is the floor this
   * build ships and the one the cover's own document defaults to.
   */
  a11y?: { targets: number }
  /**
   * P9: the limits this surface holds itself to. `frameBudget` is the frame it measures its own drawing against,
   * in ms; absent is 16, one frame of a 60 Hz display. `effects` is how many animations it may run at once;
   * absent is 2, the cap this build ships. Both readings report what was measured, not what was asked for.
   */
  performance?: { frameBudget?: number; effects?: number }
  principles: DesignPrinciples
  icons: 'soft' | 'pixel' | 'mono' | { assetPack: string }
  /** Optional Home layout tokens. Presets omit them so applying a look keeps
   * the surface's current Home layout; a Settings-derived document carries
   * them, and an explicit Studio edit writes all four. */
  layout?: ThemeLayout
  /** Optional reference-screen composition. Absent means the legacy Home zones. */
  scene?: SceneDoc
  /** Optional lock/clock composition; absent keeps the classic lock screen. */
  lock?: LockComposition
  wallpaper: { id: string; dim: number; custom?: string; grain?: number }
  direction?: 'ltr' | 'rtl'
  perAppIcons?: Record<string, string>
}

export type LayerKind =
  | 'apps'
  | 'widget'
  | 'text'
  | 'shape'
  | 'image'
  | 'status'
  | 'dock'
  | 'gesture'
  | 'folder'
  | 'plugin'
  | 'native-widget'
  | 'stack'

export type LayerProps =
  | { kind: 'apps'; page?: 'grid' | 'list'; showLabels?: boolean }
  | { kind: 'widget'; widgetId: string; size?: WidgetSize }
  | { kind: 'text'; text: string; role?: TextRole; align?: 'left' | 'center' | 'right'; maxLines?: number }
  | { kind: 'shape'; shape: 'rule' | 'rect' | 'dot' | 'badge'; fill?: string }
  | { kind: 'image'; assetId?: string; fit?: 'cover' | 'contain'; treatment?: ImageTreatment }
  | { kind: 'status' }
  | { kind: 'dock' }
  | { kind: 'gesture' }
  | { kind: 'folder'; folderId: string }
  | { kind: 'plugin'; pluginId: string; entry: string; props: JsonObject; fallback?: string }
  | { kind: 'native-widget'; hostId: string; packageName?: string }
  | { kind: 'stack'; label?: string; focus?: string; pinned?: boolean; locked?: boolean }

export interface Layer {
  id: string
  /** Stable address; see NodeId above. */
  nodeId?: NodeId
  kind: LayerKind
  rect: Rect
  rotation: number
  scale: { x: number; y: number }
  skew: { x: number; y: number }
  opacity: number
  blend: BlendMode
  mask?: string
  symbolId?: string
  z: number
  groupId?: string
  anchor: { x: 'left' | 'center' | 'right'; y: 'top' | 'center' | 'bottom' }
  constraints: { minW?: number; minH?: number; maxW?: number; maxH?: number }
  style?: StyleOverrides
  props: LayerProps
}

export interface ScreenComposition {
  background: {
    color?: string
    wallpaperId?: string
    imageAsset?: string
    overlay?: number
  }
  layers: readonly Layer[]
}

export interface LayoutDoc {
  v: 2
  surface: Surface
  screens: Record<ScreenId, ScreenComposition>
  grid: {
    cols: number
    rows: number
    gutter: number
    margin: number
    baseline: number
    snap: 'grid' | 'baseline' | 'free'
    visible: boolean
  }
  pageGrid: Record<string, Partial<LayoutDoc['grid']>>
  stacks: readonly {
    id: string
    widgetIds: readonly string[]
    mode: 'swipe' | 'rotate'
    interval?: number
  }[]
  artDirection: {
    recipe: CompositionRecipeId
    focalPoint?: { x: number; y: number }
    negativeSpace: 'low' | 'medium' | 'high'
    symmetry: 'symmetric' | 'asymmetric'
    /** Local Studio guide only; never rendered or exported. */
    referenceAsset?: string
  }
  safeArea: { top: number; bottom: number; sides: number }
}

export type WidgetSize = 'small' | 'medium' | 'large' | 'lock'

export type WidgetRecipeId =
  | 'metric'
  | 'index'
  | 'photo'
  | 'chart'
  | 'quote'
  | 'feed'
  | 'clock'
  | 'wallet'
  | 'custom'

export interface WidgetArtDirection {
  density: 'airy' | 'balanced' | 'dense'
  focalPoint?: { x: number; y: number }
}

export interface WidgetFrame {
  background: 'none' | 'solid' | 'image' | 'glass'
  fill?: string
  image?: string
  overlay?: number
  material?: 'flat' | 'glass' | 'grain'
  mask: 'none' | 'rounded' | 'circle' | 'arch' | 'cutout'
  border: number
  radius: number
  shadow: 'none' | 'hard' | 'soft'
  padding: number
}

export interface Binding {
  source: DataSourceId
  field: string
  aggregate?: 'count' | 'next' | 'sum' | 'latest' | 'top'
  format?: 'number' | 'percent' | 'time' | 'relative' | 'duration' | 'text'
  decimals?: number
  prefix?: string
  suffix?: string
  fallback?: string
  visibleWhen?: { field: string; op: 'eq' | 'neq' | 'gt' | 'lt'; value: string | number | boolean }
}

export type Block =
  | { kind: 'label'; text: string; role?: 'eyebrow' | 'caption' }
  | { kind: 'text'; binding?: Binding; fallback: string; role: TextRole; align?: 'left' | 'center' | 'right'; maxLines?: number }
  | { kind: 'richtext'; spans: readonly { text: string; role: TextRole; italic?: boolean; weight?: number }[] }
  | { kind: 'number'; binding: Binding; suffix?: string; ring?: boolean; max?: number }
  | { kind: 'chart'; variant: 'bar' | 'ring' | 'progress' | 'sparkline' | 'timeline' | 'bars'; binding: Binding; max?: number; segments?: number }
  | { kind: 'icon'; asset?: string; from?: Binding }
  | { kind: 'icons'; ids?: readonly string[]; binding?: Binding; size: number; labels?: boolean }
  | { kind: 'image'; binding?: Binding; asset?: string; fit: 'cover' | 'contain'; mask?: string; treatment?: ImageTreatment }
  | { kind: 'shape'; shape: 'rule' | 'rect' | 'dot' | 'badge'; fill?: string }
  | { kind: 'list'; binding: Binding; rows: number; template: 'index' | 'plain' | 'check' }
  | { kind: 'group'; direction: 'row' | 'column'; gap: number; align: 'start' | 'center' | 'end' | 'between'; blocks: readonly Block[] }
  | { kind: 'button'; label: string; action: Action; style?: 'solid' | 'ghost' }
  | { kind: 'plugin'; pluginId: string; entry: string; props: JsonObject; fallback?: string }
  | { kind: 'spacer'; flex: number }
  | { kind: 'layer'; rect: Rect; blocks: readonly Block[] }

export interface WidgetDoc {
  v: 1
  id: string
  name: string
  surface: Surface | 'both'
  size: WidgetSize
  freeSize?: { w: number; h: number }
  recipe: WidgetRecipeId
  artDirection: WidgetArtDirection
  tone: 'auto' | 'light' | 'dark' | 'tinted'
  frame: WidgetFrame
  layout: 'stack' | 'grid' | 'free'
  style: StyleOverrides
  blocks: readonly Block[]
}

export type EasingCurve = readonly [number, number, number, number]

export interface Transition {
  kind: 'fade' | 'slide' | 'scale' | 'rule-wipe' | 'none'
  duration: number
  easing: 'standard' | 'enter' | 'exit' | 'linear' | EasingCurve
  spring?: 'none' | 'soft' | 'snappy'
  distance: number
}

export interface MotionDoc {
  v: 1
  character: 'precise' | 'soft' | 'snappy' | 'cinematic'
  choreography: 'sequential' | 'together' | 'follow-through'
  /** Easing curves every authored transition resolves through. */
  easing: { standard: EasingCurve; decelerate: EasingCurve; accelerate: EasingCurve }
  /** Duration scale in ms; the design lint caps every value at 400 ms. */
  durations: { short: number; medium: number; long: number }
  page: Transition
  panel: Transition
  lock: Transition
  elements: readonly { target: string; enter: Transition; stagger: number }[]
  values: readonly { target: string; enter: Transition }[]
  press: { scale: number; haptic: 'none' | 'light' | 'medium' }
  reduceMotion: 'system' | 'always-off' | 'always-on'
}

/**
 * Material Design 2 motion defaults, adapted from Google Material Design 2
 * (m2.material.io, Apache License 2.0). Only the numeric specifications are
 * used: no Material component, component CSS, ripple or icon set is included,
 * and no Google trademark or endorsement is implied. See NOTICE.md.
 */
export const MATERIAL_MOTION = {
  easing: {
    standard: [0.4, 0, 0.2, 1],
    decelerate: [0, 0, 0.2, 1],
    accelerate: [0.4, 0, 1, 1],
  },
  durations: { short: 175, medium: 250, long: 350 },
} as const satisfies {
  easing: Record<'standard' | 'decelerate' | 'accelerate', EasingCurve>
  durations: { short: number; medium: number; long: number }
}

/**
 * Material Design 3 interaction-state opacities, adapted from Google Material
 * Design 3 (m3.material.io, Apache License 2.0): an ink layer over the surface
 * at rest 0, hover 8%, focus 10%, pressed 10% and dragged 16%. No Google
 * trademark or endorsement is implied. See NOTICE.md.
 */
export const MATERIAL_STATE_LAYERS = {
  rest: 0,
  hover: 0.08,
  focus: 0.1,
  pressed: 0.1,
  dragged: 0.16,
} as const

export interface AssetRef {
  id: string
  path: string
  sha256: string
  kind: 'image' | 'font' | 'icon' | 'texture'
  bytes?: number
}

export interface PackManifest {
  kind: 'lumen.pack'
  v: 1
  id: string
  name: string
  version: string
  documents: {
    theme?: ThemeDoc
    layout?: LayoutDoc
    widgets?: readonly WidgetDoc[]
    motion?: MotionDoc
  }
  assets: readonly AssetRef[]
  principles?: DesignPrinciples
  recipes?: readonly CompositionRecipeId[]
  referenceNotes?: string
  requires?: { plugins?: readonly string[] }
}

export interface SurfaceDocumentSet {
  theme: ThemeDoc
  layout: LayoutDoc
  widgets: readonly WidgetDoc[]
  motion: MotionDoc
}

/** P6: the ambient field behind a surface. A document, so it validates and recovers like the rest. */
export type BackgroundMode = 'none' | 'drift' | 'pulse' | 'rotate' | 'swirl'

export interface BackgroundDoc {
  mode: BackgroundMode
  /** 0–100; the renderer maps it to a loop duration. */
  speed: number
  /** 0–100; dot grain opacity. */
  grain: number
  /** 1–4 hex colours. */
  stops: string[]
  seed: number
}
