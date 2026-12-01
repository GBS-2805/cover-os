import { Maximize2, Minimize2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { createElement, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

import { PunchHoles, SleepScreen, Toasts } from './components/chrome'
import { composeEntry, legacyAliasActive, surfaceMode } from './compose'
import { Studio } from './cover/Studio'
import { CoverLauncher } from './cover/Launcher'
import { CoverAppBack } from './cover/AppBack'
import './cover/register'
import { openCover, type CoverDoc } from './cover/storage'
import { starterCover } from './cover/starter'
import './layout/register'
import { chartCssVars } from './lib/charts'
import { accessibleRing } from './lib/contrast'
import { motionCssVars, motionTransition } from './lib/motion'
import { THEME_PRESETS } from './defaults'
import { PanelLayer } from './components/PanelLayer'
import { PinGate } from './components/PinGate'
import { browserDriver } from './persist/documentStore'
import { PopupWindow } from './components/PopupWindow'
import { RecentsScreen } from './screens/RecentsScreen'
import { SplitScreen } from './screens/SplitScreen'
import './multitask.css'
import { Wallpaper } from './components/Wallpaper'
import { useFitScale } from './lib/hooks'
import { useTargetAudit } from './lib/useTargetAudit'
import { targetFloor } from './a11yTargets'
import { useEffectBudget } from './lib/useEffectBudget'
import { useFrameBudget } from './lib/useFrameBudget'
import { frameBudget } from './perf/frameBudget'
import { effectBudget } from './perf/effects'
import { setPrivacyMode } from './native'
import { themeAttributes, themeVariables } from './theme/apply'
import { AppScreen } from './screens/AppScreen'
import { CustomizeHub, LooksGallery, SavedBar } from './customize/ConsumerCustomize'
import { DrawerScreen } from './screens/DrawerScreen'
import { HomeScreen } from './screens/HomeScreen'
import { LockScreen } from './screens/LockScreen'
import { StudioApp } from './studio/StudioApp'
import { surfaceUrl } from './surfaceSwitch'
import { RevampOS } from './revamp/RevampOS'
import { DataProvider, OSProvider, PlayerProvider, useOS } from './store'
import { DEVICE, type Surface } from './types'

/** The activity's URL selects the surface: inner display or cover. */
export function surfaceFromUrl(): Surface {
  return new URLSearchParams(window.location.search).get('surface') === 'main' ? 'main' : 'cover'
}

export function OsRoot() {
  const surface = surfaceFromUrl()
  return (
    <OSProvider surface={surface}>
      <DataProvider>
        <PlayerProvider>
          <Shell />
        </PlayerProvider>
      </DataProvider>
    </OSProvider>
  )
}

function Shell() {
  const { s, sys, view, appId, panel, setPanel, back, openDrawer, lock, sleep, surface, update, theme, themeForApp, overlay, openOverlay, apps, openApp } = useOS()
  const [booted, setBooted] = useState(false)
  const [saved, setSaved] = useState<{ label: string; undo: () => void } | null>(null)
  const [padding, setPadding] = useState(32)
  const [full, setFull] = useState(false)
  const [bare] = useState(() => new URLSearchParams(window.location.search).has('app'))
  const canvas = surface === 'main' ? DEVICE.main : DEVICE.cover
  const isInner = surface === 'main'
  // The Phase 0 composition switch: one flag per surface, read through the
  // documented entry point. Off renders the legacy surface with no extra
  // markup; on records an explicit fallback until Phase 2 registers a renderer.
  const compose = useMemo(() => composeEntry(surface), [surface])
  // The cover has two surfaces of its own — the launcher and the editor behind a visible
  // control, never layered — plus the explicit legacy fallback and Folio on the inner
  // display. `?edit=1` opens straight into the editor.
  const [editing, setEditing] = useState(() => new URLSearchParams(window.location.search).get('edit') === '1')
  const mode = useMemo(() => surfaceMode(surface, { legacy: legacyAliasActive(), editing }), [surface, editing])
  const showEditor = (on: boolean) => {
    setEditing(on)
    // The address bar keeps telling the truth, so a reload lands where the screen is.
    try {
      const url = new URL(window.location.href)
      if (on) url.searchParams.set('edit', '1')
      else url.searchParams.delete('edit')
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // A refused history write leaves the state as it is; the screen is already right.
    }
  }
  const legacy = mode === 'legacy'
  const coverFace = useMemo<CoverDoc | null>(() => {
    // The launcher and its editor are the same document on two surfaces; Folio and the
    // legacy screens never open it.
    if (mode !== 'face' && mode !== 'editor') return null
    // Opening the document is the boot path: it migrates a v7 exactly once and reads
    // the repo key after that. A profile with neither opens the authored starter —
    // the prototype always starts on a face, never on an empty sheet.
    const opened = openCover(browserDriver())
    return opened.doc ?? starterCover()
  }, [mode])
  // The dock and the block links resolve against the shell's own app list; the icon is
  // handed over already sized, so the face and its gate never import the registry.
  const coverApps = useMemo(
    () => apps.map((app) => ({ id: app.id, name: app.name, ...(app.icon ? { icon: createElement(app.icon, { size: 26 }) } : {}) })),
    [apps],
  )
  // The inner display is a real responsive surface: width sets the design
  // scale, but its live window height drives the layout instead of a fixed
  // 2106 px canvas. The cover remains the exact 948 x 1048 FlexWindow grid.
  const { ref, scale, height: fittedHeight } = useFitScale(
    bare ? 0 : padding,
    isInner ? 2 : 1,
    canvas.width,
    canvas.height,
    isInner,
  )
  const osHeight = isInner ? fittedHeight : canvas.height
  /* The editor is one mount, laid out in device pixels: a layer that either fills the window or sits exactly
     over the device screen. Which of the two is a matter of the screen's height — a phone opening ?edit=1 gets
     a 418 px mock, which cannot hold a 420 px sheet — and changing it must not remount the studio, or the
     open tab, the sheet's position and the selection go with it. */
  const editorFill = mode === 'editor' && canvas.height * scale < EDITOR_MIN_HEIGHT
  const screenRef = useRef<HTMLDivElement>(null)
  const [screen, setScreen] = useState<{ x: number; y: number; w: number; h: number } | null>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('is-app', bare)
    return () => document.documentElement.classList.remove('is-app')
  }, [bare])

  useEffect(() => {
    const compute = () => setPadding(window.innerWidth < 860 ? 6 : 34)
    compute()
    window.addEventListener('resize', compute)
    return () => window.removeEventListener('resize', compute)
  }, [])

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => setBooted(true), reduced ? 400 : 1400)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(null), 8000)
    return () => window.clearTimeout(timer)
  }, [saved])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
        if (event.key === 'Escape') el.blur()
        return
      }
      const key = event.key.toLowerCase()
      if (event.key === 'Escape') back()
      else if (key === 'l') lock()
      else if (key === 'q') setPanel(panel === 'quick' ? 'none' : 'quick')
      else if (key === 'n') setPanel(panel === 'notifications' ? 'none' : 'notifications')
      else if (key === 'd' || key === '/') {
        if (key === '/') event.preventDefault()
        openDrawer()
      } else if (key === 's') sleep()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [back, lock, openDrawer, panel, setPanel, sleep])

  useEffect(() => {
    // Native volume-key bridge: Android has already changed the media stream;
    // surface Lumen's own control panel instead of any system volume Settings page.
    const onHardwareVolume = () => setPanel('quick')
    window.addEventListener('lumen:hardware-volume', onHardwareVolume)
    return () => window.removeEventListener('lumen:hardware-volume', onHardwareVolume)
  }, [setPanel])

  useEffect(() => {
    const onChange = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const openAdvanced = () => {
    openOverlay('none')
    openApp('studio')
  }

  /*
   * The cover's Studio app is this screen's editor, not the inner screen's theme Studio: a dock slot or a piece link
   * that names `studio` opens the cover editor the Edit cover chip opens. Everything else is the app it names.
   */
  const openFromLauncher = (id: string) => {
    if (id === 'studio') {
      showEditor(true)
      return
    }
    openApp(id)
  }

  const toggleFull = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      // Fullscreen can be refused by the browser; the stage stays as it is.
    }
  }

  /* Appearance is read from the resolved theme document, never from inline
     settings: one resolver feeds every CSS variable and data-* the stylesheet
     already understands. */
  /* Per-app overrides are the last layer of the cascade: opening an app that
     owns one resolves OS -> user -> app for the whole app surface. */
  const activeTheme = view === 'app' && appId ? themeForApp(appId) : theme
  const tokens = useMemo(() => themeVariables(activeTheme), [activeTheme])
  /* P9: the tap-target floor comes from the document the active surface reads, and the shell reports what it
     measured rather than the number it was told. */
  const targets = useTargetAudit<HTMLDivElement>(targetFloor(activeTheme.a11y?.targets))
  /* P9: the surface times its own frames against the document's budget and says what it found. */
  const frames = useFrameBudget(frameBudget(activeTheme.performance?.frameBudget))
  /* P9: and counts the effects it runs against the document's cap. */
  const effects = useEffectBudget(effectBudget(activeTheme.performance?.effects), targets.ref)
  const attrs = themeAttributes(activeTheme)
  const light = activeTheme.mode === 'light'
  // The accent is a user choice, so the focus ring is resolved against the
  // surface it will actually sit on rather than trusting the accent to be legible.
  const ring = accessibleRing(activeTheme.color.accent, light ? '#f6f4ef' : '#07080c', light ? '#14151b' : '#f4f5f8')
  const osStyle = {
    /* Motion's static defaults come first so the document's state alphas and
       motion tokens win; otherwise the hardcoded values shadow the theme. */
    ...motionCssVars(activeTheme.motion.speed, activeTheme.motion.reduced),
    ...tokens,
    '--app-label-scale': String(s.appLabelScale ?? 1.4),
    '--focus-ring': ring.color,
    width: canvas.width,
    height: osHeight,
    transform: `scale(${scale})`,
    ...chartCssVars(theme.mode),
  } as CSSProperties

  /* The lock screen must not appear in screenshots, screen recording or the
     Recents thumbnail. FLAG_SECURE is the only API that covers all three, and
     the shell owns the lock state, so native is told whenever it changes.
     Within the WebView itself the frame is skipped instead. */
  useEffect(() => {
    setPrivacyMode(view === 'lock')
    return () => setPrivacyMode(false)
  }, [view])

  const studioOpen = view === 'app' && appId === 'studio'

  /* The screen's own rectangle, in CSS px, is where the editor sits when the mock is big enough. */
  useLayoutEffect(() => {
    const el = screenRef.current
    if (!el) return
    const measure = () => {
      const rect = el.getBoundingClientRect()
      setScreen({ x: rect.x, y: rect.y, w: rect.width, h: rect.height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [scale, bare, mode])

  /* Over the mock the editor is its own frame at 1:1, not a scaled picture inside the 948 px canvas. */
  const editorFrame = screen
    ? ({
        position: 'fixed',
        left: screen.x,
        top: screen.y,
        width: screen.w,
        height: screen.h,
        zIndex: 30,
        overflow: 'hidden',
        /* The device screen's own corner (.device-screen): 84 px at the stage's scale. */
        borderRadius: 84 * scale,
        background: '#121212',
      } as CSSProperties)
    : null

  return (
    <div className={`stage ${bare ? 'is-bare' : ''}`}>
      <div className="stage-glow" aria-hidden />

      {!bare && <header className="stage-head">
        <div className="brand">
          <span className="brand-mark" aria-hidden>
            L
          </span>
          <div>
            <p className="brand-name">{surface === 'main' ? 'Lumen Home' : 'Lumen Cover'}</p>
            <span className="brand-sub">
              {surface === 'main' ? 'The launcher for the inner display' : 'A native cover launcher for Galaxy Z Flip7'}
            </span>
          </div>
        </div>
        <div className="stage-meta" aria-label="Hardware targets">
          <span>{surface === 'main' ? `${DEVICE.main.diagonal}″ inner display` : `${DEVICE.cover.diagonal}″ FlexWindow`}</span>
          <span>{surface === 'main' ? '1080 × 2400' : `${DEVICE.cover.width} × ${DEVICE.cover.height}`}</span>
          <span>{DEVICE.cover.hz} Hz</span>
        </div>
        <button type="button" className="stage-button" onClick={toggleFull}>
          {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          {full ? 'Exit full screen' : 'Full screen'}
        </button>
      </header>}

      <div className="stage-body" ref={ref}>
        <div className="device-wrap" style={{ '--scale': scale } as CSSProperties}>
          <div className="device">
            <div
              ref={screenRef}
              className="device-screen"
              style={{ width: canvas.width * scale, height: osHeight * scale }}
              inert={studioOpen || undefined}
            >
              <div
                className="os"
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
                data-surface={surface}
                data-responsive={isInner ? 'fill' : 'fixed'}
                data-icon-size={s.iconSize}
                data-icon-style={theme.icons === 'pixel' ? 'pixel' : 'soft'}
                data-icon-shape={s.iconShape}
                data-contrast={attrs['data-contrast']}
                data-type-art={attrs['data-type-art']}
                data-density={attrs['data-density']}
                dir={attrs.dir}
                data-gesture-up={s.gestureUp}
                data-gesture-down={s.gestureDown}
                data-theme-preset={s.themePreset}
                data-theme={attrs['data-theme']}
                data-corner={attrs['data-corner']}
                data-font={attrs['data-font']}
                data-motion={activeTheme.motion.reduced || activeTheme.motion.speed === 0 ? 'off' : 'on'}
                style={osStyle}
                {...(compose.flag ? { 'data-compose': compose.status } : {})}
              >
                {sys.screen === 'on' ? (
                  legacy ? (
                    <>
                      <Wallpaper
                        id={activeTheme.wallpaper.id}
                        dim={activeTheme.wallpaper.dim}
                        custom={activeTheme.wallpaper.custom}
                        variant={surface === 'main' ? 'inner' : 'cover'}
                      />
                      {view === 'lock' && <LockScreen />}
                      {view === 'home' && <HomeScreen />}
                      {view === 'app' && (appId && appId !== 'studio' ? <AppScreen appId={appId} /> : <HomeScreen />)}
                      {view === 'drawer' && <DrawerScreen />}
                      {view === 'recents' && <RecentsScreen />}
                      {view === 'split' && <SplitScreen />}
                      <PanelLayer />
                      <PopupWindow />
                      <PinGate />
                      <Toasts />
                    </>
                  ) : (mode === 'face' || mode === 'editor') && coverFace ? (
                    <>
                      {/* The face is mounted only by the launcher; an app opens over it with its own
                          visible way back. The editor is a layer of its own, below. */}
                      {mode === 'face' && (
                        <CoverLauncher doc={coverFace} apps={coverApps} onOpenApp={openFromLauncher} onEdit={() => showEditor(true)} />
                      )}
                      {view === 'app' && appId && appId !== 'studio' && (
                        <div data-cover-app={appId} style={coverAppLayer}>
                          {/* Apps are transparent screens drawn on the wallpaper, so the layer paints the
                              same wallpaper the legacy path does; without it the cover shows through. */}
                          <Wallpaper
                            id={activeTheme.wallpaper.id}
                            dim={activeTheme.wallpaper.dim}
                            custom={activeTheme.wallpaper.custom}
                            variant="cover"
                          />
                          <CoverAppBack onBack={back} />
                          <AppScreen appId={appId} />
                        </div>
                      )}
                    </>
                  ) : (
                    <RevampOS />
                  )
                ) : (
                  <SleepScreen />
                )}
                {/* The face carries its own camera cutout; the shell punch is the legacy screens'. */}
                {mode !== 'face' && mode !== 'editor' && <PunchHoles />}
                {legacy && s.themeUpgrade === 'pending' && (
                  <ThemeUpgrade
                    onApply={() => {
                      const look = THEME_PRESETS.find((preset) => preset.id === 'mono') ?? THEME_PRESETS[0]
                      update({
                        theme: look.theme,
                        accent: look.accent,
                        accent2: look.accent2,
                        wallpaper: look.wallpaper,
                        wallDim: look.wallDim,
                        font: look.font,
                        corner: look.corner,
                        iconStyle: look.iconStyle,
                        themePreset: look.id,
                        themeUpgrade: 'done',
                      })
                    }}
                    onKeep={() => update({ themeUpgrade: 'done' })}
                  />
                )}
                <AnimatePresence>{legacy && !booted && <BootOverlay key="boot" surface={surface} />}</AnimatePresence>
              </div>
            </div>
            <button
              type="button"
              className="device-power"
              onClick={sleep}
              aria-label={sys.screen === 'on' ? 'Sleep the cover screen' : 'Wake the cover screen'}
              title="Power / sleep (S)"
            />
            <span className="device-hinge" aria-hidden />
          </div>
        </div>
      </div>

      {!bare && (
        <footer className="stage-foot">
          <div className="stage-hints">
            <span><kbd>↑</kbd> swipe up to unlock</span>
            <span><kbd>esc</kbd> back</span>
            <span><kbd>q</kbd> quick settings</span>
            <span><kbd>n</kbd> notifications</span>
            <span><kbd>s</kbd> sleep</span>
          </div>
          <p className="stage-note">Browser demo of the native launcher · runs on One UI · no firmware modified</p>
        </footer>
      )}

      {mode === 'editor' && coverFace && (
        <div
          className={editorFill ? 'cover-studio-fill' : undefined}
          style={editorFill ? undefined : editorFrame ?? { visibility: 'hidden' }}
        >
          <Studio
            initial={coverFace}
            apps={coverApps}
            onOpenApp={openFromLauncher}
            onDone={() => showEditor(false)}
            /* The other screen's editor is its own shell, so the switch navigates rather than sharing any
               document: the cover's face is saved where it is and main opens on its own background. */
            onSurface={(next) => {
              if (next === 'main') window.location.assign(surfaceUrl('main', { customize: '1' }))
            }}
          />
        </div>
      )}

      {overlay === 'customize' && (
        <CustomizeHub onClose={() => openOverlay('none')} onAdvanced={openAdvanced} />
      )}
      {overlay === 'looks' && (
        <LooksGallery
          onClose={() => openOverlay('customize')}
          onApplied={(label, undo) => {
            openOverlay('none')
            setSaved({ label, undo })
          }}
        />
      )}
      {saved && (
        <SavedBar
          label={saved.label}
          onUndo={() => {
            saved.undo()
            setSaved(null)
          }}
          onDismiss={() => setSaved(null)}
        />
      )}
      {studioOpen && (
        <div className="studio-page" data-studio-page>
          <StudioApp close={back} />
        </div>
      )}
    </div>
  )
}

/** The app a cover control opened: over the face, under the shell's toasts and overlays. */
const coverAppLayer = { position: 'absolute', inset: 0, zIndex: 20 } as CSSProperties

/** The shortest editor box that still holds a phone-height tool; below it the mock gives way. */
const EDITOR_MIN_HEIGHT = 640

function ThemeUpgrade({ onApply, onKeep }: { onApply: () => void; onKeep: () => void }) {
  return (
    <div className="theme-upgrade" role="dialog" aria-modal="true" aria-labelledby="theme-upgrade-title">
      <div className="theme-upgrade-card">
        <p className="theme-upgrade-kicker">New in Lumen {DEVICE.version}</p>
        <h2 id="theme-upgrade-title">A new look is ready.</h2>
        <p className="theme-upgrade-copy">
          Apply <strong>Mono</strong> — graphite surfaces, white signal and pixel icons — or keep your current
          colours and layout. Your apps, folders and widgets won’t move either way.
        </p>
        <div className="theme-upgrade-actions">
          <button type="button" className="primary-button" onClick={onApply}>
            Use Mono
          </button>
          <button type="button" className="secondary-button" onClick={onKeep}>
            Keep my current look
          </button>
        </div>
      </div>
    </div>
  )
}

function BootOverlay({ surface }: { surface: Surface }) {
  return (
    <motion.div className="boot" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={motionTransition('lock')}>
      <div className="boot-mark" aria-hidden>
        L
      </div>
      <p className="boot-name">{surface === 'main' ? 'Lumen Home' : 'Lumen Cover'}</p>
      <p className="boot-sub">
        {surface === 'main' ? 'inner-screen launcher' : 'cover launcher'} · v{DEVICE.version}
      </p>
      <div className="boot-bar" aria-hidden>
        <span />
      </div>
      <p className="boot-spec">{surface === 'main' ? 'Inner display 6.9″ · 1080 × 2400' : 'FlexWindow 4.1″ · 948 × 1048'}</p>
    </motion.div>
  )
}
