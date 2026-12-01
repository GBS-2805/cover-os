/**
 * Consumer customization above the scaled phone.
 *
 * These surfaces live at viewport CSS size, not inside the 948 px design
 * canvas, so their copy is real 16 px body text and their controls are real
 * 44 px targets at 411 CSS px. The same ThemeDoc and Settings stores drive the
 * live Home screen behind them.
 */
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Image as ImageIcon,
  LayoutGrid,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Type,
  Undo2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

import type { ThemeDoc } from '../contracts/documents'
import { SHELF_WALLPAPER_LIST } from '../assets/registry'
import { chartCssVars } from '../lib/charts'
import { motionCssVars } from '../lib/motion'
import { OSViewProvider, useOS, type OSValue } from '../store'
import { HomeScreen } from '../screens/HomeScreen'
import { themeAttributes, themeVariables } from '../theme/apply'
import { THEME_PRESET_DOCS } from '../theme/presets'
import { THEME_LIMITS, themeDefaults } from '../schema/theme'
import { contrastRatio, luminance, shiftTone, TEXT_CONTRAST_FLOOR } from './colors'
import { effectiveSettings } from '../theme/store'
import type { Surface } from '../types'
import { Wallpaper } from '../components/Wallpaper'
import { WallThumb } from '../components/Wallpaper'
import './consumer.css'

const LOOKS = THEME_PRESET_DOCS.slice(0, 8)

/** Accents already used by the gallery, deduplicated and lowercased for matching. */
const ACCENTS = [...new Set(LOOKS.map((look) => look.doc.color.accent.toLowerCase()))].slice(0, 8)

/** The three family aliases `src/styles.css` defines as `--font-*`. */
const FAMILIES = [
  { id: 'sans', label: 'Grotesk' },
  { id: 'display', label: 'Display' },
  { id: 'mono', label: 'Mono' },
] as const

/** One tone step: far enough to see, close enough to keep text legible. */
const TONE_STEP = 0.06

export function CustomizeHub({
  onClose,
  onAdvanced,
}: {
  onClose: () => void
  onAdvanced: () => void
}) {
  const { s, theme, surface, setTheme, openOverlay } = useOS()
  const currentWallpaper =
    SHELF_WALLPAPER_LIST.find((wall) => wall.id === theme.wallpaper.id)?.name ??
    theme.wallpaper.id.replaceAll('-', ' ')
  const textScale = Math.round(theme.type.scale * 100)

  const chooseWallpaper = (id: string) => {
    setTheme({ wallpaper: { id, dim: theme.wallpaper.dim } }, surface)
  }

  const chooseLayout = (gridCols: 2 | 3 | 4) => {
    // The write mirrors the document into Settings for every legacy consumer.
    setTheme({ principles: { grid: { cols: gridCols } } }, surface)
  }

  const setTextScale = (scale: number) => {
    /* Clamped to the document's own limits: a write outside them is rejected
       by the validator and the control would silently snap back. */
    const next = Math.max(THEME_LIMITS.scale.min, Math.min(THEME_LIMITS.scale.max, Math.round(scale * 20) / 20))
    setTheme({ type: { scale: next } }, surface)
  }

  const defaults = themeDefaults(theme.mode)

  /* Accent edits carry a harmonised second accent so every gradient and focus
     ring stays coherent with the new signal instead of keeping the old warm. */
  const chooseAccent = (hex: string) => {
    const accentAlt = shiftTone(hex, luminance(hex) > 0.45 ? -0.22 : 0.22)
    setTheme({ color: { accent: hex, accentAlt } }, surface)
  }

  /* Tone steps move bg, surface and surface-alt together, so the whole shell
     shifts rather than one panel detaching from the rest. A step is refused
     when it would push body text under the 4.5:1 floor. */
  const toneAllowed = (delta: number) =>
    [theme.color.bg, theme.color.surface, theme.color.surfaceAlt].every(
      (ground) => contrastRatio(theme.color.ink, shiftTone(ground, delta)) >= TEXT_CONTRAST_FLOOR,
    )

  const shiftTones = (delta: number) => {
    if (!toneAllowed(delta)) return
    setTheme(
      {
        color: {
          bg: shiftTone(theme.color.bg, delta),
          surface: shiftTone(theme.color.surface, delta),
          surfaceAlt: shiftTone(theme.color.surfaceAlt, delta),
        },
      },
      surface,
    )
  }

  const resetColors = () => setTheme({ color: defaults.color }, surface)

  const chooseFamily = (id: (typeof FAMILIES)[number]['id']) => {
    setTheme({ type: { families: { ...theme.type.families, sans: id, display: id } } }, surface)
  }

  const resetType = () => setTheme({ type: defaults.type }, surface)

  return (
    <div className="consumer-surface customize-hub" data-customize-hub role="dialog" aria-modal="true" aria-labelledby="customize-title">
      <header className="consumer-header">
        <button type="button" className="consumer-icon-button" onClick={onClose} aria-label="Back to Home">
          <ArrowLeft size={20} />
        </button>
        <div>
          <p className="consumer-kicker">Home</p>
          <h1 id="customize-title">Customize</h1>
        </div>
        <button type="button" className="consumer-done" onClick={onClose}>
          Done
        </button>
      </header>

      <main className="consumer-scroll">
        <p className="consumer-intro">Colour, type, wallpaper and layout. Changes save as you go, per screen.</p>

        <section className="consumer-section" data-customize-section="look" aria-labelledby="customize-look">
          <div className="consumer-section-copy">
            <span className="consumer-section-icon"><Palette size={20} /></span>
            <div>
              <h2 id="customize-look">Look</h2>
              <p>{LOOKS.length} complete home screens, not just a colour swap.</p>
            </div>
          </div>
          <div className="consumer-preview-row" aria-hidden>
            {LOOKS.slice(0, 3).map((look) => (
              <span
                key={look.id}
                className="consumer-look-dot"
                style={{ background: look.doc.color.accent }}
              />
            ))}
            <span className="consumer-look-count">{LOOKS.length} looks</span>
          </div>
          <button
            type="button"
            className="consumer-primary"
            data-open-looks
            onClick={() => openOverlay('looks')}
          >
            Browse looks
            <ChevronRight size={18} />
          </button>
        </section>

        <section className="consumer-section" data-customize-section="wallpaper" aria-labelledby="customize-wallpaper">
          <div className="consumer-section-copy">
            <span className="consumer-section-icon"><ImageIcon size={20} /></span>
            <div>
              <h2 id="customize-wallpaper">Wallpaper</h2>
              <p>Currently {currentWallpaper}.</p>
            </div>
          </div>
          <div className="consumer-wallpaper-grid" role="group" aria-label="Wallpaper">
            {SHELF_WALLPAPER_LIST.slice(0, 6).map((wall) => {
              const selected = theme.wallpaper.id === wall.id
              return (
                <button
                  key={wall.id}
                  type="button"
                  className={`consumer-wallpaper ${selected ? 'is-on' : ''}`}
                  data-customize-wallpaper={wall.id}
                  aria-pressed={selected}
                  aria-label={`Use ${wall.name} wallpaper`}
                  onClick={() => chooseWallpaper(wall.id)}
                >
                  <WallThumb id={wall.id} />
                  <span>{wall.name}</span>
                  {selected && <Check className="consumer-check" size={16} />}
                </button>
              )
            })}
          </div>
        </section>

        <section className="consumer-section" data-customize-section="layout" aria-labelledby="customize-layout">
          <div className="consumer-section-copy">
            <span className="consumer-section-icon"><LayoutGrid size={20} /></span>
            <div>
              <h2 id="customize-layout">Layout</h2>
              <p>Choose how many apps sit across Home.</p>
            </div>
          </div>
          <div className="consumer-choice-row" role="group" aria-label="App columns">
            {([2, 3, 4] as const).map((cols) => (
              <button
                key={cols}
                type="button"
                className={`consumer-choice ${s.gridCols === cols ? 'is-on' : ''}`}
                data-customize-columns={cols}
                aria-pressed={s.gridCols === cols}
                onClick={() => chooseLayout(cols)}
              >
                {cols} across
              </button>
            ))}
          </div>
        </section>

        <section className="consumer-section" data-customize-section="colour" aria-labelledby="customize-colour">
          <div className="consumer-section-copy">
            <span className="consumer-section-icon"><Palette size={20} /></span>
            <div>
              <h2 id="customize-colour">Colour</h2>
              <p>Accent and surface tones for this screen.</p>
            </div>
          </div>
          <div className="consumer-swatch-row" role="group" aria-label="Accent colour">
            {ACCENTS.map((hex) => {
              const selected = theme.color.accent.toLowerCase() === hex
              return (
                <button
                  key={hex}
                  type="button"
                  className={`consumer-swatch ${selected ? 'is-on' : ''}`}
                  style={{ background: hex }}
                  data-customize-accent={hex}
                  aria-pressed={selected}
                  aria-label={`Accent ${hex}`}
                  onClick={() => chooseAccent(hex)}
                />
              )
            })}
            <label className="consumer-swatch-custom" title="Custom accent colour">
              <input
                type="color"
                value={theme.color.accent}
                data-customize-accent-custom
                aria-label="Custom accent colour"
                onChange={(event) => chooseAccent(event.target.value)}
              />
              <span aria-hidden>+</span>
            </label>
          </div>
          <div className="consumer-choice-row" role="group" aria-label="Surface tone">
            <button
              type="button"
              className="consumer-choice"
              data-customize-tone="lighter"
              disabled={!toneAllowed(TONE_STEP)}
              onClick={() => shiftTones(TONE_STEP)}
            >
              Lighter
            </button>
            <button
              type="button"
              className="consumer-choice"
              data-customize-tone="deeper"
              disabled={!toneAllowed(-TONE_STEP)}
              onClick={() => shiftTones(-TONE_STEP)}
            >
              Deeper
            </button>
            <button type="button" className="consumer-choice" data-customize-colors-reset onClick={resetColors}>
              Reset
            </button>
          </div>
          <p className="consumer-section-note">Tone steps stop before text drops below 4.5:1.</p>
        </section>

        <section className="consumer-section" data-customize-section="typography" aria-labelledby="customize-type">
          <div className="consumer-section-copy">
            <span className="consumer-section-icon"><Type size={20} /></span>
            <div>
              <h2 id="customize-type">Typography</h2>
              <p>Family and spacing across the launcher.</p>
            </div>
          </div>
          <div className="consumer-choice-row" role="group" aria-label="Font family">
            {FAMILIES.map((family) => {
              const selected = theme.type.families.sans === family.id
              return (
                <button
                  key={family.id}
                  type="button"
                  className={`consumer-choice ${selected ? 'is-on' : ''}`}
                  data-customize-family={family.id}
                  aria-pressed={selected}
                  onClick={() => chooseFamily(family.id)}
                >
                  {family.label}
                </button>
              )
            })}
          </div>
          <div className="consumer-slider-row">
            <span>Size</span>
            <input
              type="range"
              min={THEME_LIMITS.scale.min}
              max={THEME_LIMITS.scale.max}
              step={0.05}
              value={theme.type.scale}
              data-customize-scale
              aria-label="Text size"
              onChange={(event) => setTextScale(Number(event.target.value))}
            />
            <output>{textScale}%</output>
          </div>

          <button type="button" className="consumer-choice" data-customize-type-reset onClick={resetType}>
            Reset type
          </button>
        </section>

        <button type="button" className="consumer-advanced" data-open-advanced onClick={onAdvanced}>
          <span>
            <strong>Advanced</strong>
            <small>Tokens, motion, app icons, packs and the full editor</small>
          </span>
          <SlidersHorizontal size={20} />
        </button>

        <p className="consumer-save-note"><Sparkles size={15} /> Saved automatically on this phone.</p>
      </main>
    </div>
  )
}

export function LooksGallery({
  onClose,
  onApplied,
}: {
  onClose: () => void
  onApplied: (label: string, undo: () => void) => void
}) {
  const { theme, surface, setTheme, resetTheme, themeOverrideScopes } = useOS()
  const [index, setIndex] = useState(0)
  const scroll = useRef<HTMLDivElement>(null)

  const apply = (presetId: string) => {
    const preset = LOOKS.find((entry) => entry.id === presetId)
    if (!preset) return
    const previous = theme
    const hadOverride = themeOverrideScopes.includes(surface)
    setTheme(preset.doc, surface)
    onApplied(`Saved ${preset.name}`, () => {
      if (hadOverride) setTheme(previous, surface)
      else resetTheme(surface)
    })
  }

  const onScroll = () => {
    const element = scroll.current
    if (!element) return
    // Each entry is a full viewport tall, while the scroller starts below the
    // header. Measure the entry nearest the scroller's top edge instead of
    // dividing by the shorter scroller height, which skips a look near the end.
    const top = element.getBoundingClientRect().top
    let next = 0
    let nearest = Number.POSITIVE_INFINITY
    Array.from(element.children).forEach((child, position) => {
      const distance = Math.abs(child.getBoundingClientRect().top - top)
      if (distance < nearest) {
        nearest = distance
        next = position
      }
    })
    setIndex(Math.max(0, Math.min(LOOKS.length - 1, next)))
  }

  return (
    <div className="consumer-surface looks-gallery" data-looks-gallery role="dialog" aria-modal="true" aria-labelledby="looks-title">
      <header className="looks-header">
        <button type="button" className="consumer-icon-button" onClick={onClose} aria-label="Back to Customize">
          <ArrowLeft size={20} />
        </button>
        <div>
          <p className="consumer-kicker">Complete home screens</p>
          <h1 id="looks-title">Looks</h1>
        </div>
        <span className="looks-count">{String(index + 1).padStart(2, '0')} / {String(LOOKS.length).padStart(2, '0')}</span>
      </header>

      <div className="looks-scroll" ref={scroll} onScroll={onScroll}>
        {LOOKS.map((preset, position) => (
          <article
            className="look-entry"
            data-look-entry={preset.id}
            key={preset.id}
            aria-label={`${preset.name}: ${preset.detail}`}
          >
            <FullHomePreview doc={preset.doc} surface={surface} />
            <div className="look-caption">
              <div className="look-caption-copy">
                <span className="consumer-kicker">{String(position + 1).padStart(2, '0')} / {String(LOOKS.length).padStart(2, '0')}</span>
                <h2>{preset.name}</h2>
                <p>{preset.detail}</p>
              </div>
              <button
                type="button"
                className="consumer-primary look-apply"
                data-look-apply={preset.id}
                onClick={() => apply(preset.id)}
              >
                Use this look
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

export function SavedBar({
  label,
  onUndo,
  onDismiss,
}: {
  label: string
  onUndo: () => void
  onDismiss: () => void
}) {
  return (
    <div className="saved-bar" role="status" aria-live="polite">
      <span><Check size={18} /> {label}</span>
      <button type="button" className="saved-undo" onClick={onUndo}>
        <Undo2 size={16} /> Undo
      </button>
      <button type="button" className="saved-dismiss" onClick={onDismiss} aria-label="Dismiss saved message">×</button>
    </div>
  )
}

/**
 * A full, scaled Home screen for one look. It is read-only and uses the same
 * HomeScreen and wallpaper components as the launcher, so the gallery cannot
 * drift into a separate mock.
 */
function FullHomePreview({ doc, surface }: { doc: ThemeDoc; surface: Surface }) {
  const base = useOS()
  const host = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.4)
  const designHeight = surface === 'main' ? 2106 : 1048

  useEffect(() => {
    const element = host.current
    if (!element) return
    const measure = () => {
      const width = element.clientWidth
      const height = element.clientHeight
      if (width <= 0 || height <= 0) return
      setScale(Math.min(width / 948, height / designHeight))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [designHeight])

  const settings = useMemo(() => effectiveSettings(base.s, doc), [base.s, doc])

  const overrides = useMemo<Partial<OSValue>>(
    () => ({
      s: settings,
      theme: doc,
      surface,
      focusReturn: null,
      clearFocusReturn: () => undefined,
    }),
    [doc, settings, surface],
  )
  const attrs = themeAttributes(doc)
  const style = {
    ...motionCssVars(doc.motion.speed, doc.motion.reduced),
    ...themeVariables(doc),
    ...chartCssVars(doc.mode),
    '--app-label-scale': String(settings.appLabelScale ?? 1.4),
    '--focus-ring': doc.color.accent,
    width: 948,
    height: designHeight,
  } as CSSProperties

  return (
    <div className="look-preview" ref={host} data-look-preview aria-hidden="true">
      <div
        className="look-preview-scale"
        style={{ width: 948 * scale, height: designHeight * scale }}
      >
        <OSViewProvider overrides={overrides}>
          <div
            className="os look-preview-os"
            data-surface={surface}
            data-theme={attrs['data-theme']}
            data-corner={attrs['data-corner']}
            data-font={attrs['data-font']}
            data-contrast={attrs['data-contrast']}
            data-type-art={attrs['data-type-art']}
            data-density={attrs['data-density']}
            data-icon-style={doc.icons === 'pixel' ? 'pixel' : 'soft'}
            data-icon-size={settings.iconSize}
            data-icon-shape={settings.iconShape}
            data-theme-preset="look-preview"
            data-motion={doc.motion.reduced || doc.motion.speed === 0 ? 'off' : 'on'}
            style={{ ...style, transform: `scale(${scale})`, transformOrigin: 'top left' }}
            dir={attrs.dir}
            aria-hidden="true"
            inert
          >
            <Wallpaper
              id={doc.wallpaper.id}
              dim={doc.wallpaper.dim}
              custom={doc.wallpaper.custom}
              variant={surface === 'main' ? 'inner' : 'cover'}
            />
            <HomeScreen />
          </div>
        </OSViewProvider>
      </div>
    </div>
  )
}
