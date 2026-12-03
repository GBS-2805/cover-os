/**
 * The cover face — the Cover OS canvas, painted from the repo's cover document.
 *
 * 948 × 1048, the block grid inset 36, the eight-slot dock in two rows of four at
 * y 826 and the two camera lenses in the bottom-right: every number comes from
 * `geometry.ts` and every colour from `tokens.ts` through `--cover-*` properties,
 * so this component carries no value of its own.
 *
 * It keeps only what no other surface has — the background, the resolved ink, the
 * dock row, the two lenses, the corner radius and the empty hint. Its blocks are
 * painted by `NodeSurface` from `coverScreenNode(doc)`, the same painter the layout
 * surfaces use, so a text piece shows its text, a ring its arc and a dots piece its
 * dot matrix. The `data-cover-block*` hooks ride on each node's origin, so the gate
 * keeps asserting the markup it always did.
 *
 * No selection, no drag handle and no chrome here, which also makes the component safe to
 * render to static markup in a gate. The editor arrives through `children`, painted last so
 * its hit layer and sheet inherit the face's tokens and are clipped by its corners.
 */
import type { CSSProperties, ReactNode } from 'react'

import { targetFloor } from '../a11yTargets'
import { NodeSurface } from '../layout/DocumentSurface'
import { useEffectBudget } from '../lib/useEffectBudget'
import { useFrameBudget } from '../lib/useFrameBudget'
import { useTargetAudit } from '../lib/useTargetAudit'
import { frameBudget } from '../perf/frameBudget'
import { effectBudget } from '../perf/effects'
import { resolveCoverApp, type CoverAppRef } from './apps'
import { CAMERA, DOCK, DOCK_SLOTS, FACE, dockPanelHeight, dockPanelTop, dockSlotRect } from './geometry'
import type { CoverLive } from './live'
import { coverFaceFill, coverFaceTheme, coverScreenNode } from './render'
import { COVER_MOTIONS, COVER_MOTION_DUR, COVER_MOTION_SPEED, type CoverDoc, type CoverDockSlot } from './storage'
import { COVER_COLOURS, coverCssVariables, coverFaceInk, coverRadius } from './tokens'
import { coverTheme } from './themes'

export interface CoverFaceProps {
  doc: CoverDoc
  /** Replaces the generated description of the face. */
  label?: string
  /** The apps the shell can open; a dock slot naming one becomes its button. */
  apps?: readonly CoverAppRef[]
  /** Opens an app the dock names; absent leaves the slots inert (the gate's static render). */
  onOpenApp?: (id: string) => void
  /** The live values the bound pieces paint; absent leaves every piece on its own `props`. */
  live?: CoverLive
  /** The surface's own controls: the launcher's block buttons and Edit pill, or the editor's hit layer and toolbar. */
  children?: ReactNode
}

/** A low-alpha surface of the face's resolved ink, as the prototype writes it. */
const onFace = (alpha: number): string => `rgba(var(--cover-on-face), ${alpha})`

/** The largest a slot's icon gets; a short slot scales it down from the slot's own rect. */
const ICON_MAX = 56

export function CoverFace({ doc, label, apps = [], onOpenApp, live, children }: CoverFaceProps) {
  const theme = coverTheme(doc.theme)
  /* P9: the face audits the controls it draws against its own floor, and says what it found on its root. */
  const targets = useTargetAudit<HTMLDivElement>(targetFloor(doc.targets))
  /* P9: the face times its own frames against the budget its document carries. */
  const frames = useFrameBudget(frameBudget(doc.frameBudget))
  /* P9: and counts the effects it runs against the cap its document carries. */
  const effects = useEffectBudget(effectBudget(doc.effects), targets.ref)
  /* The panel fits the rows the dock actually fills: four apps is one 97 px row, eight is both.
     It is bottom-anchored, so a short dock shrinks upward rather than leaving an empty row. */
  const filled = Math.min(doc.dock.length, DOCK_SLOTS)
  /* The dock's words are inked at the dock's own box: on a filled face the colour under them is the fill's, and one
     ink resolved for the face's first colour leaves them weak on the other half. A flat face keeps the prototype's
     two-way choice. */
  const dockTheme = doc.bgFill
    ? coverFaceTheme(doc, { left: DOCK.x, top: dockPanelTop(filled), width: DOCK.width, height: dockPanelHeight(filled) })
    : undefined
  const ink = dockTheme ? { hex: dockTheme.paper, rgb: dockTheme.quiet } : coverFaceInk(doc.bg)
  /* A noise fill belongs to the raster node now: the shader drifts the grain, and its seeded still paints
     the same tile when WebGL is absent, so the face must not paint the turbulence too — two layers of the
     same grain is twice the grain. Gradient, mesh and thermal stay CSS, where they cost nothing. */
  const noise = doc.bgFill?.kind === 'noise'
  const fill = noise ? undefined : coverFaceFill(doc, theme)
  /* The prototype paints a theme's wash only while the face still wears that theme's own background, so a face
     repainted by hand keeps the flat colour it was given; a filled face is not a flat colour. */
  const wash: CSSProperties = theme.wash && doc.bg === theme.face && !fill && !noise ? { backgroundImage: theme.wash } : {}
  const root = {
    ...coverCssVariables(),
    '--cover-face-bg': doc.bg,
    /* Two forms of one ink: the triple is what `rgba()` needs for the face's
       low-alpha surfaces, the hex is what a solid fill needs. `--cover-on-face`
       alone is `236,234,226`, which paints nothing when used as a colour. */
    '--cover-on-face': ink.rgb,
    '--cover-on-face-hex': ink.hex,
    position: 'relative',
    width: FACE.width,
    height: FACE.height,
    borderRadius: FACE.cornerRadius,
    overflow: 'hidden',
    background: 'var(--cover-face-bg)',
    /* The sheet's one speed slider: every piece's motion divides its own duration by this. */
    '--cover-motion-speed': String(doc.motionSpeed ?? COVER_MOTION_SPEED.default),
    ...wash,
    color: 'var(--cover-on-face-hex)',
    fontFamily: 'var(--cover-sans)',
    isolation: 'isolate',
  } as CSSProperties

  const dockBox = {
    position: 'absolute',
    left: DOCK.x,
    top: dockPanelTop(filled),
    width: DOCK.width,
    height: dockPanelHeight(filled),
    borderRadius: coverRadius('large'),
    ...(filled > 0 ? { background: onFace(0.05), boxShadow: `inset 0 0 0 1px ${onFace(0.1)}` } : {}),
    zIndex: 7,
  } as CSSProperties

  const nodes = coverScreenNode(doc, live)
  const painted = nodes.background ? [nodes.background, ...nodes.children] : nodes.children

  const description =
    label ??
    `Cover face, ${doc.blocks.length} ${doc.blocks.length === 1 ? 'block' : 'blocks'}, dock ${doc.dock
      .map((slot) => slot.name || 'empty')
      .join(', ')}`

  return (
    <div
      className={noise ? 'cover-face cover-face-noise' : 'cover-face'}
      ref={targets.ref}
      data-target-audit=""
      data-target-scale={targets.audit.scale.toFixed(3)}
      data-frame-budget={String(frames.budget)}
      data-frame-worst={String(frames.worst)}
      data-frame-samples={String(frames.samples)}
      data-frame-over={String(frames.over)}
      data-effect-audit=""
      data-effect-budget={String(effects.budget)}
      data-effect-running={String(effects.running)}
      data-effect-over={String(effects.over)}
      data-target-floor={String(targets.audit.floor)}
      data-target-count={String(targets.audit.count)}
      data-target-smallest={String(targets.audit.smallest)}
      data-target-below={String(targets.audit.below)}
      data-cover-face=""
      data-cover-bg={doc.bg}
      data-cover-fill={doc.bgFill?.kind ?? 'solid'}
      data-cover-on-face={ink.hex}
      role="img"
      aria-label={description}
      style={root}
    >
      {/* The keyframes live with the face rather than in a stylesheet, because the face is the only surface
          that animates pieces and it must render to static markup unchanged. Opacity and transform only, so
          every motion stays on the compositor; `prefers-reduced-motion` turns them all off. */}
      <style data-cover-motion-css="" dangerouslySetInnerHTML={{ __html: MOTION_CSS }} />
      <style data-cover-fill-css="" dangerouslySetInnerHTML={{ __html: FILL_CSS }} />
      {/* The fill is its own layer so a motion moves the fill and not the pieces: rotating or fading the face
          root would take every block with it. A noise face has no layer here — its shader (or its still) is
          the fill, and it is painted by the raster node below. */}
      {fill && (
        <span
          aria-hidden
          data-cover-bg-fill=""
          data-cover-bg-motion={doc.bgFill?.motion ?? 'still'}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            background: fill,
            ...(doc.bgFill?.motion && doc.bgFill.motion !== 'none'
              ? {
                  animationName: `cover-fill-${doc.bgFill.motion}`,
                  animationDuration: `${Math.max(10, 60 - (doc.bgFill.speed ?? 40) * 0.5)}s`,
                  animationTimingFunction: 'linear',
                  animationIterationCount: 'infinite',
                }
              : {}),
          }}
        />
      )}
      <NodeSurface nodes={painted} />

      {doc.blocks.length === 0 && (
        <p className="cover-face-empty" data-cover-empty="" style={emptyHint}>
          empty
        </p>
      )}

      <div className="cover-dock" data-cover-dock-row="" style={dockBox}>
        {doc.dock.slice(0, filled).map((slot, index) => (
          <DockSlotView
            key={`${index}-${slot.name}`}
            slot={slot}
            index={index}
            app={slot.kind === 'app' ? resolveCoverApp(slot.name, apps) : undefined}
            onOpenApp={onOpenApp}
          />
        ))}
      </div>

      {CAMERA.lenses.map((lens, index) => (
        <span
          key={index}
          className="cover-lens"
          data-cover-lens={index}
          data-cover-lens-x={lens.x}
          data-cover-lens-y={lens.y}
          data-cover-lens-radius={lens.radius}
          aria-hidden
          style={{
            position: 'absolute',
            left: lens.x - lens.radius,
            top: lens.y - lens.radius,
            width: lens.radius * 2,
            height: lens.radius * 2,
            borderRadius: coverRadius('pill'),
            background: 'var(--cover-lens)',
            /* The prototype's `.cutout` also draws a 1 px #000 outer edge; on a face
               that dark it is invisible, so the ring is drawn with ink instead of a
               colour nothing else uses. */
            boxShadow: `inset 0 0 0 3px var(--cover-lens-ring), 0 0 0 1px ${COVER_COLOURS.ink}`,
            pointerEvents: 'none',
            zIndex: 8,
          }}
        />
      ))}

      {children}
    </div>
  )
}

/**
 * One dock slot, drawn the way the prototype's `dockHTML()` draws it: an app shows
 * its initial on a solid tile, a shortcut shows the same glyph inside a ring with a
 * corner arrow, and a toggle shows a dot that fills in when it is on.
 *
 * A slot that names an app this build ships becomes a real button — its own icon, and a tap that
 * opens it. A slot naming something that does not exist (the prototype's `Map`, say) stays the
 * inert drawing it was, marked `aria-disabled`, so a migrated face never promises a dead control.
 */
function DockSlotView({
  slot,
  index,
  app,
  onOpenApp,
}: {
  slot: CoverDockSlot
  index: number
  app?: CoverAppRef
  onOpenApp?: (id: string) => void
}) {
  const rect = dockSlotRect(index)
  const glyph = slot.name.trim().charAt(0).toUpperCase() || '·'
  const toggleOn = slot.kind === 'toggle' && slot.on
  const opens = app !== undefined && onOpenApp !== undefined
  /* A two-row dock gives each slot 73 px, not the single row's 120, so the icon is
     taken from the slot's own rect instead of from one number for every arrangement. */
  const iconSize = Math.floor(Math.min(ICON_MAX, rect.width * 0.6, rect.height * 0.55))

  const icon: CSSProperties = {
    width: iconSize,
    height: iconSize,
    borderRadius: coverRadius('medium'),
    display: 'grid',
    placeItems: 'center',
    position: 'relative',
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1,
    ...(slot.kind === 'toggle'
      ? { background: toggleOn ? COVER_COLOURS.orange : onFace(0.07), boxShadow: toggleOn ? 'none' : `inset 0 0 0 2px ${onFace(0.22)}` }
      : slot.kind === 'shortcut'
        ? { background: 'transparent', boxShadow: `inset 0 0 0 2px ${onFace(0.62)}`, color: onFace(0.85) }
        : { background: 'var(--cover-on-face-hex)', color: 'var(--cover-face-bg)' }),
  }

  const slotStyle: CSSProperties = {
    position: 'absolute',
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    boxSizing: 'border-box',
    borderRadius: coverRadius('medium'),
    background: onFace(0.055),
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: '4px 0',
    ...(opens ? { border: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer' } : {}),
  }

  const content = (
    <>
      <span className="cover-slot-icon" aria-hidden style={icon}>
        {slot.kind === 'toggle' ? (
          <span
            className="cover-slot-dot"
            style={{
              width: 18,
              height: 18,
              borderRadius: coverRadius('pill'),
              background: toggleOn ? 'var(--cover-face-bg)' : onFace(0.32),
            }}
          />
        ) : (
          (app?.icon ?? glyph)
        )}
        {slot.kind === 'shortcut' && <b style={{ position: 'absolute', right: 2, bottom: 2, fontSize: 11, fontWeight: 400 }}>↗</b>}
      </span>
      <span
        className="cover-slot-name"
        style={{
          fontFamily: 'var(--cover-mono)',
          /* The prototype sets 26, which its three-letter names can wear. Real app names cannot:
             `Calculator` at 26 overflows a 102.5 px slot, so the dock takes the label step instead. */
          fontSize: 11,
          lineHeight: 1,
          letterSpacing: '.02em',
          textTransform: 'uppercase',
          color: onFace(0.62),
          maxWidth: 'calc(100% - 12px)',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {slot.name || 'Empty'}
      </span>
    </>
  )

  if (!opens) {
    return (
      <div
        className={`cover-slot cover-slot-${slot.kind}`}
        data-cover-dock={index}
        data-cover-dock-name={slot.name}
        data-cover-dock-kind={slot.kind}
        data-cover-dock-on={slot.on ? 'on' : 'off'}
        aria-disabled={slot.kind === 'app' && !app ? true : undefined}
        style={slotStyle}
      >
        {content}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`cover-slot cover-slot-${slot.kind}`}
      data-cover-dock={index}
      data-cover-dock-name={slot.name}
      data-cover-dock-kind={slot.kind}
      data-cover-dock-on={slot.on ? 'on' : 'off'}
      data-cover-dock-open={app.id}
      aria-label={`Open ${app.name}`}
      onClick={() => onOpenApp(app.id)}
      style={slotStyle}
    >
      {content}
    </button>
  )
}

/**
 * The five motions, as CSS. Each piece's wrapper carries `data-cover-motion`, the face carries the one
 * speed, and a piece with no motion is still the plain div it always was. `follow` has no keyframes on
 * purpose: a bound piece already moves because its reading moves.
 */
/**
 * A noise face's grain drifts, so it reads as film over the colour rather than a printed tile. The texture is the
 * noise layer; the colour underneath stays still. Turned off with every other motion.
 */
const FILL_CSS = `
.cover-face-noise,[data-shader="noise"]{animation:cover-fill-drift 14s linear infinite}
@keyframes cover-fill-drift{from{background-position:0 0}to{background-position:120px 120px}}
@keyframes cover-fill-pulse{0%,100%{opacity:.86}50%{opacity:1}}
@keyframes cover-fill-rotate{from{transform:rotate(0deg) scale(1.08)}to{transform:rotate(360deg) scale(1.08)}}
@keyframes cover-fill-swirl{from{transform:rotate(0deg) scale(1.14)}to{transform:rotate(-360deg) scale(1.02)}}
@media (prefers-reduced-motion:reduce){.cover-face-noise,[data-shader="noise"],[data-cover-bg-fill]{animation:none}}
`

/* Every motion's step comes from `COVER_MOTION_DUR`, the table the registry's transition row reads, so the stylesheet
   and the control cannot disagree about how long a motion runs. `tick` steps rather than eases, which is its own rule. */
const MOTION_STEPS = COVER_MOTIONS.filter((id) => COVER_MOTION_DUR[id] > 0)
  .map(
    (id) =>
      `.cover-face [data-cover-motion="${id}"]{--cover-motion-dur:${COVER_MOTION_DUR[id] / 1000}s;animation-name:cover-motion-${id}${id === 'tick' ? ';animation-timing-function:steps(2,jump-none)' : ''}}`,
  )
  .join('\n')

const MOTION_CSS = `
.cover-face [data-cover-motion]{animation-iteration-count:infinite;animation-timing-function:ease-in-out;animation-duration:calc(var(--cover-motion-dur,4s) / var(--cover-motion-speed,1))}
${MOTION_STEPS}
@keyframes cover-motion-fade{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes cover-motion-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
@keyframes cover-motion-tick{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes cover-motion-morph{0%,100%{transform:scale(1) rotate(0deg)}50%{transform:scale(1.06) rotate(1.2deg)}}
@media (prefers-reduced-motion:reduce){.cover-face [data-cover-motion]{animation:none}}
`

/** The prototype's `.emptyhint`: a mono word in the middle of a face with no blocks. */
const emptyHint: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  margin: 0,
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  letterSpacing: '.14em',
  textTransform: 'uppercase',
  color: onFace(0.4),
  pointerEvents: 'none',
}
