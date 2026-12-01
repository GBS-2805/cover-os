/**
 * Studio: one shell over the live ThemeDoc v2 document.
 *
 * The left half is a read-only render of the real HomeScreen, driven by the
 * resolved document and the same CSS-variable resolver the OS uses. The right
 * half is a single-mode inspector; presets preview against the current document
 * without writing, and every real edit goes through `setTheme(patch, scope)`
 * with one undo entry. Scope tabs keep the existing OS -> user -> app cascade.
 */
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { Activity, ArrowUpRight, Check, Download, Image as ImageIcon, LayoutDashboard, Map, Palette, Redo2, RotateCcw, Share2, SlidersHorizontal, Type as TypeIcon, Undo2, Upload, X } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'

import type { LockComposition, SceneDoc, ThemeDoc, ThemeLayout } from '../contracts/documents'
import { DEFAULT_SETTINGS } from '../defaults'
import { SHELF_FONTS, SHELF_PATTERNS, SHELF_WALLPAPER_LIST } from '../assets/registry'
import { WallpaperPicker } from '../components/WallpaperPicker'
import { useNow } from '../lib/hooks'
import { TARGET_FLOOR_LIMITS } from '../a11yTargets'
import { binder } from '../bindings'
import { FRAME_BUDGET_LIMITS } from '../perf/frameBudget'
import { EFFECT_LIMITS } from '../perf/effects'
import { TEXT_ART, TEXT_ART_NAMES } from '../typeArt'
import { useData, useOS } from '../store'
import { lintTheme, type ThemeLintWarning } from '../theme/lint'
import { exportThemePack, parseThemePack } from '../theme/pack'
import { THEME_PRESET_DOCS, type ThemePresetDoc } from '../theme/presets'
import type { ReferenceScene } from '../theme/scenes'
import { readSurfaceSettings, settingsFromTheme, type ThemePatch, type ThemeScope } from '../theme/store'
import type { AppProps, Surface } from '../types'
import { AstryxAppearance } from './AstryxAppearance'
import { PresetThumb } from './PresetThumb'
import { SceneEditor } from './SceneEditor'
import { CapabilityInspector } from './Inspector'
import { StudioSizes } from './StudioSizes'
import { StudioPreview, type PreviewRegion } from './StudioPreview'
import './studio.css'

type ScopeTab = 'global' | Surface
type Mode = 'look' | 'type' | 'form' | 'compose' | 'motion' | 'assets' | 'share' | 'registry'

const SCOPE_LABEL: Record<ScopeTab, string> = { global: 'Phone', cover: 'Cover', main: 'Inner' }
const MODES: { id: Mode; label: string; title: string; detail: string }[] = [
  { id: 'look', label: 'Look', title: 'Surface and signal', detail: 'Presets, accents and the character of the surface.' },
  { id: 'type', label: 'Type', title: 'Typefaces and scale', detail: 'Four bundled faces, measured for the live shell.' },
  { id: 'form', label: 'Form', title: 'Shape, density and grid', detail: 'Corners, rules and the rhythm of the home grid.' },
  { id: 'compose', label: 'Compose', title: 'Screens and instruments', detail: 'Reference boards, floating cards, orbs, panels, custom widgets and lock compositions.' },
  { id: 'motion', label: 'Motion', title: 'Speed and spring', detail: 'Real shell durations, tuned without a reload.' },
  { id: 'assets', label: 'Assets', title: 'Wallpapers and patterns', detail: 'Six offline wallpapers and six generated patterns.' },
  { id: 'registry', label: 'Registry', title: 'Capability inspector', detail: 'Every capability row has a control or states why it is not editable.' },
  { id: 'share', label: 'Share', title: 'Pack this document', detail: 'Move this scope in one validated theme pack.' },
]
const MODE_ICONS = {
  look: Palette,
  type: TypeIcon,
  form: SlidersHorizontal,
  compose: LayoutDashboard,
  motion: Activity,
  assets: ImageIcon,
  share: Share2,
  registry: SlidersHorizontal,
}
const CORNERS = [
  { value: 'soft' as const, label: 'Soft' },
  { value: 'round' as const, label: 'Round' },
  { value: 'square' as const, label: 'Sharp' },
]
const DISPLAY_FACE_OPTIONS = [
  { value: 'display', label: 'Bricolage Grotesque' },
  ...Object.values(SHELF_FONTS).map((font) => ({ value: font.cssFamily, label: font.name })),
]
const MONO_FACE_OPTIONS = [
  { value: 'mono', label: 'System mono' },
  ...Object.values(SHELF_FONTS).map((font) => ({ value: font.cssFamily, label: font.name })),
]
const WEIGHTS = [
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semibold' },
  { value: 700, label: 'Bold' },
]
const TEXT_ART_CHOICES = TEXT_ART.map((art) => ({ value: art, label: TEXT_ART_NAMES[art] }))
const ICONS = [
  { value: 'soft' as const, label: 'Soft' },
  { value: 'pixel' as const, label: 'Pixel' },
  { value: 'mono' as const, label: 'Mono' },
]
const CONTRASTS = [
  { value: 'standard' as const, label: 'Standard' },
  { value: 'high' as const, label: 'High' },
]
const DENSITIES = [
  { value: 'airy' as const, label: 'Airy' },
  { value: 'compact' as const, label: 'Compact' },
]
const GRID_COLUMNS = [
  { value: 2 as const, label: '2 up' },
  { value: 3 as const, label: '3 up' },
  { value: 4 as const, label: '4 up' },
]
const ICON_SIZES = [
  { value: 'small' as const, label: 'Small' },
  { value: 'medium' as const, label: 'Medium' },
  { value: 'large' as const, label: 'Large' },
]
const ICON_SHAPES = [
  { value: 'auto' as const, label: 'Auto' },
  { value: 'rounded' as const, label: 'Rounded' },
  { value: 'circle' as const, label: 'Circle' },
  { value: 'square' as const, label: 'Square' },
]
const SPRINGS = [
  { value: 'soft' as const, label: 'Soft' },
  { value: 'snappy' as const, label: 'Snappy' },
  { value: 'none' as const, label: 'None' },
]
const ACCENT_SWATCHES = [
  { name: 'Mono', accent: '#EDEDED', accent2: '#9C9C9C' },
  { name: 'Violet', accent: '#8B7BFF', accent2: '#FF7BC4' },
  { name: 'Mint', accent: '#4BE0A8', accent2: '#8FE9FF' },
  { name: 'Coral', accent: '#FF7A59', accent2: '#FFC46B' },
  { name: 'Sky', accent: '#54AEFF', accent2: '#9C8CFF' },
  { name: 'Lime', accent: '#C6F24A', accent2: '#5AE0A8' },
]
const LINT_MODE: Record<string, Mode> = {
  contrast: 'look',
  'ink-contrast': 'look',
  state: 'look',
  hairlines: 'form',
  'type-scale': 'type',
  targets: 'form',
  margin: 'form',
  motion: 'motion',
}
const REGION_MODE: Record<PreviewRegion, Mode> = {
  wallpaper: 'assets',
  status: 'type',
  widgets: 'form',
  apps: 'form',
  dock: 'form',
  gesture: 'form',
}
const CSS_COLOUR = /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/i

function colourInputValue(value: string): string {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const [r, g, b] = value.slice(1).split('')
    return `#${r}${r}${g}${g}${b}${b}`
  }
  const rgb = value.trim().match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i)
  if (!rgb) return '#000000'
  const channels = rgb.slice(1, 4).map((part) => Math.min(255, Number(part)))
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
}

function ColourField({
  token,
  label,
  value,
  onChange,
  hint,
}: {
  token: string
  label: string
  value: string
  onChange: (next: string) => void
  hint?: string
}) {
  const [text, setText] = useState(value)
  const [invalid, setInvalid] = useState(false)

  useEffect(() => {
    setText(value)
    setInvalid(false)
  }, [value])

  const write = (next: string) => {
    setText(next)
    if (CSS_COLOUR.test(next.trim())) {
      setInvalid(false)
      onChange(next.trim())
    } else {
      setInvalid(true)
    }
  }

  return (
    <div className="studio-field studio-colour-field" data-studio-token={token}>
      <div className="studio-field-head">
        <span className="studio-field-label">{label}</span>
        <span className="studio-field-value">{value}</span>
      </div>
      <div className="studio-colour-row">
        <input
          type="color"
          aria-label={`${label} colour`}
          value={colourInputValue(value)}
          onChange={(event) => write(event.target.value)}
        />
        <input
          className="studio-hex-input"
          type="text"
          aria-label={`${label} hex value`}
          spellCheck={false}
          value={text}
          onChange={(event) => write(event.target.value)}
        />
      </div>
      {invalid && (
        <p className="studio-invalid" role="status" data-studio-invalid={token}>
          Enter a hex or rgb/rgba colour such as #4BE0A8 or rgba(20, 22, 30, 0.18). Nothing was written.
        </p>
      )}
      {hint && <p className="studio-hint">{hint}</p>}
    </div>
  )
}

function StudioRange({
  token,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  hint,
}: {
  token: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  format: (value: number) => string
  hint?: string
}) {
  const id = `studio-${token.replace(/\./g, '-')}`
  return (
    <div className="studio-field" data-studio-token={token}>
      <div className="studio-field-head">
        <label className="studio-field-label" htmlFor={id}>
          {label}
        </label>
        <output className="studio-field-value" htmlFor={id}>
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        className="studio-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint && <p className="studio-hint">{hint}</p>}
    </div>
  )
}

/* P9: the limits this screen holds itself to, one entry per bound row. The range is the document's own, so the
   control cannot offer a value the validator would refuse; the value and the write come from the row's binding. */
const BOUND_LIMITS = [
  { capability: 'performance.budgets', token: 'performance.frameBudget', label: 'Frame budget', unit: 'ms', step: 4, min: FRAME_BUDGET_LIMITS.min, max: FRAME_BUDGET_LIMITS.max },
  { capability: 'performance.effects', token: 'performance.effects', label: 'Effect budget', unit: '', step: 1, min: EFFECT_LIMITS.min, max: EFFECT_LIMITS.max },
  { capability: 'a11y.targets', token: 'a11y.targets', label: 'Tap floor', unit: 'px', step: 2, min: TARGET_FLOOR_LIMITS.min, max: TARGET_FLOOR_LIMITS.max },
]

function StudioChoice<T extends string | number>({
  token,
  label,
  value,
  options,
  onChange,
  layout = 'fill',
}: {
  token: string
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  layout?: 'fill' | 'hug'
}) {
  return (
    <div className="studio-field" data-studio-token={token}>
      <div className="studio-field-head">
        <span className="studio-field-label">{label}</span>
        <span className="studio-field-meta">{options.find((option) => option.value === value)?.label ?? String(value)}</span>
      </div>
      <SegmentedControl
        label={label}
        value={String(value)}
        onChange={(next) => {
          const option = options.find((candidate) => String(candidate.value) === next)
          if (option) onChange(option.value)
        }}
        layout={layout}
        size="sm"
      >
        {options.map((option) => (
          <SegmentedControlItem
            key={String(option.value)}
            value={String(option.value)}
            label={option.label}
          />
        ))}
      </SegmentedControl>
    </div>
  )
}

function StudioSelect<T extends string>({
  token,
  label,
  value,
  options,
  onChange,
}: {
  token: string
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="studio-field" data-studio-token={token}>
      <div className="studio-field-head">
        <span className="studio-field-label">{label}</span>
        <span className="studio-field-meta">{options.find((option) => option.value === value)?.label ?? value}</span>
      </div>
      <Selector
        label={label}
        isLabelHidden
        value={value}
        options={options}
        onChange={(next) => {
          const option = options.find((candidate) => candidate.value === next)
          if (option) onChange(option.value)
        }}
        size="sm"
        width="100%"
      />
    </div>
  )
}

function StudioSwitch({
  token,
  label,
  checked,
  onChange,
  hint,
}: {
  token: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  hint?: string
}) {
  return (
    <div className="studio-field" data-studio-token={token}>
      <div className="studio-field-head">
        <span className="studio-field-label">{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          className={`studio-switch ${checked ? 'is-on' : ''}`}
          onClick={() => onChange(!checked)}
        >
          <span />
        </button>
      </div>
      {hint && <p className="studio-hint">{hint}</p>}
    </div>
  )
}

function InlineLint({ warnings, mode }: { warnings: ThemeLintWarning[]; mode: Mode }) {
  const visible = warnings.filter((warning) => LINT_MODE[warning.id] === mode)
  if (visible.length === 0) {
    if (mode === 'look' && warnings.length === 0) {
      return (
        <p className="studio-lint-none" data-studio-lint="none">
          <Check size={14} /> No token warnings at these values.
        </p>
      )
    }
    return null
  }
  return (
    <div className="studio-lint-inline" aria-live="polite">
      {visible.map((warning) => (
        <p key={warning.id} data-studio-lint={warning.id} data-severity={warning.severity}>
          {warning.message}
        </p>
      ))}
    </div>
  )
}

export function StudioApp({ close }: AppProps) {
  const {
    s,
    surface,
    theme,
    setTheme,
    resetTheme,
    resolveTheme,
    themeOverrideScopes,
    apps,
    notifications,
  } = useOS()
  const { photos } = useData()
  const now = useNow(30_000)
  const [scope, setScope] = useState<ScopeTab>(surface)
  const [mode, setMode] = useState<Mode>('look')
  const [mapOpen, setMapOpen] = useState(false)
  const [activeRegion, setActiveRegion] = useState<PreviewRegion | null>(null)
  const [compare, setCompare] = useState<ThemePresetDoc | null>(null)
  const [past, setPast] = useState<{ target: ThemeScope; doc: ThemeDoc | null }[]>([])
  const [future, setFuture] = useState<{ target: ThemeScope; doc: ThemeDoc | null }[]>([])
  const [packError, setPackError] = useState('')
  const [previewScreen, setPreviewScreen] = useState<'home' | 'lock'>('home')
  const [selectedLayer, setSelectedLayer] = useState<string | null>(null)
  const [inspectorOpen, setInspectorOpen] = useState(false)

  const target: ThemeScope = scope
  const doc: ThemeDoc = target === surface ? theme : resolveTheme(target)
  const previewSurface: Surface = scope === 'cover' || scope === 'main' ? scope : surface
  /* The artboard previews the document that will actually ship on the target
     surface. Editing the phone scope while that surface owns an override must
     show the override, or the preview would ignore the cascade. */
  const previewDoc = resolveTheme(previewSurface)
  const gridCols = doc.principles.grid.cols === 2 || doc.principles.grid.cols === 3 ? doc.principles.grid.cols : 4
  /* Home layout follows the surface whose document is being edited. A missing
     layout token means the document predates it (or is a preset), so the live
     Settings for that surface are the honest starting values. */
  const layoutSettingsFor = (candidate: ThemeScope) => {
    if (candidate !== 'cover' && candidate !== 'main') return s
    if (candidate === surface) return s
    return { ...DEFAULT_SETTINGS, ...(readSurfaceSettings(window.localStorage, candidate) ?? {}) }
  }
  const layoutFor = (candidate: ThemeScope): ThemeLayout => {
    const mapped = settingsFromTheme(resolveTheme(candidate), layoutSettingsFor(candidate))
    return {
      iconSize: mapped.iconSize ?? 'medium',
      iconShape: mapped.iconShape ?? 'auto',
      appLabelScale: mapped.appLabelScale ?? 1.4,
      appLabels: mapped.appLabels ?? true,
    }
  }
  const layout = layoutFor(scope)
  const lock: LockComposition = doc.lock ?? { layout: 'classic', clockScale: 1 }
  const hasOverride = (candidate: ThemeScope): boolean => {
    if (candidate === 'global') return true
    return themeOverrideScopes.includes(candidate as Surface)
  }
  const inherited = target !== 'global' && !hasOverride(target)
  const warnings = lintTheme(doc)

  const snapshot = (candidate: ThemeScope): ThemeDoc | null =>
    /* Materialise the effective Home layout into history entries. Older scope
       documents can omit it, and undo must restore the layout the user saw —
       not leave the post-edit Settings as the fallback. */
    hasOverride(candidate) ? { ...resolveTheme(candidate), layout: layoutFor(candidate) } : null
  const remember = (candidate: ThemeScope) => {
    const previous = snapshot(candidate)
    setPast((prev) => [...prev.slice(-39), { target: candidate, doc: previous }])
    setFuture([])
  }
  const restore = (candidate: ThemeScope, next: ThemeDoc | null) => {
    if (next) setTheme(next, candidate)
    else resetTheme(candidate)
  }
  const applyTheme = (patch: ThemePatch | ThemeDoc) => {
    remember(target)
    setTheme(patch, target)
  }
  const commit = (patch: ThemePatch) => applyTheme(patch)
  const commitLayout = (patch: Partial<ThemeLayout>) => commit({ layout: { ...layout, ...patch } })
  /* P9: a bound limit drawn from the registry. The row names the capability; its binding reads and writes the
     document, so this screen never learns where the limit is stored, and the range is the document's own. A row
     whose binding is missing states that instead of vanishing. */
  const boundLimit = (row: (typeof BOUND_LIMITS)[number]) => {
    const binding = binder('main', row.capability)
    if (!binding) {
      return (
        <p className="studio-hint" data-studio-token={row.token} key={row.token}>
          {row.capability} has no binding on this screen yet.
        </p>
      )
    }
    const value = binding.read(doc)
    return (
      <StudioRange
        key={row.token}
        token={row.token}
        label={row.label}
        value={typeof value === 'number' ? value : row.min}
        min={row.min}
        max={row.max}
        step={row.step}
        onChange={(next) => applyTheme(binding.write(doc, next))}
        format={(next) => `${next}${row.unit}`}
      />
    )
  }
  const undo = () => {
    const entry = past[past.length - 1]
    if (!entry) return
    const current = snapshot(entry.target)
    setPast(past.slice(0, -1))
    setFuture((prev) => [...prev.slice(-39), { target: entry.target, doc: current }])
    restore(entry.target, entry.doc)
  }
  const redo = () => {
    const entry = future[future.length - 1]
    if (!entry) return
    const current = snapshot(entry.target)
    setFuture(future.slice(0, -1))
    setPast((prev) => [...prev.slice(-39), { target: entry.target, doc: current }])
    restore(entry.target, entry.doc)
  }

  const downloadPack = () => {
    /* Materialise the effective layout into the pack. A preset document omits
       the optional layout tokens, but a pack the user exports should restore
       the Home layout they can see, not silently leave it at defaults. */
    const packDoc: ThemeDoc = { ...doc, layout }
    const blob = new Blob([exportThemePack(packDoc)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `lumen-${scope}-theme.json`
    link.click()
    URL.revokeObjectURL(url)
  }
  const importPack = async (file: File | undefined) => {
    if (!file) return
    const result = parseThemePack(await file.text())
    if (!result.ok) {
      setPackError(result.error)
      return
    }
    setPackError('')
    applyTheme(result.doc)
  }

  const focusRegion = (region: PreviewRegion) => {
    setActiveRegion(region)
    setMode(REGION_MODE[region])
    setInspectorOpen(true)
  }
  const startCompare = (preset: ThemePresetDoc) => {
    setCompare(preset)
    setMapOpen(false)
  }
  const applyCompare = () => {
    if (!compare) return
    const preset = compare
    setCompare(null)
    applyTheme(preset.doc)
  }
  const commitScene = (next: SceneDoc) => commit({ scene: next })
  const commitLock = (next: LockComposition) => commit({ lock: next })
  const applyReference = (template: ReferenceScene) => {
    setCompare(null)
    setSelectedLayer(null)
    setPreviewScreen(template.target === 'lock' ? 'lock' : 'home')
    /* The template is a complete document, so applying it uses the same
       validated write path as a preset while the scene/lock tokens travel in
       the same document as every other appearance token. */
    applyTheme(template.doc)
  }

  const scopeHint =
    scope === 'global'
      ? 'The base look for this phone. Screens and apps follow it until you make a separate look.'
      : inherited
        ? 'This screen follows the phone look until you change something here.'
        : 'This screen has its own look. Reset returns it to the phone look.'

  const activeMode = MODES.find((entry) => entry.id === mode) ?? MODES[0]

  return (
    <div
      className={`app studio-app studio-shell-v3 ${compare ? 'is-comparing' : ''} ${inspectorOpen ? 'is-inspector-open' : ''}`}
      data-studio-shell="2"
      data-studio-scope={scope}
      data-studio-inherited={inherited ? 'true' : 'false'}
      data-studio-overrides={themeOverrideScopes.join(',')}
      data-studio-accent={doc.color.accent}
      data-studio-accent2={doc.color.accentAlt}
      data-studio-surface-colour={doc.color.surface}
      data-studio-radius={String(doc.geometry.radii.tile)}
      data-studio-corner={doc.geometry.corner}
      data-studio-density={doc.density}
      data-studio-grid-cols={String(doc.principles.grid.cols)}
      data-studio-icons={String(doc.icons)}
      data-studio-icon-size={layout.iconSize}
      data-studio-icon-shape={layout.iconShape}
      data-studio-label-scale={String(layout.appLabelScale)}
      data-studio-app-labels={layout.appLabels ? 'on' : 'off'}
      data-studio-scale={String(doc.type.scale)}
      data-studio-display-font={doc.type.families.display}
      data-studio-mono-font={doc.type.families.mono}
      data-studio-state-hover={String(doc.color.state.hover)}
      data-studio-wallpaper={doc.wallpaper.id}
      data-studio-motion={doc.motion.reduced ? 'off' : 'on'}
      data-studio-motion-speed={String(doc.motion.speed)}
      data-studio-history={String(past.length)}
      data-studio-future={String(future.length)}
      data-studio-mode={mode}
      data-studio-preview-screen={previewScreen}
      data-studio-scene={doc.scene?.active === false ? 'inactive' : doc.scene ? doc.scene.name ?? 'custom' : 'none'}
      data-studio-lock-layout={lock.layout}
      data-studio-region-active={activeRegion ?? ''}
      data-studio-compare={compare?.id ?? ''}
      data-studio-lint-count={String(warnings.length)}
      data-studio-theme-mode={doc.mode}
      data-studio-theme-direction={doc.direction ?? 'ltr'}
    >
      <header className="studio-topbar">
        <div className="studio-id">
          <span className="studio-mark" aria-hidden>L</span>
          <div className="studio-id-copy">
            <p className="studio-kicker">Lumen / theme system</p>
            <h1>Studio<span>.</span></h1>
          </div>
        </div>
        <div className="studio-top-meta">
          <span>{SCOPE_LABEL[scope]}</span>
          <span>{inherited ? 'USES PHONE LOOK' : 'CUSTOMIZED HERE'}</span>
        </div>
        <div className="studio-history">
          <button type="button" className="studio-icon" data-studio-undo aria-label="Undo" disabled={past.length === 0} onClick={undo}>
            <Undo2 size={16} />
          </button>
          <button type="button" className="studio-icon" data-studio-redo aria-label="Redo" disabled={future.length === 0} onClick={redo}>
            <Redo2 size={16} />
          </button>
          <button
            type="button"
            className="studio-reset"
            data-studio-reset
            onClick={() => {
              remember(target)
              resetTheme(target)
            }}
          >
            <RotateCcw size={15} />
            Reset
          </button>
          <button type="button" className="studio-open-os" data-studio-done onClick={close} aria-label="Back to Home">
            <span>Done</span>
            <ArrowUpRight size={16} />
          </button>
        </div>
      </header>

      <div className="studio-scopebar">
        <span className="studio-scope-label">Editing</span>
        <div className="studio-scopes" role="group" aria-label="Where this look applies">
          {(['global', 'cover', 'main'] as ScopeTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              className={`studio-scope ${scope === tab ? 'is-on' : ''}`}
              data-scope={tab}
              aria-pressed={scope === tab}
              onClick={() => {
                setScope(tab)
                setActiveRegion(null)
                setCompare(null)
              }}
            >
              {SCOPE_LABEL[tab]}
              {tab !== 'global' && themeOverrideScopes.includes(tab) && (
                <span className="studio-dot" aria-hidden />
              )}
            </button>
          ))}
        </div>
        <p className="studio-scope-note">{scopeHint}</p>
      </div>

      <div className="studio-body">
        <nav className="studio-modes" aria-label="Studio categories">
          <div className="studio-modes-head">
            <span>Workspace</span>
            <em>0{MODES.length} tools</em>
          </div>
          {MODES.map((entry, index) => {
            const Icon = MODE_ICONS[entry.id]
            return (
              <button
                key={entry.id}
                type="button"
                className={`studio-mode ${mode === entry.id ? 'is-on' : ''}`}
                data-studio-mode-tab={entry.id}
                aria-pressed={mode === entry.id}
                aria-current={mode === entry.id ? 'page' : undefined}
                onClick={() => {
                  setMode(entry.id)
                  setActiveRegion(null)
                  setInspectorOpen(true)
                }}
              >
                <Icon size={16} strokeWidth={1.8} aria-hidden />
                <span className="studio-mode-index">0{index + 1}</span>
                <strong>{entry.label}</strong>
              </button>
            )
          })}
          <div className="studio-modes-foot">
            <span className={`studio-health ${warnings.length ? 'has-warnings' : ''}`}>
              <i aria-hidden />
              {warnings.length ? `${warnings.length} ${warnings.length === 1 ? 'check' : 'checks'}` : 'All checks clear'}
            </span>
            <small>Live preview</small>
          </div>
        </nav>

        <section className="studio-stage" aria-label="Home screen preview">
          <header className="studio-stage-head">
            <div>
              <p className="studio-kicker">Artboard / {previewSurface === 'main' ? 'Inner' : 'Cover'}</p>
              <h2>{compare ? 'Before / after' : previewScreen === 'lock' ? 'Lock screen' : 'Home screen'}</h2>
            </div>
            <div className="studio-stage-tools">
              {!compare && (
                <div className="studio-stage-tabs" role="group" aria-label="Preview screen">
                  <button
                    type="button"
                    className={previewScreen === 'home' ? 'is-on' : ''}
                    aria-pressed={previewScreen === 'home'}
                    data-studio-preview-tab="home"
                    onClick={() => {
                      setPreviewScreen('home')
                      setMapOpen(false)
                    }}
                  >
                    Home
                  </button>
                  <button
                    type="button"
                    className={previewScreen === 'lock' ? 'is-on' : ''}
                    aria-pressed={previewScreen === 'lock'}
                    data-studio-preview-tab="lock"
                    onClick={() => {
                      setPreviewScreen('lock')
                      setMapOpen(false)
                    }}
                  >
                    Lock
                  </button>
                </div>
              )}
              <span className="studio-live"><i aria-hidden /> Live</span>
              {warnings.length > 0 && (
                <span className="studio-lint-chip" data-studio-lint-chip>
                  {warnings.length} {warnings.length === 1 ? 'check' : 'checks'}
                </span>
              )}
              {!compare && previewScreen === 'home' && (
                <button
                  type="button"
                  className={`studio-stage-action ${mapOpen ? 'is-on' : ''}`}
                  data-studio-region-map
                  aria-pressed={mapOpen}
                  onClick={() => setMapOpen((open) => !open)}
                >
                  <Map size={15} />
                  {mapOpen ? 'Close picker' : 'Pick an area'}
                </button>
              )}
              <button
                type="button"
                className="studio-sheet-toggle"
                aria-controls="studio-inspector"
                aria-expanded={inspectorOpen}
                data-studio-sheet-toggle
                onClick={() => setInspectorOpen((open) => !open)}
              >
                <SlidersHorizontal size={15} />
                Controls
              </button>
            </div>
          </header>

          {compare ? (
            <>
              <div className="studio-compare-grid">
                <section className="studio-compare-variant" data-studio-compare-variant="current">
                  <header className="studio-compare-variant-head">
                    <span className="studio-kicker">Current</span>
                    <span>Home + Lock</span>
                  </header>
                  <div className="studio-compare-pair">
                    <StudioPreview doc={previewDoc} surface={previewSurface} label="Home" compact screen="home" />
                    <StudioPreview doc={previewDoc} surface={previewSurface} label="Lock" compact screen="lock" />
                  </div>
                </section>
                <section className="studio-compare-variant" data-studio-compare-variant="preset">
                  <header className="studio-compare-variant-head">
                    <span className="studio-kicker">Preset</span>
                    <strong>{compare.name}</strong>
                  </header>
                  <div className="studio-compare-pair">
                    <StudioPreview doc={compare.doc} surface={previewSurface} label="Home" compact screen="home" />
                    <StudioPreview doc={compare.doc} surface={previewSurface} label="Lock" compact screen="lock" />
                  </div>
                </section>
              </div>
              <div className="studio-compare-bar" data-studio-compare-bar>
                <div>
                  <p className="studio-kicker">Preset preview</p>
                  <strong>{compare.name}</strong>
                  <span>{compare.detail}</span>
                </div>
                <div className="studio-compare-actions">
                  <button type="button" className="studio-secondary" data-studio-compare-revert onClick={() => setCompare(null)}>
                    Back to current
                  </button>
                  <button type="button" className="studio-primary" data-studio-compare-apply onClick={applyCompare}>
                    <Check size={15} /> Use preset
                  </button>
                </div>
              </div>
            </>
          ) : (
            <StudioPreview
              doc={previewDoc}
              surface={previewSurface}
              mapOpen={mapOpen && previewScreen === 'home'}
              activeRegion={activeRegion}
              onRegion={focusRegion}
              screen={previewScreen}
            />
          )}

          <p className="studio-stage-foot">
            {compare
              ? 'Nothing is saved until you use the preset. Back to current discards the comparison.'
              : previewScreen === 'lock'
                ? 'A preview of the real lock screen, driven by this document’s clock composition.'
                : 'A preview of the real Home screen, driven by the same scene and effective settings as the shell.'}
          </p>
        </section>

        {inspectorOpen && (
          <button
            type="button"
            className="studio-sheet-scrim"
            aria-label="Close controls"
            onClick={() => setInspectorOpen(false)}
          />
        )}
        <aside className="studio-inspector" id="studio-inspector" data-studio-inspector>
          <div className="studio-sheet-grip" aria-hidden />
          <header className="studio-inspector-head">
            <div>
              <p className="studio-kicker">0{MODES.findIndex((entry) => entry.id === mode) + 1} / {activeMode.label}</p>
              <h2>{activeMode.title}</h2>
              <p className="studio-inspector-detail">{activeMode.detail}</p>
            </div>
            <button
              type="button"
              className="studio-sheet-close"
              aria-label="Close controls"
              onClick={() => setInspectorOpen(false)}
            >
              <span>Close</span>
              <X size={16} aria-hidden />
            </button>
          </header>
          <div className="studio-inspector-body" key={mode}>
            {mode === 'registry' && (
              <>
              <StudioSizes widgetId="weather" />
              <CapabilityInspector
                values={{ 'tokens.colorRoles': doc.color.accent }}
                onEdit={(capability, value) => {
                  if (capability.id === 'tokens.colorRoles' && typeof value === 'string') {
                    commit({ color: { accent: value } })
                    return true
                  }
                  return false
                }}
              />
              </>
            )}
            {mode === 'compose' && (
              <SceneEditor
                scene={doc.scene}
                lock={lock}
                previewScreen={previewScreen}
                selectedLayer={selectedLayer}
                onPreview={(next) => {
                  setPreviewScreen(next)
                  setMapOpen(false)
                }}
                onSelect={setSelectedLayer}
                onScene={commitScene}
                onLock={commitLock}
                onApplyTemplate={applyReference}
              />
            )}
            {mode === 'look' && (
              <>
                <AstryxAppearance
                  mode={doc.mode}
                  direction={doc.direction ?? 'ltr'}
                  onMode={(value) => commit({ mode: value })}
                  onDirection={(value) => commit({ direction: value })}
                />

                <section className="studio-group">
                  <div className="studio-group-head">
                    <p className="studio-kicker">Presets</p>
                    <span>Preview, then use</span>
                  </div>
                  <div className="studio-looks">
                    {THEME_PRESET_DOCS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`studio-preset ${compare?.id === preset.id ? 'is-on' : ''}`}
                        data-preset={preset.id}
                        aria-label={`Compare ${preset.name} preset, Home and Lock preview`}
                        onClick={() => startCompare(preset)}
                      >
                        <span className="studio-look-visual">
                          <PresetThumb
                            doc={preset.doc}
                            settings={layoutSettingsFor(scope)}
                            apps={apps}
                            now={now}
                            notice={notifications[0]}
                          />
                        </span>
                        <span className="studio-preset-copy">
                          <strong>{preset.name}</strong>
                          <small>{preset.detail}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="studio-group">
                  <div className="studio-group-head">
                    <p className="studio-kicker">Signal</p>
                    <span>One accent, one second voice</span>
                  </div>
                  <div className="studio-swatches" role="group" aria-label="Accent">
                    {ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.name}
                        type="button"
                        className={`accent-swatch ${doc.color.accent.toLowerCase() === swatch.accent.toLowerCase() ? 'is-on' : ''}`}
                        style={{ background: `linear-gradient(135deg, ${swatch.accent}, ${swatch.accent2})` }}
                        aria-label={`Accent ${swatch.name}`}
                        aria-pressed={doc.color.accent.toLowerCase() === swatch.accent.toLowerCase()}
                        onClick={() => commit({ color: { accent: swatch.accent, accentAlt: swatch.accent2 } })}
                      />
                    ))}
                  </div>
                  <ColourField
                    token="color.accent"
                    label="Accent"
                    value={doc.color.accent}
                    onChange={(value) => commit({ color: { accent: value } })}
                  />
                  <ColourField
                    token="color.accentAlt"
                    label="Second accent"
                    value={doc.color.accentAlt}
                    onChange={(value) => commit({ color: { accentAlt: value } })}
                  />
                  <ColourField
                    token="color.surface"
                    label="Surface tint"
                    value={doc.color.surface}
                    onChange={(value) => commit({ color: { surface: value } })}
                    hint="Tints the dock and widget glass in the artboard."
                  />
                  <div className="studio-group-head">
                    <p className="studio-kicker">Canvas and ink</p>
                    <span>Quiet surfaces for minimal layouts</span>
                  </div>
                  <ColourField
                    token="color.bg"
                    label="Canvas"
                    value={doc.color.bg}
                    onChange={(value) => commit({ color: { bg: value } })}
                  />
                  <ColourField
                    token="color.ink"
                    label="Ink"
                    value={doc.color.ink}
                    onChange={(value) => commit({ color: { ink: value } })}
                  />
                  <ColourField
                    token="color.inkMuted"
                    label="Muted ink"
                    value={doc.color.inkMuted}
                    onChange={(value) => commit({ color: { inkMuted: value } })}
                  />
                  <ColourField
                    token="color.line"
                    label="Hairline"
                    value={doc.color.line}
                    onChange={(value) => commit({ color: { line: value } })}
                    hint="Rules and borders; rgba keeps a translucent hairline."
                  />
                  <ColourField
                    token="color.surfaceAlt"
                    label="Nested surface"
                    value={doc.color.surfaceAlt}
                    onChange={(value) => commit({ color: { surfaceAlt: value } })}
                  />
                  <StudioChoice
                    token="principles.contrast"
                    label="Contrast"
                    value={doc.principles.contrast === 'high' ? 'high' : 'standard'}
                    onChange={(value) => commit({ principles: { contrast: value } })}
                    options={CONTRASTS}
                  />
                  <StudioRange
                    token="color.state.hover"
                    label="Hover layer"
                    value={doc.color.state.hover}
                    min={0}
                    max={0.4}
                    step={0.01}
                    onChange={(value) => commit({ color: { state: { hover: value } } })}
                    format={(value) => `${Math.round(value * 100)}%`}
                  />
                  <StudioRange
                    token="color.state.pressed"
                    label="Pressed layer"
                    value={doc.color.state.pressed}
                    min={0}
                    max={0.4}
                    step={0.01}
                    onChange={(value) => commit({ color: { state: { pressed: value } } })}
                    format={(value) => `${Math.round(value * 100)}%`}
                  />
                  <InlineLint warnings={warnings} mode={mode} />
                </section>
              </>
            )}

            {mode === 'type' && (
              <section className="studio-group">
                <div className="studio-group-head">
                  <p className="studio-kicker">Bundled OFL faces</p>
                  <span>Applied to the whole shell</span>
                </div>
                <div className="studio-fonts">
                  {Object.values(SHELF_FONTS).map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      className={`studio-font ${doc.type.families.sans === font.cssFamily ? 'is-on' : ''}`}
                      data-font={font.cssFamily}
                      aria-pressed={doc.type.families.sans === font.cssFamily}
                      onClick={() => commit({ type: { families: { sans: font.cssFamily } } })}
                      style={{ fontFamily: `var(--font-${font.cssFamily})` }}
                    >
                      <span className="studio-font-aa">Aa</span>
                      <strong>{font.name}</strong>
                      <small>{font.weight} · OFL 1.1</small>
                    </button>
                  ))}
                </div>
                <StudioSelect
                  token="type.families.display"
                  label="Display face"
                  value={doc.type.families.display}
                  onChange={(value) => commit({ type: { families: { display: value } } })}
                  options={DISPLAY_FACE_OPTIONS}
                />
                <StudioSelect
                  token="type.families.mono"
                  label="Mono face"
                  value={doc.type.families.mono}
                  onChange={(value) => commit({ type: { families: { mono: value } } })}
                  options={MONO_FACE_OPTIONS}
                />
                <StudioRange
                  token="type.scale"
                  label="Type scale"
                  value={doc.type.scale}
                  min={0.9}
                  max={1.3}
                  step={0.05}
                  onChange={(value) => commit({ type: { scale: value } })}
                  format={(value) => `${Math.round(value * 100)}%`}
                />
                <StudioChoice
                  token="type.displayWeight"
                  label="Display weight"
                  value={doc.type.displayWeight}
                  onChange={(value) => commit({ type: { displayWeight: value } })}
                  options={WEIGHTS}
                  layout="hug"
                />
                {/* P8: the same three arts the cover's Face tab offers, on the theme's document. */}
                <StudioChoice
                  token="type.art"
                  label="Display art"
                  value={doc.type.art ?? 'fill'}
                  onChange={(value) => commit({ type: { art: value } })}
                  options={TEXT_ART_CHOICES}
                  layout="hug"
                />
                <div className="studio-group-head">
                  <p className="studio-kicker">Measured steps</p>
                  <span>Independent of the multiplier</span>
                </div>
                <StudioRange
                  token="type.steps.display"
                  label="Display size"
                  value={doc.type.steps.display}
                  min={8}
                  max={160}
                  onChange={(value) => commit({ type: { steps: { display: value } } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="type.steps.title"
                  label="Title size"
                  value={doc.type.steps.title}
                  min={8}
                  max={160}
                  onChange={(value) => commit({ type: { steps: { title: value } } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="type.steps.body"
                  label="Body size"
                  value={doc.type.steps.body}
                  min={8}
                  max={160}
                  onChange={(value) => commit({ type: { steps: { body: value } } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="type.steps.caption"
                  label="Caption size"
                  value={doc.type.steps.caption}
                  min={8}
                  max={160}
                  onChange={(value) => commit({ type: { steps: { caption: value } } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="type.tracking"
                  label="Tracking"
                  value={doc.type.tracking}
                  min={-0.04}
                  max={0.02}
                  step={0.002}
                  onChange={(value) => commit({ type: { tracking: value } })}
                  format={(value) => `${value.toFixed(3)}em`}
                />
                <StudioRange
                  token="type.lineHeight"
                  label="Line height"
                  value={doc.type.lineHeight}
                  min={1}
                  max={1.6}
                  step={0.05}
                  onChange={(value) => commit({ type: { lineHeight: value } })}
                  format={(value) => value.toFixed(2)}
                />
                <StudioSwitch
                  token="type.uppercaseLabels"
                  label="Uppercase app labels"
                  checked={doc.type.uppercaseLabels}
                  onChange={(checked) => commit({ type: { uppercaseLabels: checked } })}
                />
                <InlineLint warnings={warnings} mode={mode} />
              </section>
            )}

            {mode === 'form' && (
              <section className="studio-group">
                <div className="studio-group-head">
                  <p className="studio-kicker">Shape</p>
                  <span>The artboard responds immediately</span>
                </div>
                <StudioChoice
                  token="geometry.corner"
                  label="Corner"
                  value={doc.geometry.corner === 'custom' ? 'soft' : doc.geometry.corner}
                  onChange={(value) =>
                    commit({
                      geometry: {
                        corner: value,
                        radii: {
                          tile: value === 'round' ? 46 : value === 'square' ? 14 : 30,
                          card: value === 'round' ? 50 : value === 'square' ? 18 : 38,
                          sheet: value === 'round' ? 58 : value === 'square' ? 26 : 46,
                        },
                      },
                    })
                  }
                  options={CORNERS}
                />
                <StudioRange
                  token="geometry.radii.tile"
                  label="Tile radius"
                  value={doc.geometry.radii.tile}
                  min={0}
                  max={64}
                  onChange={(value) => commit({ geometry: { radii: { tile: value } } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="geometry.radii.card"
                  label="Card radius"
                  value={doc.geometry.radii.card}
                  min={0}
                  max={64}
                  onChange={(value) => commit({ geometry: { radii: { card: value } } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="geometry.radii.sheet"
                  label="Sheet radius"
                  value={doc.geometry.radii.sheet}
                  min={0}
                  max={72}
                  onChange={(value) => commit({ geometry: { radii: { sheet: value } } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="geometry.border"
                  label="Border"
                  value={doc.geometry.border}
                  min={0}
                  max={3}
                  onChange={(value) => commit({ geometry: { border: value as 0 | 1 | 2 | 3 } })}
                  format={(value) => `${value}px`}
                />
                <StudioChoice
                  token="icons"
                  label="Icons"
                  value={doc.icons === 'pixel' || doc.icons === 'mono' ? doc.icons : 'soft'}
                  onChange={(value) => commit({ icons: value })}
                  options={ICONS}
                />
                {/* P9: the tap-target floor the shell audits its own controls against, the same row and the
                    same measurement the cover's Face tab carries. */}
                <div className="studio-group-head">
                  <p className="studio-kicker">Density</p>
                  <span>Grid and rhythm</span>
                </div>
                <StudioChoice
                  token="principles.grid.cols"
                  label="Grid columns"
                  value={gridCols}
                  onChange={(value) => commit({ principles: { grid: { cols: value } } })}
                  options={GRID_COLUMNS}
                />
                <StudioChoice
                  token="density"
                  label="Density"
                  value={doc.density === 'compact' ? 'compact' : 'airy'}
                  onChange={(value) => commit({ density: value })}
                  options={DENSITIES}
                />
                <StudioRange
                  token="spacing.unit"
                  label="Base unit"
                  value={doc.spacing.unit}
                  min={2}
                  max={8}
                  onChange={(value) => commit({ spacing: { unit: value } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="spacing.gutter"
                  label="Gutter"
                  value={doc.spacing.gutter}
                  min={0}
                  max={32}
                  onChange={(value) => commit({ spacing: { gutter: value } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="spacing.margin"
                  label="Margin"
                  value={doc.spacing.margin}
                  min={0}
                  max={64}
                  onChange={(value) => commit({ spacing: { margin: value } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="spacing.baseline"
                  label="Baseline step"
                  value={doc.spacing.baseline}
                  min={4}
                  max={20}
                  onChange={(value) => commit({ spacing: { baseline: value } })}
                  format={(value) => `${value}px`}
                />
                <StudioRange
                  token="geometry.ruleOpacity"
                  label="Hairline rules"
                  value={doc.geometry.ruleOpacity}
                  min={0}
                  max={0.4}
                  step={0.01}
                  onChange={(value) => commit({ geometry: { ruleOpacity: value } })}
                  format={(value) => `${Math.round(value * 100)}%`}
                />
                <div className="studio-group-head">
                  <p className="studio-kicker">Home layout</p>
                  <span>These values ship to this screen</span>
                </div>
                <StudioChoice
                  token="layout.iconSize"
                  label="Icon size"
                  value={layout.iconSize}
                  onChange={(value) => commitLayout({ iconSize: value })}
                  options={ICON_SIZES}
                />
                <StudioChoice
                  token="layout.iconShape"
                  label="Icon shape"
                  value={layout.iconShape}
                  onChange={(value) => commitLayout({ iconShape: value })}
                  options={ICON_SHAPES}
                />
                <StudioRange
                  token="layout.appLabelScale"
                  label="App label size"
                  value={layout.appLabelScale}
                  min={1}
                  max={1.8}
                  step={0.1}
                  onChange={(value) => commitLayout({ appLabelScale: value })}
                  format={(value) => `${Math.round(value * 100)}%`}
                  hint="1.0×–1.8× on this screen; the cover also uses it to reserve rows."
                />
                <StudioSwitch
                  token="layout.appLabels"
                  label="Show app labels"
                  checked={layout.appLabels}
                  onChange={(checked) => commitLayout({ appLabels: checked })}
                />
                {/* P9: the two numbers this screen holds itself to. Neither is shape or spacing, so they read
                    together at the end rather than interrupting the groups they are not part of. */}
                <div className="studio-group-head">
                  <p className="studio-kicker">Limits</p>
                  <span>Measured, not declared</span>
                </div>
                {BOUND_LIMITS.map(boundLimit)}
                <InlineLint warnings={warnings} mode={mode} />
              </section>
            )}

            {mode === 'motion' && (
              <section className="studio-group">
                <div className="studio-group-head">
                  <p className="studio-kicker">Live timing</p>
                  <span>Durations are real shell tokens</span>
                </div>
                <div
                  className="studio-motion-loop"
                  aria-hidden
                  style={{ '--studio-loop-duration': `${Math.max(80, 740 / Math.max(0.05, doc.motion.speed))}ms` } as CSSProperties}
                >
                  <span />
                  <i />
                </div>
                <StudioRange
                  token="motion.speed"
                  label="Speed"
                  value={doc.motion.speed}
                  min={0}
                  max={2}
                  step={0.1}
                  onChange={(value) => commit({ motion: { speed: value } })}
                  format={(value) => `${value.toFixed(1)}×`}
                />
                <StudioSwitch
                  token="motion.reduced"
                  label="Reduce motion"
                  checked={doc.motion.reduced}
                  onChange={(checked) => commit({ motion: { reduced: checked } })}
                  hint="Reduced motion collapses the shell's transition durations to 1 ms."
                />
                <StudioChoice
                  token="motion.spring"
                  label="Spring"
                  value={doc.motion.spring}
                  onChange={(value) => commit({ motion: { spring: value } })}
                  options={SPRINGS}
                />
                <InlineLint warnings={warnings} mode={mode} />
              </section>
            )}

            {mode === 'assets' && (
              <section className="studio-group">
                <div className="studio-group-head">
                  <p className="studio-kicker">Committed shelf</p>
                  <span>Offline · bundled</span>
                </div>
                <div className="studio-shelf-grid">
                  {SHELF_WALLPAPER_LIST.map((wall) => (
                    <button
                      key={wall.id}
                      type="button"
                      className={`studio-shelf-wall ${doc.wallpaper.id === wall.id ? 'is-on' : ''}`}
                      data-shelf-wallpaper={wall.id}
                      aria-pressed={doc.wallpaper.id === wall.id}
                      onClick={() => commit({ wallpaper: { id: wall.id } })}
                    >
                      <span className="studio-shelf-visual">
                        <img src={wall.thumb} alt="" draggable={false} loading="lazy" />
                      </span>
                      <span>{wall.name}</span>
                    </button>
                  ))}
                </div>
                <div className="studio-asset-heading">
                  <p className="studio-kicker">All wallpapers</p>
                  <span>Procedural, photos and shelf</span>
                </div>
                <WallpaperPicker
                  value={{ id: doc.wallpaper.id, custom: doc.wallpaper.custom }}
                  onChange={(patch) => commit({ wallpaper: patch })}
                  photos={photos}
                  label="Studio wallpaper"
                  className="studio-wallpaper-picker"
                />
                <div className="studio-asset-heading">
                  <p className="studio-kicker">Patterns</p>
                  <span>Generated · CC0</span>
                </div>
                <div className="studio-pattern-grid">
                  {Object.values(SHELF_PATTERNS).map((pattern) => (
                    <button
                      key={pattern.id}
                      type="button"
                      className={`studio-pattern ${doc.wallpaper.id === pattern.id ? 'is-on' : ''}`}
                      data-pattern={pattern.id}
                      aria-pressed={doc.wallpaper.id === pattern.id}
                      onClick={() => commit({ wallpaper: { id: pattern.id } })}
                    >
                      <span className="studio-pattern-visual">
                        <img src={pattern.src} alt="" draggable={false} />
                      </span>
                      <span>{pattern.name}</span>
                    </button>
                  ))}
                </div>
                <StudioRange
                  token="wallpaper.dim"
                  label="Wallpaper dim"
                  value={doc.wallpaper.dim}
                  min={0}
                  max={100}
                  onChange={(value) => commit({ wallpaper: { dim: value } })}
                  format={(value) => `${value}%`}
                />
                <StudioRange
                  token="wallpaper.grain"
                  label="Grain"
                  value={doc.wallpaper.grain ?? 0}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={(value) => commit({ wallpaper: { grain: value } })}
                  format={(value) => `${Math.round(value * 100)}%`}
                />
              </section>
            )}

            {mode === 'share' && (
              <section className="studio-group">
                <div className="studio-group-head">
                  <p className="studio-kicker">Theme pack</p>
                  <span>Carries this screen&apos;s complete document</span>
                </div>
                <div className="studio-pack">
                  <button type="button" data-studio-export onClick={downloadPack}>
                    <Download size={15} /> Export pack
                  </button>
                  <label className="studio-pack-import">
                    <Upload size={15} /> Import pack
                    <input
                      type="file"
                      accept="application/json,.json"
                      data-studio-import
                      onChange={(event) => {
                        void importPack(event.target.files?.[0])
                        event.target.value = ''
                      }}
                    />
                  </label>
                </div>
                <p className="studio-hint" role="status" data-studio-import-error={packError ? 'true' : 'false'}>
                  {packError || 'Import validates the complete document before writing. Nothing is written from an invalid pack.'}
                </p>
                <div className="studio-share-summary">
                  <p><span>Applies to</span><strong>{SCOPE_LABEL[scope]}</strong></p>
                  <p><span>Accent</span><strong>{doc.color.accent}</strong></p>
                  <p><span>Surface</span><strong>{doc.color.surface}</strong></p>
                  <p><span>Type</span><strong>{doc.type.families.sans}</strong></p>
                  <p><span>Wallpaper</span><strong>{doc.wallpaper.id}</strong></p>
                  <p><span>Checks</span><strong>{warnings.length} warnings</strong></p>
                </div>
                <p className="studio-hint">
                  Reset restores the base look. Undo steps back through every write in this session; compare never writes.
                </p>
              </section>
            )}
          </div>
        </aside>
      </div>


      <span className="studio-sr-only" aria-live="polite">
        {mode} controls. {warnings.length} check warnings.
      </span>
    </div>
  )
}
