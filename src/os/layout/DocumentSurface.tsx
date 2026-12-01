/**
 * Paint a LayoutDoc as DOM through the composition renderer.
 *
 * `NodeSurface` is the painter itself and takes nodes, so a second builder (the cover
 * face) paints through the same code. `DocumentSurface` is the `LayoutDoc` reader that
 * feeds it. Home and Lock use this when their document flag is on; the canvas editor
 * draws inside it. Widget layers render their WidgetDoc, stack layers render their
 * children, and plugin layers go through the permission-gated host, so a refusal is
 * visible in the DOM instead of an empty box.
 */
import type { CSSProperties, ReactNode } from 'react'

import type { LayoutDoc, ScreenId, Surface } from '../contracts/documents'
import type { JsonObject } from '../contracts/plugins'
import type { RenderNode } from '../contracts/render'
import { pluginHost } from '../plugins/registry'
import { textArt } from '../typeArt'
import { pluginTree } from '../plugins/paint'
import { WidgetDocument } from '../widgets/render'
import { previewSnapshotFor } from '../widgets/preview'
import { layoutScreenNode } from './render'
import { ShaderSurface } from './ShaderSurface'
import { layoutDocumentStatus } from './status'

function nodeStyle(rect: { x: number; y: number; w: number; h: number }): CSSProperties {
  return { position: 'absolute', left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` }
}

function pluginNode(node: Extract<RenderNode, { kind: 'plugin' }>): ReactNode {
  const props = node.props as JsonObject
  const wantsData = props.data !== undefined
  const result = pluginHost.attempt(node.pluginId, props, wantsData ? { tempC: 18 } : undefined)
  if (!result.ok) {
    return (
      <div data-plugin-refusal={result.error} style={{ padding: 8, border: '1px dashed currentColor', borderRadius: 10, fontSize: 12, opacity: 0.8 }}>
        {result.error}
      </div>
    )
  }
  return <div data-plugin-rendered={node.pluginId}>{pluginTree(result.node)}</div>
}

/** An arch's top corners: a dome over a square base, in place of the frame's corner. */
const ARCH_CORNERS = '999px 999px 0 0'

/** The wash up from a frame's bottom edge, strong enough to hold words laid over the picture. */
const SCRIM = 'linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,.45) 38%, rgba(0,0,0,0) 70%)'

/** The most dots, or ring pixels, a single block may paint, so oversized props cannot flood the DOM. */
const SHAPE_MAX_DOTS = 12
const SHAPE_MAX_RING = 24

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

/**
 * A ring gauge: `value` of `max` as an arc from twelve o'clock, `thickness` px deep.
 * The ink is `currentColor`, which the node's `fill` sets or the surface it sits on inherits,
 * so nothing here names a colour.
 */
function ringPaint(ring: { value: number; max: number; thickness: number; track?: string; dotted?: boolean } | undefined): CSSProperties {
  const fraction = ring && ring.max > 0 ? clamp(ring.value / ring.max, 0, 1) : 0
  const arc = `${Math.round(fraction * 3600) / 10}deg`
  const thickness = clamp(ring?.thickness ?? 8, 1, SHAPE_MAX_RING)
  const hole = `radial-gradient(farthest-side, transparent calc(100% - ${thickness}px), black calc(100% - ${thickness}px))`
  const base: CSSProperties = {
    borderRadius: '999px',
    backgroundColor: ring?.track,
    backgroundImage: `conic-gradient(from -90deg, currentColor ${arc}, transparent ${arc})`,
  }
  if (!ring?.dotted) return { ...base, maskImage: hole, WebkitMaskImage: hole }
  /* A dotted arc: the band's hole and a dash pattern are two masks intersected, so the lit arc and the faint track
     behind it both paint as dots along the circle rather than as one solid ring. */
  const dots = 'repeating-conic-gradient(from -90deg, black 0deg 3deg, transparent 3deg 9deg)'
  return { ...base, maskImage: `${hole}, ${dots}`, WebkitMaskImage: `${hole}, ${dots}`, maskComposite: 'intersect' }
}

/** A shape painted as a triangle: base along the top edge, point at the bottom centre. */
function trianglePaint(rect: RenderNode['rect'], fill: string | undefined): CSSProperties {
  const point = 'polygon(50% 100%, 0% 0%, 100% 0%)'
  return { ...nodeStyle(rect), background: fill ?? 'currentColor', clipPath: point, WebkitClipPath: point }
}

/** The prototype's `vaPad`: an edge-aligned line keeps a 24 px floor on both sides. */
const TEXT_VA_FLOOR = 24

/** A block's alpha, when the surface that built the node carries one; otherwise the painter's default. */
const blockAlpha = (node: RenderNode): CSSProperties => (node.opacity === undefined ? {} : { opacity: node.opacity })

/** The prototype's `inset()`: a text piece's horizontal pad, with its 24 px floor. */
const textInset = (size: number): number => Math.max(24, Math.round(size * 0.75))

/** The prototype's 5 × 7 dot font: the digits and colon its `dots` piece allows, and a blank. */
const DOT_GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ':': ['000', '010', '010', '000', '010', '010', '000'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
}

/** The prototype's dot and pitch, in its own SVG units. */
const DOT_SIZE = 7.4
const DOT_STEP = 9.8

/** A dot row: `on` of `count` dots lit, both capped so a document cannot paint a million spans. */
function dotSpans(dots: { count: number; on: number } | undefined): ReactNode {
  const count = clamp(Math.trunc(dots?.count ?? 0), 0, SHAPE_MAX_DOTS)
  const on = clamp(Math.trunc(dots?.on ?? 0), 0, count)
  return Array.from({ length: count }, (_, index) => (
    <span
      key={index}
      style={{
        flex: '1 1 0',
        maxWidth: 14,
        aspectRatio: '1',
        borderRadius: '999px',
        background: 'currentColor',
        opacity: index < on ? 1 : 0.24,
      }}
    />
  ))
}

/** The `dots` piece's text as the prototype's `dotSvg` draws it: lit cells of a 5 × 7 font. */
function dotMatrix(text: string): ReactNode {
  const glyphs = [...text.slice(0, 8)]
  const cells: { column: number; row: number }[] = []
  let columns = 0
  glyphs.forEach((char, index) => {
    const glyph = DOT_GLYPHS[char] ?? DOT_GLYPHS[' ']
    glyph.forEach((line, row) => {
      ;[...line].forEach((bit, column) => {
        if (bit === '1') cells.push({ column: columns + column, row })
      })
    })
    columns += glyph[0].length + (index === glyphs.length - 1 ? 0 : 1)
  })
  return (
    <svg viewBox={`0 0 ${(columns * DOT_STEP).toFixed(0)} ${(7 * DOT_STEP).toFixed(0)}`} preserveAspectRatio="xMidYMid meet" aria-hidden style={{ width: '100%', height: '100%' }}>
      {cells.map((cell, index) => (
        <circle
          key={index}
          cx={(cell.column * DOT_STEP + DOT_SIZE / 2).toFixed(1)}
          cy={(cell.row * DOT_STEP + DOT_SIZE / 2).toFixed(1)}
          r={DOT_SIZE / 2}
          fill="currentColor"
        />
      ))}
    </svg>
  )
}

export function paintNode(node: RenderNode): ReactNode {
  switch (node.kind) {
    case 'group':
      return (
        <div
          data-stack={node.stack?.id}
          data-stack-focus={node.stack?.focus}
          data-stack-pinned={node.stack?.pinned ? 'true' : undefined}
          data-stack-locked={node.stack?.locked ? 'true' : undefined}
          style={node.stack ? { position: 'absolute', inset: 0 } : { display: 'contents' }}
        >
          {node.children.map((child, index) => (
            <div key={index} style={{ display: 'contents' }}>
              {paintNode(child)}
            </div>
          ))}
        </div>
      )
    case 'text': {
      const style = node.style
      const va = style?.va
      // Only a node that carries a style gets its own type; a layout text node paints as it always did.
      const type: CSSProperties = style
        ? {
            fontFamily: style.family,
            fontSize: style.size,
            fontWeight: style.weight,
            lineHeight: style.lineHeight ?? 1.05,
            letterSpacing: style.tracking === undefined ? undefined : `${style.tracking}em`,
            color: style.color,
            textShadow: style.shadow,
            alignItems: va === 'top' ? 'flex-start' : va === 'bottom' ? 'flex-end' : 'center',
            padding: va ? `${TEXT_VA_FLOOR}px ${textInset(style.size)}px` : `0 ${textInset(style.size)}px`,
            whiteSpace: 'nowrap',
          }
        : {}
      return (
        <div
          style={{ ...nodeStyle(node.rect), display: 'flex', alignItems: 'center', overflow: 'hidden', ...type, ...blockAlpha(node) }}
          data-render-text={node.role}
          data-render-text-art={textArt(node.style?.art)}
        >
          {node.text}
        </div>
      )
    }
    case 'image': {
      const src = node.src
      /* The frame's own shape. A mask replaces the piece's corner, so a photo is drawn as a disc or an arch and keeps the
         corner it had when the mask is lifted. A circle is cut rather than rounded, because a corner radius rounds the
         box it is given — 999 px painted a stadium on a wide frame. `closest-side` is the circle the shorter side holds,
         centred, whatever shape the frame has. */
      const frame: CSSProperties =
        node.mask === 'circle'
          ? { clipPath: 'circle(closest-side)' }
          : { borderRadius: node.mask === 'arch' ? ARCH_CORNERS : (node.radius ?? 12) }
      /* The crop zooms the picture inside the frame rather than sizing a background: one axis cannot cover both, so a
         tall frame kept a blank half. A scaled `object-fit` picture fills any shape, and a `contain` frame is never
         cropped — it shows the whole picture, so there is nothing to zoom. */
      const zoom = node.crop && node.crop !== 100 && node.fit !== 'contain' ? node.crop / 100 : undefined
      const focus = `${node.focus ?? 50}%`
      /* The washes over the picture: a tone blended against its own luminance, then the scrim for words laid on top. */
      const washes: CSSProperties[] = [
        ...(node.palette ? [{ background: node.palette, mixBlendMode: 'color' as const }] : []),
        ...(node.scrim ? [{ backgroundImage: SCRIM }] : []),
      ]
      return (
        <div
          style={{ ...nodeStyle(node.rect), ...frame, overflow: 'hidden', isolation: 'isolate', ...blockAlpha(node) }}
          data-render-image={node.assetId}
        >
          {/* A node with no resolved URL paints the box it always did, so layout images are unchanged. */}
          {src ? (
            <img
              src={src}
              alt=""
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: node.fit,
                objectPosition: `${focus} center`,
                ...(zoom === undefined ? {} : { transform: `scale(${zoom})`, transformOrigin: `${focus} 50%` }),
              }}
            />
          ) : null}
          {washes.map((wash, index) => (
            <span key={index} aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...wash }} />
          ))}
        </div>
      )
    }
    case 'shape':
      if (node.shape === 'ring') {
        return (
          <div
            style={{ ...nodeStyle(node.rect), ...ringPaint(node.ring), color: node.fill, ...blockAlpha(node) }}
            data-render-shape="ring"
            data-cover-ink=""
          />
        )
      }
      if (node.shape === 'dots') {
        return (
          <div
            style={{
              ...nodeStyle(node.rect),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4%',
              padding: node.dots?.text ? '0 2%' : '6%',
              color: node.fill,
              ...blockAlpha(node),
            }}
            data-render-shape="dots"
            data-cover-ink=""
          >
            {node.dots?.text ? dotMatrix(node.dots.text) : dotSpans(node.dots)}
          </div>
        )
      }
      if (node.shape === 'triangle') {
        return <div style={{ ...trianglePaint(node.rect, node.fill), ...blockAlpha(node) }} data-render-shape="triangle" />
      }
      return (
        <div
          style={{
            ...nodeStyle(node.rect),
            background: node.fill ?? 'currentColor',
            boxShadow: node.shadow,
            borderRadius: node.radius ?? (node.shape === 'dot' ? 999 : node.shape === 'rule' ? 0 : 12),
            opacity: node.opacity ?? (node.shape === 'rule' ? 0.4 : 0.9),
          }}
          data-render-shape={node.shape}
          data-render-shadow={node.shadow ? '' : undefined}
        />
      )
    case 'widget':
      return (
        <div style={{ ...nodeStyle(node.rect), overflow: 'hidden' }} data-render-widget={node.widget.id}>
          <WidgetDocument doc={node.widget} snapshot={previewSnapshotFor(node.widget.id)} />
        </div>
      )
    case 'native-widget':
      return <div style={{ ...nodeStyle(node.rect) }} data-render-native-widget={node.hostId} />
    case 'apps':
      return (
        <div style={{ ...nodeStyle(node.rect) }} data-render-apps>
          Apps
        </div>
      )
    case 'plugin':
      return (
        <div style={{ ...nodeStyle(node.rect) }} data-render-plugin={node.pluginId}>
          {pluginNode(node)}
        </div>
      )
    case 'raster':
      return <ShaderSurface node={node} />
  }
}

/**
 * Paint a node tree wherever a surface's blocks live, without reading a document.
 *
 * A node with an `origin` came from an authored block (the cover face), so its wrapper
 * carries that block's hooks; layout nodes have none, so their markup is unchanged.
 */
export function NodeSurface({ nodes }: { nodes: readonly RenderNode[] }) {
  return (
    <>
      {nodes.map((node, index) => (
        <div
          key={index}
          data-cover-block={node.origin?.id}
          data-cover-block-type={node.origin?.type}
          data-cover-cell={node.origin?.cell}
          data-cover-reading={node.origin?.reading}
          data-cover-motion={node.origin?.motion}
          /*
           * A motion's transform makes this wrapper the containing block for the piece's absolutely
           * positioned shapes, and a wrapper with no box of its own has no height — so every percentage
           * `top` and `height` inside it resolves against zero and the piece collapses. A motion wrapper
           * therefore takes the face's own box (the coordinates inside it were authored in that frame) and
           * pivots on the piece's centre instead of the face's.
           */
          style={
            node.origin?.motion
              ? {
                  position: 'absolute',
                  inset: 0,
                  transformOrigin: `${node.rect.x + node.rect.w / 2}% ${node.rect.y + node.rect.h / 2}%`,
                  /* The piece's own tween wins over the motion's step, and the one speed slider still divides it. */
                  ...(node.origin.motionDur === undefined
                    ? {}
                    : { animationDuration: `calc(${node.origin.motionDur}ms / var(--cover-motion-speed,1))` }),
                  ...(node.origin.motionEase === undefined ? {} : { animationTimingFunction: node.origin.motionEase }),
                  ...(node.origin.motionDelay === undefined ? {} : { animationDelay: `${node.origin.motionDelay}ms` }),
                }
              : undefined
          }
        >
          {paintNode(node)}
        </div>
      ))}
    </>
  )
}

export function DocumentSurface({ doc, screen, surface }: { doc?: LayoutDoc; screen: ScreenId; surface: Surface }) {
  const layout = doc ?? layoutDocumentStatus(surface).doc
  if (!layout) return null
  const root = layoutScreenNode(layout, screen)
  if (root.kind !== 'group') return null
  return (
    <div className="screen document-surface" data-document-surface={screen} data-document-layers={layout.screens[screen].layers.length}>
      <NodeSurface nodes={root.children} />
    </div>
  )
}
