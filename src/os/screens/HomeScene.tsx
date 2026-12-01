/**
 * A declarative, theme-owned Home composition.
 *
 * The scene is rendered by the real Home screen (and therefore by Studio's
 * artboard, Look previews and packs) rather than a preview-only component.
 * Layers use percentage rectangles so the cover and inner display get the same
 * authored composition without a second coordinate system.
 */
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

import type { SceneDoc, SceneLayer, SceneTone } from '../contracts/documents'
import { ClockFace } from '../components/ClockFace'
import { AppIcon } from '../components/ui'
import { Wallpaper } from '../components/Wallpaper'
import { useNow } from '../lib/hooks'
import { formatTime } from '../lib/format'
import { useOS, usePlayer } from '../store'

const BARS = [34, 62, 48, 78, 56, 88, 42, 70]

function frameStyle(layer: SceneLayer): CSSProperties {
  return {
    left: `${layer.x}%`,
    top: `${layer.y}%`,
    width: `${layer.w}%`,
    height: `${layer.h}%`,
    opacity: layer.opacity ?? 1,
    transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
    ...(layer.kind === 'image' && layer.radius !== undefined ? { borderRadius: `${layer.radius}px` } : {}),
  }
}

function Frame({ layer, children, className = '' }: { layer: SceneLayer; children: ReactNode; className?: string }) {
  const tone: SceneTone = 'tone' in layer ? (layer.tone ?? 'ink') : 'ink'
  return (
    <div className={`scene-layer scene-${layer.kind} tone-${tone} ${className}`} style={frameStyle(layer)} data-scene-layer={layer.kind}>
      {children}
    </div>
  )
}

function Bars({ values = BARS, className = '' }: { values?: readonly number[]; className?: string }) {
  return (
    <span className={`scene-bars ${className}`} aria-hidden>
      {values.map((value, index) => (
        <i key={index} style={{ height: `${value}%` }} />
      ))}
    </span>
  )
}

function RouteArt({ variant, color }: { variant: 'orbit' | 'route' | 'wave' | 'ticket'; color?: string }) {
  const stroke = color ?? 'var(--accent)'
  if (variant === 'orbit') {
    return (
      <svg viewBox="0 0 100 100" aria-hidden className="scene-art">
        <circle cx="50" cy="50" r="35" fill="none" stroke={stroke} strokeWidth="1" opacity="0.45" />
        <circle cx="50" cy="50" r="23" fill="none" stroke={stroke} strokeWidth="1" />
        <ellipse cx="50" cy="50" rx="45" ry="16" fill="none" stroke={stroke} strokeWidth="1" transform="rotate(-24 50 50)" />
        <circle cx="50" cy="50" r="5" fill={stroke} />
        <circle cx="84" cy="37" r="2.5" fill={stroke} />
      </svg>
    )
  }
  if (variant === 'wave') {
    return (
      <svg viewBox="0 0 100 100" aria-hidden className="scene-art">
        <path
          d="M2 54 C14 20 22 82 34 50 S56 12 68 54 S88 88 98 40"
          fill="none"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path d="M2 70 H98" stroke={stroke} strokeWidth="0.5" opacity="0.18" />
      </svg>
    )
  }
  if (variant === 'ticket') {
    return (
      <svg viewBox="0 0 100 100" aria-hidden className="scene-art">
        <path
          d="M4 18 H96 V40 C90 40 90 60 96 60 V82 H4 V60 C10 60 10 40 4 40 Z"
          fill="none"
          stroke={stroke}
          strokeWidth="1.2"
        />
        <path d="M4 50 H96" stroke={stroke} strokeWidth="0.6" strokeDasharray="3 3" opacity="0.45" />
        <path d="M26 68 H66" stroke={stroke} strokeWidth="1" />
        <circle cx="76" cy="68" r="4" fill="none" stroke={stroke} strokeWidth="1" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="scene-art">
      <path d="M9 82 C22 61 20 41 37 32 S60 44 72 27 S86 15 94 12" fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray="3 4" strokeLinecap="round" />
      <circle cx="9" cy="82" r="3.5" fill={stroke} />
      <circle cx="94" cy="12" r="3.5" fill={stroke} />
      <path d="M9 82 H42" stroke={stroke} strokeWidth="0.5" opacity="0.35" />
    </svg>
  )
}

function SceneText({ layer }: { layer: Extract<SceneLayer, { kind: 'text' }> }) {
  return (
    <Frame layer={layer} className="scene-text-frame">
      {layer.label && <p className="scene-eyebrow">{layer.label}</p>}
      <p className={`scene-text scene-role-${layer.role ?? 'title'}`} style={{ textAlign: layer.align ?? 'left' }}>
        {layer.text}
      </p>
    </Frame>
  )
}

function SceneCard({ layer }: { layer: Extract<SceneLayer, { kind: 'card' }> }) {
  return (
    <Frame layer={layer}>
      {layer.image && (
        <span className="scene-card-image">
          <Wallpaper id={layer.image} dim={18} />
        </span>
      )}
      <div className="scene-card-copy">
        {layer.eyebrow && <p className="scene-eyebrow">{layer.eyebrow}</p>}
        <p className="scene-card-title">{layer.title}</p>
        {layer.body && <p className="scene-card-body">{layer.body}</p>}
      </div>
    </Frame>
  )
}

function SceneMetric({ layer }: { layer: Extract<SceneLayer, { kind: 'metric' }> }) {
  return (
    <Frame layer={layer}>
      <p className="scene-eyebrow">{layer.label}</p>
      <p className="scene-metric">{layer.value}</p>
      {layer.caption && <p className="scene-caption">{layer.caption}</p>}
      {layer.chart && layer.chart !== 'none' && <Bars values={layer.chart === 'spark' ? BARS.slice(0, 5) : BARS} className={`is-${layer.chart}`} />}
    </Frame>
  )
}

function SceneMedia({ layer }: { layer: Extract<SceneLayer, { kind: 'media' }> }) {
  const { track, playing, hasMedia, progress, togglePlay, next, prev, canPlay, canNext, canPrev } = usePlayer()
  const fallback = !hasMedia
  return (
    <Frame layer={layer} className="scene-media-frame">
      <div className="scene-media-art" style={fallback ? { background: 'linear-gradient(145deg, var(--accent), var(--accent-alt))' } : undefined}>
        {!fallback && track.artUrl ? <img src={track.artUrl} alt="" /> : <span className="scene-media-glyph">♪</span>}
      </div>
      <div className="scene-media-copy">
        <p className="scene-eyebrow">{layer.label ?? 'NOW PLAYING'}</p>
        <p className="scene-media-title">{fallback ? layer.fallbackTitle ?? 'Nothing playing' : track.title}</p>
        <p className="scene-caption">{fallback ? layer.fallbackArtist ?? 'Start audio to fill this card' : track.artist}</p>
        <span className="scene-media-progress" aria-hidden>
          <i style={{ width: `${fallback ? 38 : progress * 100}%` }} />
        </span>
        <div className="scene-media-controls">
          <button type="button" aria-label="Previous track" onClick={(event) => { event.stopPropagation(); prev() }} disabled={!canPrev}>
            <SkipBack size={15} />
          </button>
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={(event) => { event.stopPropagation(); togglePlay() }} disabled={!canPlay}>
            {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
          </button>
          <button type="button" aria-label="Next track" onClick={(event) => { event.stopPropagation(); next() }} disabled={!canNext}>
            <SkipForward size={15} />
          </button>
        </div>
      </div>
    </Frame>
  )
}

function SceneTimer({ layer }: { layer: Extract<SceneLayer, { kind: 'timer' }> }) {
  const safe = Math.max(0, Math.min(1, layer.progress))
  const remaining = Math.round(layer.minutes * 60 * (1 - safe))
  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60
  const circumference = 2 * Math.PI * 42
  return (
    <Frame layer={layer} className="scene-timer-frame">
      <svg viewBox="0 0 100 100" aria-hidden className="scene-timer-ring">
        <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.15" />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - safe)}
          strokeLinecap="round"
          transform="rotate(-90 50 50)"
        />
      </svg>
      {layer.label && <p className="scene-eyebrow">{layer.label}</p>}
      <p className="scene-timer-value">
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </p>
      <p className="scene-caption">{Math.round(safe * 100)}% COMPLETE</p>
    </Frame>
  )
}

function SceneWave({ layer }: { layer: Extract<SceneLayer, { kind: 'waveform' }> }) {
  const count = Math.max(4, Math.min(64, Math.round(layer.bars)))
  return (
    <Frame layer={layer} className="scene-wave-frame">
      {layer.label && <p className="scene-eyebrow">{layer.label}</p>}
      <span className="scene-wave" style={{ color: layer.color }} aria-hidden>
        {Array.from({ length: count }, (_, index) => (
          <i
            key={index}
            style={{ height: `${24 + ((index * 37) % 72)}%`, animationDelay: `${(index % 8) * -0.11}s` }}
          />
        ))}
      </span>
    </Frame>
  )
}

function SceneInstrument({ layer }: { layer: Extract<SceneLayer, { kind: 'instrument' }> }) {
  return (
    <Frame layer={layer} className="scene-instrument-frame">
      <div className="scene-instrument-head">
        <p className="scene-eyebrow">{layer.title ?? 'INSTRUMENT'}</p>
        <span className="scene-caption">{layer.rows.length} CH</span>
      </div>
      <div className="scene-rows">
        {layer.rows.map((row, index) => (
          <div className="scene-row" key={`${row.label}-${index}`}>
            <span>{row.label}</span>
            {layer.chart === 'bars' && <Bars values={BARS.slice(index, index + 5)} className="scene-row-bars" />}
            <strong>
              {row.value}
              {row.unit && <small>{row.unit}</small>}
            </strong>
          </div>
        ))}
      </div>
    </Frame>
  )
}

function SceneImage({ layer }: { layer: Extract<SceneLayer, { kind: 'image' }> }) {
  return (
    <Frame layer={layer} className="scene-image-frame">
      <Wallpaper id={layer.wallpaper} dim={Math.round((layer.overlay ?? 0) * 100)} />
      <span className="scene-image-rule" aria-hidden />
    </Frame>
  )
}

function SceneClock({ layer }: { layer: Extract<SceneLayer, { kind: 'clock' }> }) {
  const { s } = useOS()
  const { track } = usePlayer()
  const now = useNow(1000)
  return (
    <Frame layer={layer} className="scene-clock-frame">
      {layer.label && <p className="scene-eyebrow">{layer.label}</p>}
      <div className="scene-clock" style={{ zoom: layer.scale ?? 1 }}>
        <ClockFace face={layer.face ?? s.clockFace} now={now} h24={s.time24} seconds={s.clockSeconds} track={track} />
      </div>
      <p className="scene-caption">{formatTime(now, s.time24)}</p>
    </Frame>
  )
}

function SceneApps({ layer }: { layer: Extract<SceneLayer, { kind: 'apps' }> }) {
  const { apps, s, openApp } = useOS()
  const visible = apps.filter((app) => !s.hidden.includes(app.id))
  return (
    <Frame layer={layer} className="scene-apps-frame">
      <div className="scene-apps" style={{ gridTemplateColumns: `repeat(${layer.columns ?? s.gridCols}, minmax(0, 1fr))` }}>
        {visible.map((app) => (
          <button type="button" key={app.id} className="scene-app" onClick={() => openApp(app.id)} aria-label={`Open ${app.name}`}>
            <AppIcon app={app} size="sm" />
            {(layer.labels ?? s.appLabels) && <span>{app.name}</span>}
          </button>
        ))}
      </div>
    </Frame>
  )
}

function SceneLayerView({ layer }: { layer: SceneLayer }) {
  switch (layer.kind) {
    case 'text':
      return <SceneText layer={layer} />
    case 'card':
      return <SceneCard layer={layer} />
    case 'metric':
      return <SceneMetric layer={layer} />
    case 'media':
      return <SceneMedia layer={layer} />
    case 'orb':
      return (
        <Frame layer={layer} className="scene-orb-frame">
          <span
            className={`scene-orb shape-${layer.shape ?? 'orb'}`}
            style={
              {
                '--orb-a': layer.color ?? 'var(--accent)',
                '--orb-b': layer.color2 ?? 'var(--accent-alt)',
                filter: layer.shape === 'sphere' ? undefined : `blur(${layer.blur ?? 48}px)`,
              } as CSSProperties
            }
          />
        </Frame>
      )
    case 'illustration':
      return (
        <Frame layer={layer} className="scene-art-frame">
          <RouteArt variant={layer.variant} color={layer.color} />
        </Frame>
      )
    case 'timer':
      return <SceneTimer layer={layer} />
    case 'waveform':
      return <SceneWave layer={layer} />
    case 'instrument':
      return <SceneInstrument layer={layer} />
    case 'image':
      return <SceneImage layer={layer} />
    case 'clock':
      return <SceneClock layer={layer} />
    case 'apps':
      return <SceneApps layer={layer} />
  }
}

export function HomeScene({ scene }: { scene: SceneDoc }) {
  return (
    <div
      className="home-scene"
      data-home-scene={scene.name ?? 'custom'}
      data-scene-dock={scene.dock ? 'on' : 'off'}
      aria-label={`${scene.name ?? 'Custom'} home composition`}
    >
      {scene.layers.map((layer) => (
        <SceneLayerView key={layer.id} layer={layer} />
      ))}
    </div>
  )
}
