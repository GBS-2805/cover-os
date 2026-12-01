import { Maximize2, Minimize2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'

import { PunchHoles, SleepScreen, Toasts } from './components/chrome'
import { composeEntry } from './compose'
import { chartCssVars } from './lib/charts'
import { accessibleRing } from './lib/contrast'
import { motionCssVars, motionTransition } from './lib/motion'
import { THEME_PRESETS } from './defaults'
import { PanelLayer } from './components/PanelLayer'
import { PinGate } from './components/PinGate'
import { PopupWindow } from './components/PopupWindow'
import { RecentsScreen } from './screens/RecentsScreen'
import { SplitScreen } from './screens/SplitScreen'
import './multitask.css'
import { Wallpaper } from './components/Wallpaper'
import { useFitScale } from './lib/hooks'
import { themeAttributes, themeVariables } from './theme/apply'
import { AppScreen } from './screens/AppScreen'
import { CustomizeHub, LooksGallery, SavedBar } from './customize/ConsumerCustomize'
import { DrawerScreen } from './screens/DrawerScreen'
import { HomeScreen } from './screens/HomeScreen'
import { LockScreen } from './screens/LockScreen'
import { StudioApp } from './studio/StudioApp'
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
  const { s, sys, view, appId, panel, setPanel, back, openDrawer, lock, sleep, surface, update, theme, themeForApp, overlay, openOverlay, openApp } = useOS()
  const [booted, setBooted] = useState(false)
  const [saved, setSaved] = useState<{ label: string; undo: () => void } | null>(null)
  const [padding, setPadding] = useState(32)
  const [full, setFull] = useState(false)
  const [bare] = useState(() => new URLSearchParams(window.location.search).has('app'))
  const [legacy] = useState(() => new URLSearchParams(window.location.search).get('legacy') === '1')
  const canvas = surface === 'main' ? DEVICE.main : DEVICE.cover
  const isInner = surface === 'main'
  // The Phase 0 composition switch: one flag per surface, read through the
  // documented entry point. Off renders the legacy surface with no extra
  // markup; on records an explicit fallback until Phase 2 registers a renderer.
  const compose = useMemo(() => composeEntry(surface), [surface])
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

  const studioOpen = view === 'app' && appId === 'studio'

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
            <div className="device-screen" style={{ width: canvas.width * scale, height: osHeight * scale }} inert={studioOpen || undefined}>
              <div
                className="os"
                data-surface={surface}
                data-responsive={isInner ? 'fill' : 'fixed'}
                data-icon-size={s.iconSize}
                data-icon-style={theme.icons === 'pixel' ? 'pixel' : 'soft'}
                data-icon-shape={s.iconShape}
                data-contrast={attrs['data-contrast']}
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
                  ) : (
                    <RevampOS />
                  )
                ) : (
                  <SleepScreen />
                )}
                <PunchHoles />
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
