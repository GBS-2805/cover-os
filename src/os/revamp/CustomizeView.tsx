import { ArrowLeft } from 'lucide-react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'

import { contrastRatio, shiftTone, TEXT_CONTRAST_FLOOR } from '../customize/colors'
import '../customize/consumer.css'
import { REVAMP_EDITIONS, type EditionFont, type EditionPalette, type EditionSans, type RevampEdition } from './editions'
import { BINDINGS } from '../bindings'
import { SurfaceSwitch } from '../components/SurfaceSwitch'
import type { EditableSurface } from '../surfaceSwitch'
import type { BackgroundDoc } from '../contracts/documents'
import { BACKGROUND_MODE_NAMES, BACKGROUND_MODES } from '../schema/background'
import { editionLook, type SurfaceLook } from './look'

const TONE_STEP = 0.05
const SCALE_MIN = 0.9
const SCALE_MAX = 1.3
const SCALE_STEP = 0.05

const FAMILIES: { id: string; label: string; sans: EditionSans; display: EditionFont }[] = [
  { id: 'editorial', label: 'Editorial', sans: 'space-grotesk', display: 'fraunces' },
  { id: 'grotesk', label: 'Grotesk', sans: 'space-grotesk', display: 'space-grotesk' },
  { id: 'serif', label: 'Serif', sans: 'space-grotesk', display: 'instrument-serif' },
  { id: 'mono', label: 'Mono', sans: 'ibm-plex-mono', display: 'space-grotesk' },
]

const ACCENTS = [...new Set(REVAMP_EDITIONS.map((item) => item.palette.accent.toLowerCase()))].slice(0, 8)

export function CustomizeView({
  edition,
  look,
  background,
  onBackground,
  onChange,
  onClose,
  onSurface,
}: {
  edition: RevampEdition
  look: SurfaceLook | null
  background: BackgroundDoc
  onBackground: (next: BackgroundDoc) => void
  onChange: (next: SurfaceLook | null) => void
  onClose: () => void
  /** The Cover side of the shared switch. Absent leaves it inert rather than pretending to go somewhere. */
  onSurface?: (next: EditableSurface) => void
}) {
  const resolved = look ?? editionLook(edition)
  const palette = resolved.palette
  const styles = {
    '--consumer-paper': palette.bg,
    '--consumer-ink': palette.ink,
  } as CSSProperties

  const patch = (next: Partial<SurfaceLook>) => onChange({ ...resolved, ...next })
  const setPalette = (next: Partial<EditionPalette>) => patch({ palette: { ...palette, ...next } })

  /* A tone step moves the grounds together and is refused when it would push
     the edition's own ink under the readable floor. */
  const toneAllowed = (delta: number) =>
    [palette.bg, palette.surface].every(
      (ground) => contrastRatio(palette.ink, shiftTone(ground, delta)) >= TEXT_CONTRAST_FLOOR,
    )

  const shiftTones = (delta: number) => {
    if (!toneAllowed(delta)) return
    setPalette({ bg: shiftTone(palette.bg, delta), surface: shiftTone(palette.surface, delta) })
  }

  const chooseAccent = (hex: string) =>
    setPalette({ accent: hex, accentAlt: shiftTone(hex, 0.22) })

  const chooseFamily = (family: (typeof FAMILIES)[number]) =>
    patch({ families: { sans: family.sans, display: family.display } })

  const setScale = (scale: number) =>
    patch({ scale: Math.max(SCALE_MIN, Math.min(SCALE_MAX, Math.round(scale * 20) / 20)) })

  /* P1: the app field's columns go through the capability binding, so the row in
     bindings.ts is the only place this capability is written down. */
  const setColumns = (columns: number) => onChange(BINDINGS['grid.columns'].write(resolved, columns))

  const scalePercent = Math.round(resolved.scale * 100)

  /* Portalled to the body: the shell frame is a scaled device, and a fixed
     overlay inside it would inherit that scale and be trapped to the device's
     box instead of covering the viewport. */
  return createPortal(
    <div
      className="consumer-surface customize-hub revamp-customize"
      data-customize-hub
      data-look-edition={edition.id}
      data-look-custom={look ? 'true' : 'false'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="look-title"
      style={styles}
    >
      <header className="consumer-header">
        <button type="button" className="consumer-icon-button" onClick={onClose} aria-label="Back to Home">
          <ArrowLeft size={20} />
        </button>
        <div>
          <p className="consumer-kicker">{edition.name}</p>
          <h1 id="look-title">Customize</h1>
        </div>
        <button type="button" className="consumer-done" onClick={onClose}>
          Done
        </button>
      </header>

      <main className="consumer-scroll">
        {/* The same switch the cover Studio carries: this screen's editor is one side of it, not a copy. */}
        <div style={{ display: 'flex', padding: '0 0 4px' }}>
          <SurfaceSwitch
            surface="main"
            onSwitch={onSurface}
            skin={{
              box: { display: 'flex', gap: 8 },
              buttonClassName: 'consumer-choice',
              onClassName: 'is-on',
              on: {},
              offLive: {},
              off: { opacity: 0.5 },
            }}
          />
        </div>
        <section className="consumer-section" aria-labelledby="look-colour">
          <div className="consumer-section-copy">
            <div>
              <h2 id="look-colour">Colour</h2>
              <p>Accent and paper tones for this screen.</p>
            </div>
          </div>
          <div className="consumer-swatch-row" role="group" aria-label="Accent colour">
            {ACCENTS.map((hex) => {
              const selected = palette.accent.toLowerCase() === hex
              return (
                <button
                  key={hex}
                  type="button"
                  className={`consumer-swatch ${selected ? 'is-on' : ''}`}
                  style={{ background: hex }}
                  data-look-accent={hex}
                  aria-pressed={selected}
                  aria-label={`Accent ${hex}`}
                  onClick={() => chooseAccent(hex)}
                />
              )
            })}
            <label className="consumer-swatch-custom" title="Custom accent colour">
              <input
                type="color"
                value={palette.accent}
                data-look-accent-custom
                aria-label="Custom accent colour"
                onChange={(event) => chooseAccent(event.target.value)}
              />
              <span aria-hidden>+</span>
            </label>
          </div>
          <div className="consumer-choice-row" role="group" aria-label="Paper tone">
            <button
              type="button"
              className="consumer-choice"
              data-look-tone="lighter"
              disabled={!toneAllowed(TONE_STEP)}
              onClick={() => shiftTones(TONE_STEP)}
            >
              Lighter
            </button>
            <button
              type="button"
              className="consumer-choice"
              data-look-tone="deeper"
              disabled={!toneAllowed(-TONE_STEP)}
              onClick={() => shiftTones(-TONE_STEP)}
            >
              Deeper
            </button>
          </div>
          <p className="consumer-section-note">Tone steps stop before text drops below 4.5:1.</p>
        </section>

        <section className="consumer-section" aria-labelledby="look-type">
          <div className="consumer-section-copy">
            <div>
              <h2 id="look-type">Typography</h2>
              <p>Family and text size across the shell.</p>
            </div>
          </div>
          <div className="consumer-choice-row" role="group" aria-label="Font family">
            {FAMILIES.map((family) => {
              const selected =
                resolved.families.sans === family.sans && resolved.families.display === family.display
              return (
                <button
                  key={family.id}
                  type="button"
                  className={`consumer-choice ${selected ? 'is-on' : ''}`}
                  data-look-family={family.id}
                  aria-pressed={selected}
                  onClick={() => chooseFamily(family)}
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
              min={SCALE_MIN}
              max={SCALE_MAX}
              step={SCALE_STEP}
              value={resolved.scale}
              data-look-scale
              aria-label="Text size"
              onChange={(event) => setScale(Number(event.target.value))}
            />
            <output>{scalePercent}%</output>
          </div>
          <div className="consumer-slider-row">
            <span>Apps</span>
            <input
              type="range"
              min={2}
              max={5}
              step={1}
              value={resolved.grid.columns}
              data-look-columns
              aria-label="Apps per row"
              onChange={(event) => setColumns(Number(event.target.value))}
            />
            <output>{resolved.grid.columns} up</output>
          </div>
        </section>

        <section className="consumer-section" aria-labelledby="look-background">
          <div className="consumer-section-copy">
            <div>
              <h2 id="look-background">Background</h2>
              <p>An ambient field behind this screen. Reduced-motion settings stop it.</p>
            </div>
          </div>
          <div className="consumer-choice-row" role="group" aria-label="Background motion">
            {BACKGROUND_MODES.map((mode) => {
              const selected = background.mode === mode
              return (
                <button
                  key={mode}
                  type="button"
                  className={`consumer-choice ${selected ? 'is-on' : ''}`}
                  data-background-mode={mode}
                  aria-pressed={selected}
                  onClick={() => onBackground(BINDINGS['effects.backgroundMode'].write(background, mode))}
                >
                  {BACKGROUND_MODE_NAMES[mode]}
                </button>
              )
            })}
          </div>
          <div className="consumer-slider-row">
            <span>Speed</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={background.speed}
              data-background-speed
              aria-label="Background speed"
              onChange={(event) =>
                onBackground(BINDINGS['effects.backgroundSpeed'].write(background, Number(event.target.value)))
              }
            />
            <output>{background.speed}</output>
          </div>
          <div className="consumer-slider-row">
            <span>Grain</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={background.grain}
              data-background-grain
              aria-label="Background grain"
              onChange={(event) =>
                onBackground(BINDINGS['effects.backgroundGrain'].write(background, Number(event.target.value)))
              }
            />
            <output>{background.grain}</output>
          </div>
        </section>

        <button
          type="button"
          className="consumer-choice"
          data-look-reset
          disabled={!look}
          onClick={() => onChange(null)}
        >
          Back to {edition.name}
        </button>
      </main>
    </div>,
    document.body,
  )
}
