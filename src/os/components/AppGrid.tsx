import { LayoutGrid, Plus, Search, X } from 'lucide-react'
import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

import { useOS } from '../store'
import type { AppDef, Folder } from '../types'
import { AppIcon } from './ui'

/** One slot on the cover: either a single app or a folder of apps. */
export type GridEntry =
  | { kind: 'app'; app: AppDef }
  | { kind: 'folder'; folder: Folder; apps: AppDef[] }

export function AppTile({
  app,
  badge = 0,
  label = true,
  editing = false,
  onOpen,
  onRemove,
  onHold,
}: {
  app: AppDef
  badge?: number
  label?: boolean
  editing?: boolean
  onOpen: () => void
  onRemove?: () => void
  onHold?: () => void
}) {
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const held = useRef(false)
  const labelRef = useRef<HTMLSpanElement>(null)
  const { s } = useOS()

  /* A tile label may be scaled up beyond what its own longest word can fit in
     a four-column cell. Shrink only that word enough to keep it whole; the
     requested --app-label-scale still governs every label that fits. The slot
     height is reserved from the requested size, not the fitted size, so this
     can never make one row shorter than another. */
  useLayoutEffect(() => {
    const label = labelRef.current
    if (!label) return
    const measure = () => {
      // Measure the requested size, not the previous fitted size. Removing the
      // property and reading computed style in the same frame can still return
      // the old shrunken font, which underestimates the longest word.
      label.style.setProperty('--label-fit', '1')
      const style = getComputedStyle(label)
      const words = app.name.trim().split(/\s+/).filter(Boolean)
      if (words.length === 0) return
      // Measure an absolute probe beside the tile with the exact computed
      // font. A Range ignores text-transform, and a canvas can pick a fallback
      // face; the probe applies the uppercase transform itself.
      const surface = label.closest('.os')
      if (!surface) return
      const scale = surface.getBoundingClientRect().width / 948 || 1
      const probe = document.createElement('span')
      probe.setAttribute('aria-hidden', 'true')
      probe.style.cssText =
        'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;'
      probe.style.font = style.font
      probe.style.letterSpacing = style.letterSpacing
      surface.appendChild(probe)
      let widest = 0
      for (const word of words) {
        probe.textContent = style.textTransform === 'uppercase' ? word.toUpperCase() : word
        widest = Math.max(widest, probe.getBoundingClientRect().width / scale)
      }
      probe.remove()
      const available =
        label.clientWidth - (Number.parseFloat(style.paddingLeft) || 0) - (Number.parseFloat(style.paddingRight) || 0)
      label.dataset.fitWidth = `${Math.round(widest)}/${Math.round(available)}`
      // A little more than the visible cell width is reserved: live text
      // rasterisation can be a percent wider than the probe's rounded box.
      const target = available * 0.92
      if (widest > target && available > 0) {
        // Only the word that overflows is scaled. The 70% floor keeps even a
        // four-column long name legible at 1.8x text without changing the row
        // height or the icon position.
        label.style.setProperty('--label-fit', String(Math.max(0.7, target / widest)))
        label.dataset.labelFit = 'on'
      } else {
        label.style.removeProperty('--label-fit')
        label.dataset.labelFit = 'off'
      }
    }
    // The first paint may still use a fallback face. Load the resolved font
    // explicitly and measure once more, so a late swap cannot leave a word too
    // wide for its cell.
    const loadThenMeasure = () => {
      const style = getComputedStyle(label)
      document.fonts.load(style.font).then(measure).catch(measure)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(label)
    document.fonts?.ready.then(loadThenMeasure).catch(() => undefined)
    const fontTimer = window.setTimeout(loadThenMeasure, 350)
    return () => {
      window.clearTimeout(fontTimer)
      observer.disconnect()
    }
  }, [app.name, s.appLabelScale, s.font, s.iconStyle])

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }

  return (
    <div className={`app-cell ${editing ? 'is-editing' : ''}`}>
      <button
        type="button"
        className="app-launch"
        onClick={(event) => {
          if (held.current) {
            // The hold already entered edit mode; do not also launch the app.
            held.current = false
            event.preventDefault()
            return
          }
          if (!editing) onOpen()
        }}
        onPointerDown={(event) => {
          if (!onHold || editing) return
          held.current = false
          origin.current = { x: event.clientX, y: event.clientY }
          clear()
          timer.current = window.setTimeout(() => {
            held.current = true
            origin.current = null
            onHold()
            timer.current = null
          }, 520)
        }}
        onPointerMove={(event) => {
          // Moving means this is a swipe or drag, not an intentional hold.
          if (!origin.current) return
          if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 8) clear()
        }}
        onPointerUp={clear}
        onPointerCancel={() => {
          clear()
          held.current = false
        }}
        onContextMenu={(event) => {
          if (onHold) {
            event.preventDefault()
            clear()
            held.current = true
            onHold()
          }
        }}
        aria-label={app.name}
        aria-disabled={editing}
        draggable={false}
      >
        <AppIcon app={app} badge={badge} />
        {label && (
          <span ref={labelRef} className="app-label">
            {app.name}
          </span>
        )}
      </button>
      {editing && onRemove && (
        <button type="button" className="app-remove" onClick={onRemove} aria-label={`Remove ${app.name} from cover`}>
          <X size={16} strokeWidth={3} />
        </button>
      )}
    </div>
  )
}

/** A folder renders as one tile with up to four mini icons, like the launcher
 * it is modelled on, and opens into a sheet instead of navigating away. */
export function FolderTile({
  folder,
  apps,
  label = true,
  editing = false,
  onOpen,
  onHold,
}: {
  folder: Folder
  apps: AppDef[]
  label?: boolean
  editing?: boolean
  onOpen: () => void
  onHold?: () => void
}) {
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const held = useRef(false)
  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }

  return (
    <div className="app-cell folder-cell">
      <button
        type="button"
        className="app-launch folder-launch"
        onClick={(event) => {
          if (held.current) {
            held.current = false
            event.preventDefault()
            return
          }
          if (!editing) onOpen()
        }}
        onPointerDown={(event) => {
          if (!onHold || editing) return
          held.current = false
          origin.current = { x: event.clientX, y: event.clientY }
          clear()
          timer.current = window.setTimeout(() => {
            held.current = true
            origin.current = null
            onHold()
            timer.current = null
          }, 520)
        }}
        onPointerMove={(event) => {
          if (!origin.current) return
          if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 8) clear()
        }}
        onPointerUp={clear}
        onPointerCancel={() => {
          clear()
          held.current = false
        }}
        onContextMenu={(event) => {
          if (onHold) {
            event.preventDefault()
            clear()
            held.current = true
            onHold()
          }
        }}
        aria-label={`Open ${folder.name} folder`}
        aria-disabled={editing}
        draggable={false}
      >        <span className="folder-mini-grid">
          {apps.slice(0, 4).map((app) => {
            const Icon = app.icon
            return (
              <span className="folder-mini" key={app.id}>
                {app.iconUrl ? (
                  <img src={app.iconUrl} alt="" />
                ) : Icon ? (
                  <Icon size={20} strokeWidth={1.9} />
                ) : (
                  <span className="folder-mini-letter">{app.name.slice(0, 1)}</span>
                )}
              </span>
            )
          })}
        </span>
        {label && <span className="app-label">{folder.name}</span>}
      </button>
    </div>
  )
}

export function HomeGrid({
  pages,
  cols,
  gap = 12,
  editing,
  labels,
  badges,
  onOpen,
  onRemove,
  onReorder,
  onHold,
  onOpenFolder,
}: {
  pages: GridEntry[][]
  cols: 2 | 3 | 4
  gap?: number
  editing: boolean
  labels: boolean
  badges: Record<string, number>
  onOpen: (id: string) => void
  onRemove: (id: string) => void
  onReorder: (from: number, to: number) => void
  onHold?: () => void
  onOpenFolder: (id: string) => void
}) {
  let slot = 0
  return (
    <div
      className={`home-grid cols-${cols}`}
      style={{ '--grid-gap': `${gap}px` } as CSSProperties}
      onPointerDownCapture={(event) => {
        if (editing) event.stopPropagation()
      }}
    >
      {pages.map((entries, page) => (
        <div className="home-grid-page" key={page}>
          {entries.map((entry) => {
            const index = slot
            slot += 1
            const id = entry.kind === 'folder' ? entry.folder.id : entry.app.id
            return (
              <div key={id} className="grid-slot" data-slot={index} onPointerDown={(event) => startDrag(event, index)}>
                {entry.kind === 'folder' ? (
                  <>
                    <FolderTile
                      folder={entry.folder}
                      apps={entry.apps}
                      label={labels}
                      editing={editing}
                      onOpen={() => onOpenFolder(entry.folder.id)}
                      onHold={onHold}
                    />
                    {editing && (
                      <button
                        type="button"
                        className="app-remove"
                        onClick={() => onRemove(id)}
                        aria-label={`Remove ${entry.folder.name} from cover`}
                      >
                        <X size={16} strokeWidth={3} />
                      </button>
                    )}
                  </>
                ) : (
                  <AppTile
                    app={entry.app}
                    badge={badges[entry.app.id] ?? 0}
                    label={labels}
                    editing={editing}
                    onOpen={() => onOpen(entry.app.id)}
                    onRemove={() => onRemove(id)}
                    onHold={onHold}
                  />
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )

  function startDrag(event: ReactPointerEvent<HTMLDivElement>, from: number) {
    if (!editing) return
    event.stopPropagation()
    let current = from
    const handleMove = (move: globalThis.PointerEvent) => {
      const el = document.elementFromPoint(move.clientX, move.clientY)?.closest('[data-slot]')
      if (!el) return
      const to = Number(el.getAttribute('data-slot'))
      if (!Number.isNaN(to) && to !== current) {
        onReorder(current, to)
        current = to
      }
    }
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
  }
}

export function Dock({
  apps,
  onOpen,
  badges,
  onAllApps,
  onSearch,
}: {
  apps: AppDef[]
  onOpen: (id: string) => void
  badges: Record<string, number>
  onAllApps: () => void
  onSearch?: () => void
}) {
  return (
    <div className="dock">
      {onSearch && (
        <button type="button" className="dock-app dock-search" onClick={onSearch} aria-label="Search apps and settings" title="Search apps and settings">
          <span className="dock-all-icon">
            <Search size={26} strokeWidth={1.8} />
          </span>
        </button>
      )}
      {apps.map((app) => (
        <button key={app.id} type="button" className="dock-app" onClick={() => onOpen(app.id)} aria-label={app.name}>
          <AppIcon app={app} size="sm" badge={badges[app.id] ?? 0} />
        </button>
      ))}
      <button type="button" className="dock-app dock-all" onClick={onAllApps} aria-label="All apps">
        <span className="dock-all-icon">
          <LayoutGrid size={26} strokeWidth={1.8} />
        </span>
      </button>
      {apps.length === 0 && (
        <span className="dock-empty">
          <Plus size={18} /> Pick dock apps in Settings
        </span>
      )}
    </div>
  )
}
