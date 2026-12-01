import { Layers, Settings2, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

import { Dock, HomeGrid, type GridEntry } from '../components/AppGrid'
import { GestureBar } from '../components/chrome'
import { Pager, PagerDots } from '../components/Pager'
import { StatusBar } from '../components/StatusBar'
import { AppIcon, Sheet } from '../components/ui'
import { Widget } from '../components/widgets'
import { HomeScene } from './HomeScene'
import { composeEntry } from '../compose'
import { DocumentSurface } from '../layout/DocumentSurface'
import { useSwipe } from '../lib/hooks'
import { useOS } from '../store'

export function HomeScreen() {
  const { s, apps, nativeMode, surface, theme, update, notifications, openApp, openDrawer, openRecents, openOverlay, setPanel, focusReturn, clearFocusReturn } = useOS()
  const [widgetPage, setWidgetPage] = useState(0)
  const [gridPage, setGridPage] = useState(0)
  const [editing, setEditing] = useState(false)
  const [openFolder, setOpenFolder] = useState<string | null>(null)
  const holdTimer = useRef<number | null>(null)
  const holdOrigin = useRef<{ x: number; y: number } | null>(null)
  const { handlers } = useSwipe({
    up:
      s.gestureUp === 'drawer'
        ? openDrawer
        : s.gestureUp === 'quick'
          ? () => setPanel('quick')
          : undefined,
    down:
      s.gestureDown === 'quick'
        ? () => setPanel('quick')
        : s.gestureDown === 'notifications'
          ? () => setPanel('notifications')
          : s.gestureDown === 'drawer'
            ? openDrawer
            : undefined,
  })

  const clearHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    holdTimer.current = null
    holdOrigin.current = null
  }

  const beginHold = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (editing || event.button !== 0) return
    // App/folder tiles own their long press; this catches widgets and empty space.
    const target = event.target as HTMLElement
    if (target.closest('button,a,input,textarea,[role="slider"],[data-noswipe]')) return
    holdOrigin.current = { x: event.clientX, y: event.clientY }
    holdTimer.current = window.setTimeout(() => {
      setEditing(true)
      holdTimer.current = null
      holdOrigin.current = null
    }, 620)
  }

  const moveHold = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!holdOrigin.current) return
    if (Math.hypot(event.clientX - holdOrigin.current.x, event.clientY - holdOrigin.current.y) > 9) clearHold()
  }

  useEffect(() => {
    if (!editing) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEditing(false)
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing])

  /* The document flag decides the surface: with it on, the stored layout
     document paints through the composition renderer instead of zones. */
  const documentSurface = composeEntry(surface)
  const documentMode = documentSurface.status === 'rendered'

  const visible = (id: string) => !s.hidden.includes(id)
  const main = surface === 'main'

  const entryFor = (id: string): GridEntry | null => {
    if (id.startsWith('folder:')) {
      const folder = s.folders.find((item) => item.id === id)
      if (!folder) return null
      const folderApps = folder.apps
        .filter(visible)
        .map((appId) => apps.find((app) => app.id === appId))
        .filter((app): app is NonNullable<typeof app> => Boolean(app))
      if (folderApps.length === 0) return null
      return { kind: 'folder', folder, apps: folderApps }
    }
    const app = apps.find((entry) => entry.id === id)
    return app && visible(id) ? { kind: 'app', app } : null
  }

  /* A new inner-screen install starts with every app on the home pages. It is
     a view over the app list, not a write, until the user edits the layout. */
  const starter = apps.filter((app) => visible(app.id)).map((app) => app.id)
  const baseHome = main && s.home.length === 0 ? starter : s.home
  const entries = baseHome
    .map(entryFor)
    .filter((entry): entry is GridEntry => Boolean(entry))

  // The cover app area is only 416 design px tall. At the default label size a
  // third row plus its reserved line slot would push labels under the dock, so
  // the cover trades one row for readable labels; the inner screen keeps four.
  const rows = main ? 4 : s.appLabelScale > 1.1 ? 2 : 3
  const perPage = s.gridCols * rows
  const pageCount = Math.max(1, Math.ceil(entries.length / perPage))
  const pages = Array.from({ length: pageCount }, (_, page) => entries.slice(page * perPage, page * perPage + perPage))

  useEffect(() => {
    if (gridPage > pageCount - 1) setGridPage(Math.max(0, pageCount - 1))
  }, [gridPage, pageCount])

  // The drawer unmounts Home, so the trigger is restored here after closing.
  useEffect(() => {
    if (!focusReturn) return
    const frame = window.requestAnimationFrame(() => {
      const target = Array.from(document.querySelectorAll<HTMLElement>('[aria-label]')).find(
        (element) => element.getAttribute('aria-label') === focusReturn,
      )
      target?.focus()
      clearFocusReturn()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [clearFocusReturn, focusReturn])

  const reorder = (from: number, to: number) => {
    if (from < 0 || to < 0 || from >= entries.length || to >= entries.length || from === to) return
    const order = entries.map((entry) => (entry.kind === 'folder' ? entry.folder.id : entry.app.id))
    const [moved] = order.splice(from, 1)
    order.splice(to, 0, moved)
    const kept = baseHome.filter((id) => !order.includes(id))
    update({ home: [...order, ...kept] })
  }

  const badges: Record<string, number> = {}
  notifications.forEach((notification) => {
    badges[notification.appId] = (badges[notification.appId] ?? 0) + 1
  })

  const dockSource = main && s.dock.length === 0 ? baseHome.slice(0, 4) : s.dock
  const dockApps = dockSource
    .filter(visible)
    .map((id) => apps.find((app) => app.id === id))
    .filter((app): app is NonNullable<typeof app> => Boolean(app))
  const scene = theme.scene?.active === false ? undefined : theme.scene
  const widgets = s.homeWidgets.length ? s.homeWidgets : nativeMode ? ['battery'] : ['weather']
  // The widget band yields height to the app grid as labels grow. Keeping the
  // calculation here means the live screen, Studio and Look previews all get
  // the same value from the current label scale.
  const widgetBand = Math.max(500, Math.min(590, 590 - Math.max(0, s.appLabelScale - 1.4) * 145))
  const activeWidget = Math.min(widgetPage, widgets.length - 1)
  const folder = openFolder ? s.folders.find((item) => item.id === openFolder) : null
  const folderApps = folder
    ? folder.apps
        .filter(visible)
        .map((id) => apps.find((app) => app.id === id))
        .filter((app): app is NonNullable<typeof app> => Boolean(app))
    : []

  return (
    <div
      className={`screen home-screen ${editing ? 'is-editing' : ''} ${scene ? 'has-scene' : ''}`}
      style={{ '--home-widget-height': `${Math.round(widgetBand)}px` } as CSSProperties}
      {...handlers}
      onPointerDownCapture={beginHold}
      onPointerMoveCapture={moveHold}
      onPointerUpCapture={clearHold}
      onPointerCancelCapture={clearHold}
      onContextMenu={(event) => {
        const target = event.target as HTMLElement
        if (editing || target.closest('button,a,input,textarea,[role="slider"]')) return
        event.preventDefault()
        clearHold()
        setEditing(true)
      }}
    >
      <StatusBar
        action={
          <div className="status-actions">
            <button
              type="button"
              className="status-action home-recents"
              aria-label="Open multitasking"
              title="Multitasking"
              onClick={openRecents}
            >
              <Layers size={18} />
            </button>
            <button
              type="button"
              className="status-action home-customize"
              data-customize-open
              aria-label="Customize home screen"
              title="Customize"
              onClick={() => openOverlay('customize')}
            >
              <SlidersHorizontal size={18} />
            </button>
            <button
              type="button"
              className="status-action home-settings"
              aria-label="Open launcher settings"
              title="Customize Lumen"
              onClick={() => openApp('settings')}
            >
              <Settings2 size={18} />
            </button>
          </div>
        }
      />

      {documentMode ? (
        <DocumentSurface screen="home" surface={surface} />
      ) : scene ? (
        <HomeScene scene={scene} />
      ) : (
        <>
          <div className="home-widget-stack">
            <Pager index={activeWidget} onIndex={setWidgetPage}>
              {widgets.map((id) => (
                <div className="home-widget" data-widget={id} key={id}>
                  <Widget id={id} />
                </div>
              ))}
            </Pager>
            <PagerDots count={widgets.length} index={activeWidget} />
          </div>

          <div className="home-apps">
            <Pager index={gridPage} onIndex={setGridPage}>
              {pages.map((pageEntries, page) => (
                <HomeGrid
                  key={page}
                  pages={[pageEntries]}
                  cols={s.gridCols}
                  gap={s.gridGap}
                  editing={editing}
                  labels={s.appLabels}
                  badges={badges}
                  onOpen={openApp}
                  onOpenFolder={setOpenFolder}
                  onRemove={(id) => update({ home: baseHome.filter((entry) => entry !== id) })}
                  onHold={() => setEditing(true)}
                  onReorder={(from, to) => reorder(page * perPage + from, page * perPage + to)}
                />
              ))}
            </Pager>
            <PagerDots count={pageCount} index={gridPage} />
          </div>
        </>
      )}

      {!documentMode && (!scene || scene.dock) && <Dock apps={dockApps} onOpen={openApp} badges={badges} onAllApps={openDrawer} onSearch={openDrawer} />}
      <GestureBar />

      {editing && (
        <div className="edit-banner" role="status" aria-live="polite">
          <span>Long-press edit · drag to reorder · tap − to hide</span>
          <button type="button" className="text-button" onClick={() => setEditing(false)}>
            Done
          </button>
        </div>
      )}

      {entries.length === 0 && (
        <div className="home-empty">
          <p>{main ? 'Your home screen is empty.' : 'Your cover screen is empty.'}</p>
          <button type="button" className="text-button" onClick={openDrawer}>
            Add apps from the drawer
          </button>
        </div>
      )}

      <Sheet open={Boolean(folder)} onClose={() => setOpenFolder(null)} title={folder?.name ?? 'Folder'}>
        <div className="folder-sheet-grid">
          {folderApps.map((app) => (
            <button
              key={app.id}
              type="button"
              className="drawer-app"
              onClick={() => {
                setOpenFolder(null)
                openApp(app.id)
              }}
            >
              <AppIcon app={app} />
              <span>{app.name}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
