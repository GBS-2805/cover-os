import type { ImageTreatment, LayoutDoc, ScreenId, Surface, TextArt, ThemeDoc, WidgetDoc } from './documents'
import type { PluginNode } from './plugins'

export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface TextStyle {
  family: string
  size: number
  weight: number
  tracking?: number
  lineHeight?: number
  uppercase?: boolean
  /** The ink, when the node carries one; otherwise the painter inherits it. */
  color?: string
  /** P8: the art the painter gives the text — an ink fill, an outline of that ink, or a fade. */
  art?: TextArt
  /**
   * The text's own shadow, when the surface gives it a depth: an offset and a blur in px, the way a
   * raised or pressed piece casts one.
   */
  shadow?: string
  /**
   * The edge the line sits on, when the node names one: `top` or `bottom` pads by the
   * prototype's 24 px floor and aligns to that edge; absent or `mid` centres it.
   */
  va?: 'top' | 'mid' | 'bottom'
}

export interface TextMetrics {
  width: number
  height: number
  lines: number
}

export interface RenderContext {
  surface: Surface
  screen: ScreenId
  theme: ThemeDoc
  /** Resolve a document path through the cascade. */
  resolve<T>(path: string): T
  measure: (text: string, style: TextStyle) => TextMetrics
}

/** The authored block a node was built from, when its surface has one (the cover face). */
export interface NodeOrigin {
  id: string
  type: string
  /** `col,row,w,h` of the block's grid quad, as the face addresses it. */
  cell: string
  /**
   * What a bound piece is showing, as text, when a live tick supplied it. A dot matrix paints
   * dots rather than letters, so this is the only machine-readable copy of its reading.
   */
  reading?: string
  /**
   * The piece's motion, when the surface that built it carries one. A surface that animates its own
   * pieces — the cover face — writes this onto the block wrapper; other surfaces never set it.
   */
  motion?: string
  /** The tween the piece's motion runs on, when it names one: its duration in ms and the CSS timing function. */
  motionDur?: number
  motionEase?: string
  /** The delay before the piece's motion starts, in ms; absent starts it at once. */
  motionDelay?: number
}

/** The shader programs a raster node can run. One at a time; the list is the budget. */
export type RasterShader = 'noise'

/** A raster node's uniforms, in the units the shader declares them. */
export interface RasterParams {
  /** Grain strength, 0–100; the shader maps it to 0–0.5 alpha, as the still does. */
  grain: number
  /** The determinism knob: the same seed paints the same still and the same first frame. */
  seed: number
}

export type RenderNode = {
  origin?: NodeOrigin
  /** The corner radius in px, when the surface that built the node carries one. */
  radius?: number
  /** The node's alpha, when the surface that built the node carries one. */
  opacity?: number
  /**
   * The node's own shadow, when the surface gives it a depth (a raised or pressed fill). A filled shape
   * paints it as `box-shadow`; other kinds ignore it.
   */
  shadow?: string
} & (
  | { kind: 'group'; rect: Rect; children: readonly RenderNode[]; stack?: { id: string; focus?: string; pinned?: boolean; locked?: boolean } }
  | { kind: 'text'; rect: Rect; text: string; role: string; style?: TextStyle }
  | {
      kind: 'image'
      rect: Rect
      assetId: string
      fit: 'cover' | 'contain'
      treatment?: ImageTreatment
      /** A resolved asset URL, when the surface that built the node ships one. */
      src?: string
      /**
       * The frame's crop zoom in percent, 100–300: 100 is the whole picture, 150 shows the middle half. Applies to a
       * `cover` fit; a `contain` image is never cropped. Absent is 100.
       */
      crop?: number
      /** Where the crop is centred across the frame, 0–100; absent is 50, the middle. */
      focus?: number
      /** The shape the frame is clipped to, in place of its corner radius; absent keeps the corner. */
      mask?: 'none' | 'circle' | 'arch'
      /** A `#rrggbb` colour the picture is toned with; absent paints the picture as it is. */
      palette?: string
      /** A dark wash up from the bottom edge, so words laid over the picture keep their contrast. */
      scrim?: boolean
    }
  | {
      kind: 'shape'
      rect: Rect
      shape: 'rule' | 'rect' | 'dot' | 'badge' | 'ring' | 'dots' | 'triangle'
      fill?: string
      /**
       * Ring gauge: `value` of `max`, drawn `thickness` px in from the edge, over a faint
       * `track` when the node carries one. A `dotted` ring paints its arc as dots instead of
       * a solid band.
       */
      ring?: { value: number; max: number; thickness: number; track?: string; dotted?: boolean }
      /** Dot row: `on` of `count` dots lit, or `text` drawn as a dot matrix. */
      dots?: { count: number; on: number; text?: string }
    }
  | { kind: 'widget'; rect: Rect; widget: WidgetDoc }
  | { kind: 'plugin'; rect: Rect; pluginId: string; props: import('./plugins').JsonObject; node: PluginNode }
  | { kind: 'native-widget'; rect: Rect; hostId: string }
  | { kind: 'apps'; rect: Rect; page?: 'grid' | 'list' }
  /**
   * One shader on one canvas, inside the same tree the painter draws. `still` is the deterministic
   * fallback — no WebGL2, a lost context, a failed program, or reduced motion — so the node always
   * paints something and a saved face never depends on a GPU.
   */
  | { kind: 'raster'; rect: Rect; shader: RasterShader; params: RasterParams; still?: string }
)

/** The raster arm of `RenderNode`, named so the painter can take one without narrowing the whole union. */
export type RasterNode = Extract<RenderNode, { kind: 'raster' }>

export interface A11yNode {
  role: string
  label?: string
  alt?: string
  hidden?: boolean
  focusable?: boolean
  children?: readonly A11yNode[]
}

export interface CompositionRenderer {
  /**
   * The surfaces whose compose path this renderer paints. `composeEntry` reports
   * this declaration, so a renderer that claims a surface it does not paint is a
   * false statement in Settings diagnostics. A surface with its own painter (the
   * ported cover face) is declared by that painter, not here.
   */
  surfaces: readonly Surface[]
  render(layout: LayoutDoc, screen: ScreenId, context: RenderContext): RenderNode
}

export interface WidgetRenderer {
  render(widget: WidgetDoc, context: RenderContext): RenderNode
}

export interface LegacyAdapter {
  renderHome(context: RenderContext): RenderNode
  renderWidget(widgetId: string, context: RenderContext): RenderNode
}

export type HitTest = (root: RenderNode, point: Point) => readonly RenderNode[]
export type AccessibilityTree = (root: RenderNode) => A11yNode
