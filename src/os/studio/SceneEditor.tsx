/**
 * Compose mode: the editable side of the reference-scene system.
 *
 * It writes one theme token (`scene` / `lock`) through the same commit callback
 * as every other Studio control. There is no preview-only state here: the
 * artboard and Home both read the resolved document.
 */
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { useEffect, useRef, useState } from 'react'

import type { LockComposition, SceneDoc, SceneLayer } from '../contracts/documents'
import { ALIGN_MODES, DISTRIBUTE_MODES, alignLayers, canAlign, canDistribute, distributeLayers, extendSelection, marqueeSelection, normalizeRect } from './align'
import { SHELF_IMAGE_LIST } from '../assets/registry'
import { CLOCK_FACES } from '../defaults'
import { defaultLayer, emptyScene, REFERENCE_SCENES, sceneName, type ReferenceScene } from '../theme/scenes'

type Screen = 'home' | 'lock'
type Tone = 'ink' | 'paper' | 'accent' | 'glass' | 'line'

const TONES: { value: Tone; label: string }[] = [
  { value: 'ink', label: 'Ink' },
  { value: 'paper', label: 'Paper' },
  { value: 'accent', label: 'Accent' },
  { value: 'glass', label: 'Glass' },
  { value: 'line', label: 'Line' },
]
const ROLES = ['display', 'title', 'body', 'caption', 'eyebrow', 'folio'] as const
const ALIGNS = ['left', 'center', 'right'] as const
const CHART = ['bars', 'spark', 'none'] as const
const VARIANTS = ['orbit', 'route', 'wave', 'ticket'] as const
const SHAPES = ['orb', 'blob', 'sphere'] as const
const LOCK_LAYOUTS = [
  { value: 'classic' as const, label: 'Classic' },
  { value: 'stacked' as const, label: 'Stacked' },
  { value: 'editorial' as const, label: 'Editorial' },
  { value: 'alarm' as const, label: 'Alarm' },
]
const ADD: { kind: SceneLayer['kind']; label: string }[] = [
  { kind: 'text', label: 'Text' },
  { kind: 'card', label: 'Card' },
  { kind: 'metric', label: 'Metric' },
  { kind: 'media', label: 'Media' },
  { kind: 'orb', label: 'Orb' },
  { kind: 'illustration', label: 'Line art' },
  { kind: 'timer', label: 'Timer' },
  { kind: 'waveform', label: 'Wave' },
  { kind: 'instrument', label: 'Panel' },
  { kind: 'image', label: 'Image' },
  { kind: 'clock', label: 'Clock' },
  { kind: 'apps', label: 'Apps' },
]

function Field({
  token,
  label,
  value,
  onChange,
  multiline = false,
  placeholder,
}: {
  token: string
  label: string
  value: string
  onChange: (value: string) => void
  multiline?: boolean
  placeholder?: string
}) {
  return (
    <label className="studio-field scene-field" data-scene-field={token}>
      <span className="studio-field-label">{label}</span>
      {multiline ? (
        <textarea className="scene-textarea" value={value} onChange={(event) => onChange(event.target.value)} rows={2} placeholder={placeholder} />
      ) : (
        <input className="scene-input" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
      )}
    </label>
  )
}

function Range({
  token,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (next) => String(next),
}: {
  token: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  format?: (value: number) => string
}) {
  return (
    <label className="studio-field scene-field" data-scene-field={token}>
      <span className="studio-field-head">
        <span className="studio-field-label">{label}</span>
        <output className="studio-field-value">{format(value)}</output>
      </span>
      <input
        className="studio-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function Choice<T extends string>({
  token,
  label,
  value,
  options,
  onChange,
}: {
  token: string
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  const useSelector = options.length > 4 || options.some((option) => option.label.length > 8)
  return (
    <div className="studio-field scene-field" data-scene-field={token}>
      <span className="studio-field-label">{label}</span>
      {useSelector ? (
        <Selector
          label={label}
          isLabelHidden
          value={value}
          options={[...options]}
          onChange={(next) => {
            const option = options.find((candidate) => candidate.value === next)
            if (option) onChange(option.value)
          }}
          size="sm"
          width="100%"
        />
      ) : (
        <SegmentedControl
          label={label}
          value={value}
          onChange={(next) => {
            const option = options.find((candidate) => candidate.value === next)
            if (option) onChange(option.value)
          }}
          layout="fill"
          size="sm"
        >
          {options.map((option) => (
            <SegmentedControlItem key={option.value} value={option.value} label={option.label} />
          ))}
        </SegmentedControl>
      )}
    </div>
  )
}

function Color({ token, label, value, fallback, onChange }: { token: string; label: string; value?: string; fallback: string; onChange: (value: string) => void }) {
  return (
    <label className="studio-field scene-field scene-colour" data-scene-field={token}>
      <span className="studio-field-label">{label}</span>
      <input type="color" aria-label={label} value={value ?? fallback} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function toggleValue<T extends string>(value: T, options: readonly T[], next: T): T {
  return options.includes(next) ? next : value
}

function layerTitle(layer: SceneLayer): string {
  switch (layer.kind) {
    case 'text':
      return layer.text.split('\n')[0] || 'Text'
    case 'card':
      return layer.title
    case 'metric':
      return `${layer.label} ${layer.value}`
    case 'media':
      return layer.label ?? 'Media'
    case 'orb':
      return `Orb / ${layer.shape ?? 'orb'}`
    case 'illustration':
      return `Line / ${layer.variant}`
    case 'timer':
      return `${layer.label ?? 'Timer'} ${layer.minutes}m`
    case 'waveform':
      return `${layer.label ?? 'Wave'} / ${layer.bars}`
    case 'instrument':
      return layer.title ?? 'Panel'
    case 'image':
      return `Image / ${layer.wallpaper}`
    case 'clock':
      return `Clock / ${layer.face ?? 'orbit'}`
    case 'apps':
      return `Apps / ${layer.columns ?? 3} up`
  }
}

function LayerFields({ layer, onChange }: { layer: SceneLayer; onChange: (patch: Record<string, unknown>) => void }) {
  const tone = 'tone' in layer ? layer.tone ?? 'ink' : 'ink'
  return (
    <div className="scene-layer-fields">
      <div className="scene-geometry">
        <Range token="x" label="X" value={layer.x} min={0} max={95} onChange={(value) => onChange({ x: value })} format={(value) => `${value}%`} />
        <Range token="y" label="Y" value={layer.y} min={0} max={95} onChange={(value) => onChange({ y: value })} format={(value) => `${value}%`} />
        <Range token="w" label="Width" value={layer.w} min={5} max={100} onChange={(value) => onChange({ w: value })} format={(value) => `${value}%`} />
        <Range token="h" label="Height" value={layer.h} min={5} max={100} onChange={(value) => onChange({ h: value })} format={(value) => `${value}%`} />
      </div>
      <div className="scene-geometry">
        <Range token="rotation" label="Rotate" value={layer.rotation ?? 0} min={-45} max={45} onChange={(value) => onChange({ rotation: value })} format={(value) => `${value}°`} />
        <Range token="opacity" label="Opacity" value={layer.opacity ?? 1} min={0} max={1} step={0.05} onChange={(value) => onChange({ opacity: value })} format={(value) => `${Math.round(value * 100)}%`} />
      </div>

      {layer.kind === 'text' && (
        <>
          <Field token="text" label="Text" value={layer.text} multiline onChange={(value) => onChange({ text: value })} />
          <Field token="label" label="Eyebrow" value={layer.label ?? ''} onChange={(value) => onChange({ label: value })} />
          <Choice token="role" label="Role" value={layer.role ?? 'title'} options={ROLES.map((value) => ({ value, label: value }))} onChange={(value) => onChange({ role: value })} />
          <Choice token="align" label="Align" value={layer.align ?? 'left'} options={ALIGNS.map((value) => ({ value, label: value }))} onChange={(value) => onChange({ align: value })} />
          <Choice token="tone" label="Tone" value={tone} options={TONES} onChange={(value) => onChange({ tone: value })} />
        </>
      )}

      {layer.kind === 'card' && (
        <>
          <Field token="eyebrow" label="Eyebrow" value={layer.eyebrow ?? ''} onChange={(value) => onChange({ eyebrow: value })} />
          <Field token="title" label="Title" value={layer.title} onChange={(value) => onChange({ title: value })} />
          <Field token="body" label="Body" value={layer.body ?? ''} multiline onChange={(value) => onChange({ body: value })} />
          <label className="studio-field scene-field" data-scene-field="card-image">
            <span className="studio-field-label">Image</span>
            <select className="scene-input" value={layer.image ?? ''} onChange={(event) => onChange({ image: event.target.value || undefined })}>
              <option value="">None</option>
              {SHELF_IMAGE_LIST.map((image) => (
                <option key={image.id} value={image.id}>
                  {image.name}
                </option>
              ))}
            </select>
          </label>
          <Choice token="tone" label="Tone" value={tone} options={TONES} onChange={(value) => onChange({ tone: value })} />
        </>
      )}

      {layer.kind === 'metric' && (
        <>
          <Field token="label" label="Label" value={layer.label} onChange={(value) => onChange({ label: value })} />
          <Field token="value" label="Value" value={layer.value} onChange={(value) => onChange({ value: value })} />
          <Field token="caption" label="Caption" value={layer.caption ?? ''} onChange={(value) => onChange({ caption: value })} />
          <Choice token="chart" label="Chart" value={layer.chart ?? 'bars'} options={CHART.map((value) => ({ value, label: value }))} onChange={(value) => onChange({ chart: value })} />
          <Choice token="tone" label="Tone" value={tone} options={TONES} onChange={(value) => onChange({ tone: value })} />
        </>
      )}

      {layer.kind === 'media' && (
        <>
          <Field token="label" label="Label" value={layer.label ?? ''} onChange={(value) => onChange({ label: value })} />
          <Field token="fallbackTitle" label="Fallback title" value={layer.fallbackTitle ?? ''} onChange={(value) => onChange({ fallbackTitle: value })} />
          <Field token="fallbackArtist" label="Fallback artist" value={layer.fallbackArtist ?? ''} onChange={(value) => onChange({ fallbackArtist: value })} />
          <Choice token="tone" label="Tone" value={tone} options={TONES} onChange={(value) => onChange({ tone: value })} />
        </>
      )}

      {layer.kind === 'orb' && (
        <>
          <Choice token="shape" label="Shape" value={layer.shape ?? 'orb'} options={SHAPES.map((value) => ({ value, label: value }))} onChange={(value) => onChange({ shape: value })} />
          <Range token="blur" label="Blur" value={layer.blur ?? 48} min={0} max={120} onChange={(value) => onChange({ blur: value })} format={(value) => `${value}px`} />
          <div className="scene-colours">
            <Color token="color" label="Colour" value={layer.color} fallback="#8B7BFF" onChange={(value) => onChange({ color: value })} />
            <Color token="color2" label="Second" value={layer.color2} fallback="#FF6BAE" onChange={(value) => onChange({ color2: value })} />
          </div>
        </>
      )}

      {layer.kind === 'illustration' && (
        <>
          <Choice token="variant" label="Drawing" value={layer.variant} options={VARIANTS.map((value) => ({ value, label: value }))} onChange={(value) => onChange({ variant: value })} />
          <Color token="color" label="Stroke" value={layer.color} fallback="#8B7BFF" onChange={(value) => onChange({ color: value })} />
        </>
      )}

      {layer.kind === 'timer' && (
        <>
          <Field token="label" label="Label" value={layer.label ?? ''} onChange={(value) => onChange({ label: value })} />
          <Range token="minutes" label="Minutes" value={layer.minutes} min={1} max={180} onChange={(value) => onChange({ minutes: value })} />
          <Range token="progress" label="Progress" value={layer.progress} min={0} max={1} step={0.01} onChange={(value) => onChange({ progress: value })} format={(value) => `${Math.round(value * 100)}%`} />
          <Choice token="tone" label="Tone" value={tone} options={TONES} onChange={(value) => onChange({ tone: value })} />
        </>
      )}

      {layer.kind === 'waveform' && (
        <>
          <Field token="label" label="Label" value={layer.label ?? ''} onChange={(value) => onChange({ label: value })} />
          <Range token="bars" label="Bars" value={layer.bars} min={4} max={64} onChange={(value) => onChange({ bars: value })} />
          <Color token="color" label="Ink" value={layer.color} fallback="#62F3C3" onChange={(value) => onChange({ color: value })} />
        </>
      )}

      {layer.kind === 'instrument' && (
        <>
          <Field token="title" label="Title" value={layer.title ?? ''} onChange={(value) => onChange({ title: value })} />
          <Field
            token="rows"
            label="Rows (label | value | unit)"
            value={layer.rows.map((row) => [row.label, row.value, row.unit ?? ''].join(' | ')).join('\n')}
            multiline
            onChange={(value) => {
              const rows = value
                .split('\n')
                .map((line) => line.split('|').map((part) => part.trim()))
                .filter((parts) => parts[0])
                .slice(0, 8)
                .map(([label = '', rowValue = '', unit = '']) => ({ label, value: rowValue, unit: unit || undefined }))
              onChange({ rows })
            }}
          />
          <Choice token="chart" label="Chart" value={layer.chart ?? 'bars'} options={[{ value: 'bars', label: 'bars' }, { value: 'none', label: 'none' }]} onChange={(value) => onChange({ chart: value })} />
          <Choice token="tone" label="Tone" value={tone} options={TONES} onChange={(value) => onChange({ tone: value })} />
        </>
      )}

      {layer.kind === 'image' && (
        <>
          <label className="studio-field scene-field" data-scene-field="image">
            <span className="studio-field-label">Artwork</span>
            <select className="scene-input" value={layer.wallpaper} onChange={(event) => onChange({ wallpaper: event.target.value })}>
              {SHELF_IMAGE_LIST.map((image) => (
                <option key={image.id} value={image.id}>
                  {image.name}
                </option>
              ))}
            </select>
            <span className="studio-hint">Bundled artwork only — no remote fetch.</span>
          </label>
          <Choice token="fit" label="Fit" value={layer.fit ?? 'cover'} options={[{ value: 'cover', label: 'Cover' }, { value: 'contain', label: 'Contain' }]} onChange={(value) => onChange({ fit: value })} />
          <Range token="overlay" label="Scrim" value={layer.overlay ?? 0.12} min={0} max={1} step={0.01} onChange={(value) => onChange({ overlay: value })} format={(value) => `${Math.round(value * 100)}%`} />
          <Range token="radius" label="Radius" value={layer.radius ?? 4} min={0} max={96} onChange={(value) => onChange({ radius: value })} />
        </>
      )}

      {layer.kind === 'clock' && (
        <>
          <Choice token="face" label="Face" value={layer.face ?? 'orbit'} options={CLOCK_FACES.map((face) => ({ value: face.id, label: face.name }))} onChange={(value) => onChange({ face: value })} />
          <Field token="label" label="Label" value={layer.label ?? ''} onChange={(value) => onChange({ label: value })} />
          <Range token="scale" label="Scale" value={layer.scale ?? 1} min={0.5} max={1.8} step={0.05} onChange={(value) => onChange({ scale: value })} format={(value) => `${value}×`} />
        </>
      )}

      {layer.kind === 'apps' && (
        <>
          <Range token="columns" label="Columns" value={layer.columns ?? 3} min={2} max={6} onChange={(value) => onChange({ columns: Math.round(value) })} />
          <label className="studio-field scene-field">
            <span className="studio-field-head">
              <span className="studio-field-label">App labels</span>
              <input type="checkbox" checked={layer.labels ?? true} onChange={(event) => onChange({ labels: event.target.checked })} />
            </span>
          </label>
        </>
      )}
    </div>
  )
}

export function SceneEditor({
  scene,
  lock,
  previewScreen,
  selectedLayer,
  onPreview,
  onSelect,
  onScene,
  onLock,
  onApplyTemplate,
}: {
  scene?: SceneDoc
  lock: LockComposition
  previewScreen: Screen
  selectedLayer: string | null
  onPreview: (screen: Screen) => void
  onSelect: (id: string | null) => void
  onScene: (scene: SceneDoc) => void
  onLock: (lock: LockComposition) => void
  onApplyTemplate: (template: ReferenceScene) => void
}) {
  const active = Boolean(scene && scene.active !== false)
  const layers = active && scene ? scene.layers : []
  const selected = layers.find((layer) => layer.id === selectedLayer)
  const [selection, setSelection] = useState<string[]>(selectedLayer ? [selectedLayer] : [])
  useEffect(() => {
    if (selectedLayer) setSelection((prev) => (prev.includes(selectedLayer) ? prev : [selectedLayer]))
  }, [selectedLayer])
  const toggle = (id: string, additive: boolean) => {
    setSelection((prev) => (additive ? (prev.includes(id) ? prev.filter((entry) => entry !== id) : [...prev, id]) : [id]))
    onSelect(id)
  }
  const constrain = (list: SceneLayer[]) =>
    list.map((layer) => ({
      ...layer,
      x: Math.min(100 - layer.w, Math.max(0, Math.round(layer.x * 100) / 100)),
      y: Math.min(100 - layer.h, Math.max(0, Math.round(layer.y * 100) / 100)),
    }))
  const commitMoved = (next: SceneLayer[]) => {
    const changed = next.some((layer, index) => layer.x !== layers[index].x || layer.y !== layers[index].y)
    if (changed) writeScene({ layers: next })
    return changed
  }
  const runAlign = (mode: Parameters<typeof alignLayers>[2]) => commitMoved(constrain(alignLayers(layers, selection, mode)))
  const runDistribute = (mode: Parameters<typeof distributeLayers>[2]) => commitMoved(constrain(distributeLayers(layers, selection, mode)))
  const stageRef = useRef<HTMLDivElement>(null)
  const [band, setBand] = useState<{ ax: number; ay: number; bx: number; by: number; additive: boolean } | null>(null)
  const [moving, setMoving] = useState<{ id: string; dx: number; dy: number; x: number; y: number } | null>(null)
  const stagePoint = (event: React.PointerEvent) => {
    const box = stageRef.current?.getBoundingClientRect()
    if (!box) return { x: 0, y: 0 }
    return { x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 }
  }
  const stageDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.target !== stageRef.current) return
    const point = stagePoint(event)
    setBand({ ax: point.x, ay: point.y, bx: point.x, by: point.y, additive: event.shiftKey })
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const stageMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = stagePoint(event)
    if (band) setBand({ ...band, bx: point.x, by: point.y })
    if (moving) setMoving({ ...moving, dx: point.x - moving.x, dy: point.y - moving.y })
  }
  const stageUp = () => {
    if (band) {
      const rect = normalizeRect(band.ax, band.ay, band.bx, band.by)
      const hits = marqueeSelection(layers, rect)
      const next = band.additive ? extendSelection(selection, hits) : hits
      setSelection(next)
      onSelect(next.length === 1 ? next[0] : null)
      setBand(null)
    }
    if (moving) {
      writeScene({ layers: layers.map((layer) => (layer.id === moving.id ? { ...layer, x: moving.x + moving.dx, y: moving.y + moving.dy } : layer)) })
      setMoving(null)
    }
  }
  const layerDown = (event: React.PointerEvent<HTMLDivElement>, layer: SceneLayer) => {
    event.stopPropagation()
    toggle(layer.id, event.shiftKey)
    const point = stagePoint(event)
    setMoving({ id: layer.id, dx: 0, dy: 0, x: point.x, y: point.y })
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const [draftName, setDraftName] = useState(scene?.name ?? '')

  useEffect(() => {
    setDraftName(scene?.name ?? '')
  }, [scene?.name])

  const writeScene = (patch: Partial<SceneDoc>) => {
    onScene({ ...(scene ?? emptyScene()), active: true, ...patch })
  }
  const add = (kind: SceneLayer['kind']) => {
    const next = defaultLayer(kind, layers.length)
    writeScene({ layers: [...layers, next] })
    onSelect(next.id)
  }
  const update = (id: string, patch: Record<string, unknown>) => {
    writeScene({ layers: layers.map((layer) => (layer.id === id ? ({ ...layer, ...patch } as SceneLayer) : layer)) })
  }
  const move = (id: string, delta: number) => {
    const index = layers.findIndex((layer) => layer.id === id)
    const to = index + delta
    if (index < 0 || to < 0 || to >= layers.length) return
    const next = [...layers]
    const [entry] = next.splice(index, 1)
    next.splice(to, 0, entry)
    writeScene({ layers: next })
  }

  return (
    <div className="scene-editor" data-scene-editor>
      <section className="studio-group">
        <div className="studio-group-head">
          <p className="studio-kicker">Reference screens</p>
          <span>Build every row of the board</span>
        </div>
        <div className="scene-templates">
          {REFERENCE_SCENES.map((template) => (
            <button
              key={template.id}
              type="button"
              className="scene-template"
              data-scene-template={template.id}
              onClick={() => onApplyTemplate(template)}
            >
              <span className="scene-template-swatch" style={{ background: template.swatch }} />
              <span>
                <strong>{template.name}</strong>
                <small>{template.detail}</small>
              </span>
              <em>{template.target === 'lock' ? 'LOCK' : 'HOME'}</em>
            </button>
          ))}
        </div>
      </section>

      <section className="studio-group">
        <div className="studio-group-head">
          <p className="studio-kicker">Artboard</p>
          <span>Preview the surface you are composing</span>
        </div>
        <SegmentedControl
          label="Composition preview"
          value={previewScreen}
          onChange={(next) => {
            if (next === 'home' || next === 'lock') onPreview(next)
          }}
          layout="fill"
          size="sm"
        >
          <SegmentedControlItem value="home" label="Home" />
          <SegmentedControlItem value="lock" label="Lock" />
        </SegmentedControl>
      </section>

      <section className="studio-group">
        <div className="studio-group-head">
          <p className="studio-kicker">Scene</p>
          <span>{active ? sceneName(scene) : 'Legacy Home zones'}</span>
        </div>
        {active && scene ? (
          <>
            <Field token="scene.name" label="Scene name" value={draftName} onChange={(value) => { setDraftName(value); writeScene({ name: value }) }} />
            <label className="studio-field scene-field">
              <span className="studio-field-head">
                <span className="studio-field-label">Keep dock</span>
                <input type="checkbox" checked={scene.dock} onChange={(event) => writeScene({ dock: event.target.checked })} />
              </span>
            </label>
            <div className="scene-actions">
              <button type="button" className="studio-secondary" onClick={() => onScene({ ...scene, active: false })}>
                Return to legacy Home
              </button>
              <button type="button" className="studio-secondary" data-scene-clear onClick={() => onScene({ ...emptyScene(), layers: [] })}>
                Empty canvas
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="studio-hint">Choose a reference screen above, or start a blank canvas and add layers.</p>
            {scene && scene.layers.length > 0 && (
              <button type="button" className="studio-primary" data-scene-resume onClick={() => onScene({ ...scene, active: true })}>
                Use saved scene
              </button>
            )}
            <button type="button" className={scene && scene.layers.length > 0 ? 'studio-secondary' : 'studio-primary'} data-scene-blank onClick={() => onScene(emptyScene())}>
              Start blank canvas
            </button>
          </>
        )}
      </section>

      {active && scene && (
        <section className="studio-group">
          <div className="studio-group-head">
            <p className="studio-kicker">Layers</p>
            <span>{layers.length} / 32</span>
          </div>
          <div className="scene-add">
            {ADD.map((entry) => (
              <button key={entry.kind} type="button" data-scene-add={entry.kind} disabled={layers.length >= 32} onClick={() => add(entry.kind)}>
                + {entry.label}
              </button>
            ))}
          </div>
          <div
            className="scene-stage"
            data-scene-stage
            ref={stageRef}
            onPointerDown={stageDown}
            onPointerMove={stageMove}
            onPointerUp={stageUp}
            onPointerLeave={stageUp}
          >
            {layers.map((layer) => {
              const shift = moving && moving.id === layer.id ? { x: moving.dx, y: moving.dy } : { x: 0, y: 0 }
              return (
                <div
                  key={layer.id}
                  className={selection.includes(layer.id) ? 'scene-node is-selected' : 'scene-node'}
                  data-scene-node={layer.id}
                  style={{ left: `${layer.x + shift.x}%`, top: `${layer.y + shift.y}%`, width: `${layer.w}%`, height: `${layer.h}%` }}
                  onPointerDown={(event) => layerDown(event, layer)}
                >
                  <span>{layerTitle(layer)}</span>
                </div>
              )
            })}
            {band && (
              <div
                className="scene-marquee"
                data-scene-marquee
                style={(() => {
                  const rect = normalizeRect(band.ax, band.ay, band.bx, band.by)
                  return { left: `${rect.x}%`, top: `${rect.y}%`, width: `${rect.w}%`, height: `${rect.h}%` }
                })()}
              />
            )}
          </div>
          <div className="scene-align" data-scene-selection={selection.join(',')}>
            <div className="scene-align-head">
              <span data-scene-selection-count>{selection.length} selected</span>
              <button type="button" className="studio-secondary" data-scene-selection-clear disabled={selection.length === 0} onClick={() => { setSelection([]); onSelect(null) }}>Clear</button>
            </div>
            <p className="studio-hint">Shift-click layers to add them to the selection.</p>
            <div className="scene-align-row">
              {ALIGN_MODES.map((mode) => (
                <button key={mode.id} type="button" data-scene-align={mode.id} disabled={!canAlign(layers, selection, mode.id)} onClick={() => runAlign(mode.id)}>{mode.label}</button>
              ))}
              {DISTRIBUTE_MODES.map((mode) => (
                <button key={mode.id} type="button" data-scene-distribute={mode.id} disabled={!canDistribute(layers, selection, mode.id)} onClick={() => runDistribute(mode.id)}>{mode.label}</button>
              ))}
            </div>
          </div>
          <div className="scene-layers">
            {layers.length === 0 && <p className="studio-hint">Empty canvas. Add a layer to start the composition.</p>}
            {layers.map((layer, index) => (
              <article className={`scene-layer-card ${selected?.id === layer.id ? 'is-on' : ''}`} key={layer.id} data-scene-layer-row={layer.id}>
                <button type="button" className="scene-layer-head" data-scene-layer-select={layer.id} onClick={(event) => toggle(layer.id, event.shiftKey)} aria-expanded={selected?.id === layer.id}>
                  <span className="scene-layer-index">{String(index + 1).padStart(2, '0')}</span>
                  <span>{layerTitle(layer)}</span>
                  <em>{layer.kind}</em>
                </button>
                {selected?.id === layer.id && (
                  <>
                    <LayerFields layer={layer} onChange={(patch) => update(layer.id, patch)} />
                    <div className="scene-layer-actions">
                      <button type="button" onClick={() => move(layer.id, -1)} disabled={index === 0} aria-label="Move layer back">Back</button>
                      <button type="button" onClick={() => move(layer.id, 1)} disabled={index === layers.length - 1} aria-label="Move layer forward">Forward</button>
                      <button type="button" className="is-danger" data-scene-layer-remove={layer.id} onClick={() => { writeScene({ layers: layers.filter((entry) => entry.id !== layer.id) }); onSelect(null) }}>
                        Remove
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="studio-group">
        <div className="studio-group-head">
          <p className="studio-kicker">Lock / clock</p>
          <span>Big compositions live on the lock surface</span>
        </div>
        <Choice token="lock.layout" label="Composition" value={lock.layout} options={LOCK_LAYOUTS} onChange={(value) => onLock({ ...lock, layout: toggleValue(lock.layout, ['classic', 'stacked', 'editorial', 'alarm'], value) })} />
        <Range token="lock.scale" label="Clock size" value={lock.clockScale} min={0.8} max={1.6} step={0.05} onChange={(value) => onLock({ ...lock, clockScale: value })} format={(value) => `${value}×`} />
      </section>
    </div>
  )
}
