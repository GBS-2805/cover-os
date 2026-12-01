/**
 * Lumen Editions — the default launcher surface.
 *
 * The editorial Folio surface is the product default. `?legacy=1` keeps the
 * pre-Editions launcher available as an explicit fallback. Edition state is
 * local to this surface and never writes the legacy theme store.
 */
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, RotateCcw, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import greatWaveCover from '../../assets/library/walls/great-wave-cover.webp'
import greatWaveInner from '../../assets/library/walls/great-wave-inner.webp'
import { PanelLayer } from '../components/PanelLayer'
import { PinGate } from '../components/PinGate'
import { PopupWindow } from '../components/PopupWindow'
import { Toasts } from '../components/chrome'
import { AppScreen } from '../screens/AppScreen'
import { DrawerScreen } from '../screens/DrawerScreen'
import { useOS } from '../store'
import type { Surface } from '../types'
import { usePersistent } from '../lib/hooks'
import type { BackgroundDoc } from '../contracts/documents'
import { browserDriver, readDocument, writeDocument } from '../persist/documentStore'
import { defaultBackground, validateBackground } from '../schema/background'
import { surfaceUrl } from '../surfaceSwitch'
import { CustomizeView } from './CustomizeView'
import { EditorialHome, EditorialLock } from './editorial'
import { readLook, SURFACE_LOOKS_KEY, type SurfaceLook, type SurfaceLooks } from './look'
import {
  REVAMP_EDITIONS,
  VISIBLE_GUEST,
  cloneEdition,
  editionById,
  editionStyle,
  type GuestArtwork,
  type RevampEdition,
} from './editions'
import { PATTERN_SPECS, PatternArt, patternName, type PatternId } from './patterns'
import './revamp.css'
import './editorial.css'

type Page = 'home' | 'looks' | 'studio' | 'guest' | 'credits' | 'customize'

const EDITION_KEY = 'lumen.editorial.edition.v1'
const WALLPAPER_KEY = 'lumen.editorial.wallpaper.v1'
const DEFAULT_EDITION = editionById('folio') ?? REVAMP_EDITIONS[0]
const DISPLAY_FONTS: { id: RevampEdition['display']; label: string; sample: string }[] = [
  { id: 'instrument-serif', label: 'Instrument Serif', sample: 'Aa' },
  { id: 'fraunces', label: 'Fraunces', sample: 'Aa' },
  { id: 'space-grotesk', label: 'Space Grotesk', sample: 'Aa' },
]
const ICON_STYLES: { id: RevampEdition['icons']; label: string }[] = [
  { id: 'line', label: 'Line' },
  { id: 'mono', label: 'Mono' },
  { id: 'pixel', label: 'Pixel' },
]
const ACCENTS: { label: string; accent: string; accentAlt: string }[] = [
  { label: 'Brass', accent: '#c9a86a', accentAlt: '#8d7350' },
  { label: 'Rust', accent: '#a64b2a', accentAlt: '#d59a5b' },
  { label: 'Lime', accent: '#c9f25a', accentAlt: '#5ae0a8' },
  { label: 'Tide', accent: '#7fb6c9', accentAlt: '#4e7f98' },
  { label: 'Rose', accent: '#d7a0b5', accentAlt: '#b96e8b' },
  { label: 'Ink', accent: '#f3efe6', accentAlt: '#a7a199' },
]

function isEdition(value: unknown): value is RevampEdition {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<RevampEdition>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.evolve === 'number' &&
    Boolean(candidate.palette) &&
    PATTERN_SPECS.some((pattern) => pattern.id === candidate.pattern)
  )
}

function useRevampEdition() {
  const [stored, setStored] = usePersistent<RevampEdition>(EDITION_KEY, DEFAULT_EDITION)
  const edition = isEdition(stored) ? stored : DEFAULT_EDITION
  const setEdition = (next: RevampEdition) => setStored(next)
  return [edition, setEdition] as const
}

export function RevampOS() {
  const { view, appId, back, surface } = useOS()
  const [edition, setEdition] = useRevampEdition()
  /* The editorial shell keeps its customization in its own per-surface document:
     the revamp contract forbids writing the legacy theme store from here. */
  const [looks, setLooks] = usePersistent<SurfaceLooks>(SURFACE_LOOKS_KEY, {})
  const look = readLook(looks[surface], edition)
  const setLook = (next: SurfaceLook | null) => {
    const nextLooks = { ...looks }
    if (next) nextLooks[surface] = next
    else delete nextLooks[surface]
    setLooks(nextLooks)
  }
  if (view === 'app' && appId) {
    return (
      <div
        className="revamp-os rv-app-shell"
        data-surface={surface}
        data-look-custom={look ? 'true' : 'false'}
        style={editionStyle(edition, look)}
      >
        <AppScreen appId={appId} onClose={back} />
        <PanelLayer />
        <PopupWindow />
        <PinGate />
        <Toasts />
      </div>
    )
  }
  if (view === 'lock') {
    return (
      <div
        className="revamp-os ed-lock-shell"
        data-surface={surface}
        data-look-custom={look ? 'true' : 'false'}
        style={editionStyle(edition, look)}
      >
        <EditorialLock edition={edition} />
      </div>
    )
  }
  if (view === 'drawer') {
    return (
      <div
        className="revamp-os rv-drawer-shell"
        data-surface={surface}
        data-look-custom={look ? 'true' : 'false'}
        style={editionStyle(edition, look)}
      >
        <DrawerScreen />
        <PanelLayer />
        <PinGate />
        <Toasts />
      </div>
    )
  }
  return <RevampSurface edition={edition} setEdition={setEdition} look={look} setLook={setLook} />
}

function RevampSurface({
  edition,
  setEdition,
  look,
  setLook,
}: {
  edition: RevampEdition
  setEdition: (next: RevampEdition) => void
  look: SurfaceLook | null
  setLook: (next: SurfaceLook | null) => void
}) {
  const { surface } = useOS()
  const [wallpaper, setWallpaper] = usePersistent<'pattern' | 'guest'>(WALLPAPER_KEY, 'pattern')
  /* P6: the ambient field is its own document, so it gets the store's envelope,
     validator and last-good recovery rather than a second hand-written guard. */
  const backgroundOptions = {
    kind: 'background' as const,
    surface,
    driver: browserDriver(),
    validate: validateBackground,
  }
  const [background, setBackground] = useState<BackgroundDoc>(() => {
    const stored = readDocument<BackgroundDoc>(backgroundOptions)
    return stored.doc ?? defaultBackground()
  })
  const commitBackground = (next: BackgroundDoc) => {
    setBackground(next)
    writeDocument(backgroundOptions, next)
  }

  /* `?customize=1` is how the cover Studio hands over to this screen's editor; Done clears it so a reload
     lands back on the page the reader was looking at. */
  const [page, setPage] = useState<Page>(() =>
    new URLSearchParams(window.location.search).get('customize') === '1' ? 'customize' : 'home',
  )
  const closeCustomize = () => {
    setPage('home')
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete('customize')
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // A refused history write leaves the state as it is; the screen is already right.
    }
  }
  const [saved, setSaved] = useState('')
  const guest = VISIBLE_GUEST[0]

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(''), 2800)
    return () => window.clearTimeout(timer)
  }, [saved])

  const applyEdition = (next: RevampEdition, message = `Saved ${next.name}`) => {
    setEdition(next)
    setWallpaper('pattern')
    /* A chosen edition replaces this screen's customized look; keeping it would
       make the new edition appear to have no effect. */
    setLook(null)
    setPage('home')
    setSaved(message)
  }

  const openCustomize = () => setPage('customize')

  const applyGuest = () => {
    setWallpaper('guest')
    setPage('home')
    setSaved('Guest print set as wallpaper')
  }

  const openStudio = () => setPage('studio')
  const openLooks = () => setPage('looks')
  const openCredits = () => setPage('credits')
  const openLegacy = () => {
    const url = new URL(window.location.href)
    url.searchParams.set('legacy', '1')
    url.searchParams.delete('revamp')
    window.location.assign(url.toString())
  }

  return (
    <>
      <div
        className="revamp-os"
        data-surface={surface}
      data-revamp-page={page}
      data-revamp-edition={edition.id}
      data-revamp-wallpaper={wallpaper}
      data-look-custom={look ? 'true' : 'false'}
      style={editionStyle(edition, look)}
    >
      <div className="rv-ground" aria-hidden>
        {wallpaper === 'guest' && guest ? (
          <GuestWallpaper guest={guest} surface={surface} />
        ) : (
          <PatternArt
            id={edition.pattern}
            evolve={edition.evolve}
            seed={edition.seed}
            palette={edition.palette}
          />
        )}
        <span className="rv-ground-scrim" />
      </div>

      {page === 'home' && (
        <EditorialHome
          edition={edition}
          surface={surface}
          background={background}
          onLooks={openLooks}
          onStudio={openStudio}
          onCustomize={openCustomize}
        />
      )}
      {page === 'looks' && (
        <LooksView
          active={edition}
          surface={surface}
          onBack={() => setPage('home')}
          onApply={applyEdition}
          onGuest={() => setPage('guest')}
        />
      )}
      {page === 'studio' && (
        <StudioView
          initial={edition}
          surface={surface}
          onBack={() => setPage('home')}
          onApply={applyEdition}
          onCredits={openCredits}
        />
      )}
      {page === 'guest' && (
        <GuestView
          guest={guest}
          surface={surface}
          onBack={() => setPage('looks')}
          onApply={applyGuest}
          onCredits={openCredits}
        />
      )}
      {page === 'credits' && <CreditsView onBack={() => setPage('studio')} onExit={openLegacy} />}

      {saved && <div className="rv-saved" role="status" aria-live="polite"><Check size={16} /> {saved}</div>}
      <PanelLayer />
      <PopupWindow />
      <PinGate />
      <Toasts />
      </div>

      {/* Full-viewport on purpose: the shell frame is a scaled device, and a
          fixed overlay inside it would be trapped to the device's box. */}
      {page === 'customize' && (
        <CustomizeView
          edition={edition}
          look={look}
          background={background}
          onBackground={commitBackground}
          onChange={setLook}
          onClose={closeCustomize}
          onSurface={(next) => {
            if (next === 'cover') window.location.assign(surfaceUrl('cover', { edit: '1' }))
          }}
        />
      )}
    </>
  )
}

function GuestWallpaper({ guest, surface }: { guest: GuestArtwork; surface: Surface }) {
  // WebView 83 on the API 30 test image predates AVIF. The guest print ships
  // WebP siblings so the preview can paint on the native runtime; the rest of
  // the launcher keeps the smaller AVIF originals.
  if (guest.assetId !== 'wall-great-wave') return null
  const src = surface === 'main' ? greatWaveInner : greatWaveCover
  return (
    <div className="rv-guest-wall" data-guest-artwork={guest.id}>
      <img src={src} alt="" />
      <span className="rv-guest-wall-note">{guest.title}</span>
    </div>
  )
}

function LookPreview({
  edition,
  surface,
  guest,
  live = true,
  className = '',
}: {
  edition: RevampEdition
  surface: Surface
  guest?: GuestArtwork | null
  live?: boolean
  className?: string
}) {
  const host = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.4)
  const [fallback, setFallback] = useState<{ width: number; height: number } | null>(null)
  const height = 1048
  useEffect(() => {
    const element = host.current
    if (!element) return
    const measure = () => {
      const width = element.clientWidth
      if (!width) return
      // WebView 83 (the API 30 emulator image) predates CSS aspect-ratio.
      // Give the preview an explicit ratio-derived box so neither the Looks
      // card nor the Studio stage can collapse to a zero-width artboard.
      const supportsAspect = typeof CSS !== 'undefined' && CSS.supports?.('aspect-ratio', '1 / 1')
      if (!supportsAspect) {
        setFallback({ width, height: Math.round((width * height) / 948) })
        setScale(width / 948)
        return
      }
      const boxHeight = element.clientHeight
      if (!boxHeight) return
      setFallback(null)
      setScale(Math.min(width / 948, boxHeight / height))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [height])

  return (
    <div
      className={`rv-look-preview ${!live ? 'is-idle' : ''} ${className}`.trim()}
      ref={host}
      style={fallback ?? undefined}
      aria-hidden
    >
      {!live ? (
        <div className="rv-look-idle" style={editionStyle(edition)}>
          <strong>{edition.name}</strong>
        </div>
      ) : (
      <div className="rv-look-scale" style={{ width: 948 * scale, height: height * scale }}>
        <div
          className="revamp-os rv-preview-os"
          data-surface={surface}
          data-revamp-edition={edition.id}
          style={{ ...editionStyle(edition), width: 948, height, transform: `scale(${scale})` }}
        >
          <div className="rv-ground" aria-hidden>
            {guest ? <GuestWallpaper guest={guest} surface={surface} /> : <PatternArt id={edition.pattern} evolve={edition.evolve} seed={edition.seed} palette={edition.palette} />}
            <span className="rv-ground-scrim" />
          </div>
          <EditorialHome edition={edition} surface={surface} preview />
        </div>
      </div>
      )}
    </div>
  )
}

function LooksView({
  active,
  surface,
  onBack,
  onApply,
  onGuest,
}: {
  active: RevampEdition
  surface: Surface
  onBack: () => void
  onApply: (edition: RevampEdition) => void
  onGuest: () => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const total = REVAMP_EDITIONS.length + 1

  const onScroll = () => {
    const element = scroll.current
    if (!element) return
    const top = element.getBoundingClientRect().top
    let nearest = 0
    let distance = Number.POSITIVE_INFINITY
    Array.from(element.children).forEach((child, position) => {
      const next = Math.abs(child.getBoundingClientRect().top - top)
      if (next < distance) {
        distance = next
        nearest = position
      }
    })
    setIndex(nearest)
  }

  return (
    <div className="rv-page rv-looks" data-rv-page="looks">
      <header className="rv-page-head">
        <button type="button" className="rv-back" onClick={onBack} aria-label="Back to Home"><ArrowLeft size={18} /> Home</button>
        <div>
          <p className="rv-kicker">Complete art directions</p>
          <h2>Looks</h2>
        </div>
        <span className="rv-page-count">{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
      </header>
      <div className="rv-looks-scroll" ref={scroll} onScroll={onScroll}>
        {REVAMP_EDITIONS.map((edition, position) => (
          <article className="rv-look" key={edition.id} data-look={edition.id} aria-label={`${edition.name}: ${edition.detail}`}>
            <LookPreview edition={edition} surface={surface} live={position === index} />
            <div className="rv-look-copy">
              <div>
                <p className="rv-kicker">{String(position + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} · {edition.mode}</p>
                <h3>{edition.name}</h3>
                <p>{edition.detail}</p>
                <p className="rv-look-spec">{patternName(edition.pattern)} · {edition.display.replace('-', ' ')} · {edition.icons}</p>
              </div>
              <button type="button" className="rv-primary" onClick={() => onApply(edition)}>
                {active.id === edition.id ? 'In use' : 'Use this edition'} <ArrowRight size={17} />
              </button>
            </div>
          </article>
        ))}
        <article className="rv-look rv-guest-look" data-look="guest" aria-label="Guest artwork: The Great Wave off Kanagawa">
          <div className="rv-guest-preview">
            {VISIBLE_GUEST[0] && <GuestWallpaper guest={VISIBLE_GUEST[0]} surface={surface} />}
            <span className="rv-guest-label">Guest artwork</span>
          </div>
          <div className="rv-look-copy">
            <div>
              <p className="rv-kicker">Fixed print · public domain</p>
              <h3>The Great Wave off Kanagawa</h3>
              <p>Katsushika Hokusai. A single guest artwork with no generator, no dial and no export.</p>
              <p className="rv-look-spec">Guest slot · one artwork · credited</p>
            </div>
            <button type="button" className="rv-primary" onClick={onGuest}>View the print <ArrowRight size={17} /></button>
          </div>
        </article>
      </div>
    </div>
  )
}

function StudioView({
  initial,
  surface,
  onBack,
  onApply,
  onCredits,
}: {
  initial: RevampEdition
  surface: Surface
  onBack: () => void
  onApply: (edition: RevampEdition) => void
  onCredits: () => void
}) {
  const [draft, setDraft] = useState<RevampEdition>(() => cloneEdition(initial))
  const [simple, setSimple] = useState(true)
  const update = (patch: Partial<RevampEdition>) => setDraft((current) => ({ ...current, ...patch }))
  const palette = (accent: string, accentAlt: string) => update({ palette: { ...draft.palette, accent, accentAlt }, id: 'custom', name: 'Custom', detail: 'A Lumen edition edited in Studio.' })

  return (
    <div className="rv-page rv-studio" data-rv-page="studio">
      <header className="rv-page-head rv-studio-head">
        <button type="button" className="rv-back" onClick={onBack} aria-label="Back to Home"><ArrowLeft size={18} /> Home</button>
        <div>
          <p className="rv-kicker">Canvas first</p>
          <h2>Studio</h2>
        </div>
        <div className="rv-studio-modes" role="group" aria-label="Studio mode">
          <button type="button" className={simple ? 'is-on' : ''} onClick={() => setSimple(true)}>Simple</button>
          <button type="button" className={!simple ? 'is-on' : ''} onClick={() => setSimple(false)}>Pro</button>
        </div>
      </header>

      <div className="rv-studio-body">
        <div className="rv-studio-stage">
          <div className="rv-studio-stage-head">
            <span className="rv-kicker">Live edition · {draft.name}</span>
            <span className="rv-studio-state"><i /> Preview only</span>
          </div>
          <LookPreview edition={draft} surface={surface} />
          <div className="rv-studio-caption">
            <span>{patternName(draft.pattern)} · Evolve {draft.evolve}</span>
            <span>Seed {draft.seed}</span>
            <span>{draft.icons} icons</span>
          </div>
        </div>

        <div className="rv-studio-sheet">
          <div className="rv-sheet-handle" aria-hidden />
          <div className="rv-studio-sheet-head">
            <div>
              <p className="rv-kicker">Make it yours</p>
              <h3>{simple ? 'One dial, then finish.' : 'The ingredients.'}</h3>
            </div>
            <button type="button" className="rv-text-button" onClick={onCredits}>Credits</button>
          </div>

          <section className="rv-control-group">
            <div className="rv-control-head">
              <label htmlFor="rv-evolve">Evolve</label>
              <output htmlFor="rv-evolve">{draft.evolve}</output>
            </div>
            <input
              id="rv-evolve"
              className="rv-range"
              type="range"
              min={0}
              max={100}
              value={draft.evolve}
              onChange={(event) => update({ evolve: Number(event.target.value), id: 'custom', name: 'Custom' })}
            />
            <div className="rv-range-labels"><span>Calm</span><span>Balanced</span><span>Extreme</span></div>
          </section>

          <section className="rv-control-group">
            <div className="rv-control-head"><span>Pattern</span><span>{patternName(draft.pattern)}</span></div>
            <div className="rv-pattern-grid">
              {PATTERN_SPECS.map((pattern) => (
                <button
                  key={pattern.id}
                  type="button"
                  className={`rv-pattern-choice ${draft.pattern === pattern.id ? 'is-on' : ''}`}
                  aria-pressed={draft.pattern === pattern.id}
                  onClick={() => update({ pattern: pattern.id as PatternId, id: 'custom', name: 'Custom' })}
                >
                  <span className="rv-pattern-thumb">
                    <PatternArt id={pattern.id} evolve={draft.evolve} seed={draft.seed} palette={draft.palette} />
                  </span>
                  <span>{pattern.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rv-control-group rv-split-control">
            <div>
              <div className="rv-control-head"><span>Seed</span><span>{draft.seed}</span></div>
              <button type="button" className="rv-secondary" onClick={() => update({ seed: (draft.seed + 17) % 997, id: 'custom', name: 'Custom' })}>
                <Sparkles size={15} /> New seed
              </button>
            </div>
            <div>
              <div className="rv-control-head"><span>Accent</span><span>{draft.palette.accent}</span></div>
              <div className="rv-swatches">
                {ACCENTS.map((swatch) => (
                  <button
                    key={swatch.label}
                    type="button"
                    className={`rv-swatch ${draft.palette.accent === swatch.accent ? 'is-on' : ''}`}
                    style={{ background: swatch.accent }}
                    aria-label={swatch.label}
                    aria-pressed={draft.palette.accent === swatch.accent}
                    onClick={() => palette(swatch.accent, swatch.accentAlt)}
                  />
                ))}
              </div>
            </div>
          </section>

          {!simple && (
            <>
              <section className="rv-control-group">
                <div className="rv-control-head"><span>Display type</span><span>{draft.display.replace('-', ' ')}</span></div>
                <div className="rv-font-row">
                  {DISPLAY_FONTS.map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      className={`rv-font-choice ${draft.display === font.id ? 'is-on' : ''}`}
                      onClick={() => update({ display: font.id, id: 'custom', name: 'Custom' })}
                    >
                      <span style={{ fontFamily: `var(--font-${font.id})` }}>{font.sample}</span>
                      <small>{font.label}</small>
                    </button>
                  ))}
                </div>
              </section>
              <section className="rv-control-group rv-inline-controls">
                <div>
                  <div className="rv-control-head"><span>Icons</span></div>
                  <div className="rv-choice-row">
                    {ICON_STYLES.map((style) => (
                      <button key={style.id} type="button" className={draft.icons === style.id ? 'is-on' : ''} onClick={() => update({ icons: style.id, id: 'custom', name: 'Custom' })}>{style.label}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="rv-control-head"><span>Density</span></div>
                  <div className="rv-choice-row">
                    {(['airy', 'compact'] as const).map((density) => (
                      <button key={density} type="button" className={draft.density === density ? 'is-on' : ''} onClick={() => update({ density, id: 'custom', name: 'Custom' })}>{density}</button>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}

          <div className="rv-studio-actions">
            <button type="button" className="rv-secondary" onClick={() => setDraft(cloneEdition(editionById('nocturne') ?? REVAMP_EDITIONS[0]))}>
              <RotateCcw size={15} /> Reset
            </button>
            <button type="button" className="rv-primary" onClick={() => onApply({ ...draft, id: draft.id === 'custom' ? 'custom' : draft.id })}>
              <Check size={16} /> Use this edition
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function GuestView({
  guest,
  surface,
  onBack,
  onApply,
  onCredits,
}: {
  guest?: GuestArtwork
  surface: Surface
  onBack: () => void
  onApply: () => void
  onCredits: () => void
}) {
  if (!guest) return null
  const src = guest.assetId === 'wall-great-wave' ? (surface === 'main' ? greatWaveInner : greatWaveCover) : ''
  return (
    <div className="rv-page rv-guest-page" data-rv-page="guest">
      <header className="rv-page-head">
        <button type="button" className="rv-back" onClick={onBack} aria-label="Back to Looks"><ArrowLeft size={18} /> Looks</button>
        <div><p className="rv-kicker">Guest artwork</p><h2>One fixed print</h2></div>
        <button type="button" className="rv-text-button" onClick={onCredits}>Credits</button>
      </header>
      <div className="rv-guest-body">
        <div className="rv-guest-image">{src && <img src={src} alt={guest.title} />}</div>
        <div className="rv-guest-copy">
          <p className="rv-kicker">{guest.licenseLabel}</p>
          <h3>{guest.title}</h3>
          <p>{guest.artist}</p>
          <p className="rv-guest-credit">{guest.credit}</p>
          <p className="rv-guest-note">{guest.note}</p>
          <div className="rv-guest-actions">
            <button type="button" className="rv-primary" onClick={onApply}><Check size={16} /> Use as wallpaper</button>
            <button type="button" className="rv-secondary" onClick={onCredits}>Read the credit</button>
          </div>
        </div>
      </div>
    </div>
  )
}

function CreditsView({ onBack, onExit }: { onBack: () => void; onExit: () => void }) {
  return (
    <div className="rv-page rv-credits" data-rv-page="credits">
      <header className="rv-page-head">
        <button type="button" className="rv-back" onClick={onBack} aria-label="Back"><ArrowLeft size={18} /> Back</button>
        <div><p className="rv-kicker">Colophon</p><h2>Credits</h2></div>
        <button type="button" className="rv-text-button" onClick={onExit}>Open legacy launcher <ArrowUpRight size={15} /></button>
      </header>
      <div className="rv-credits-body">
        <section>
          <p className="rv-kicker">Guest artwork</p>
          <h3>The Great Wave off Kanagawa</h3>
          <p>Katsushika Hokusai. Public domain. A fixed print, used as part of Lumen. No external pattern pack or generator is bundled.</p>
        </section>
        <section>
          <p className="rv-kicker">Type</p>
          <p>Instrument Serif, Fraunces, Space Grotesk and IBM Plex Mono. OFL-1.1. Bundled locally; no remote font request.</p>
        </section>
        <section>
          <p className="rv-kicker">Patterns</p>
          <p>Twelve original Lumen recipes. Seeded, deterministic and generated locally. Research references are documented separately; no Book of Shapes source, node graph or pattern pack is bundled.</p>
        </section>
        <section>
          <p className="rv-kicker">Privacy</p>
          <p>Lumen does not publish, upload or share edition state. Looks, Studio selections and wallpapers stay in local storage on this device.</p>
        </section>
      </div>
    </div>
  )
}
