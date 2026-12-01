import { ArrowLeftRight, ChevronLeft, Layers, Maximize2, MoreHorizontal, PictureInPicture2, X } from 'lucide-react'
import { useRef, useState, type DragEvent as ReactDragEvent } from 'react'

import { GestureBar } from '../components/chrome'
import { StatusBar } from '../components/StatusBar'
import { AppIcon, Sheet } from '../components/ui'
import { useOS } from '../store'
import type { AppDef } from '../types'

type DropZone = 'left' | 'right' | 'popup' | 'cover-split' | 'cover-popup'

export function RecentsScreen() {
  const {
    s,
    apps,
    recentApps,
    back,
    openApp,
    openSplit,
    openPopup,
    update,
    toast,
    folded,
    setFolded,
  } = useOS()

  const byId = (id: string | null) => (id ? apps.find((app) => app.id === id) ?? null : null)
  const [splitLeft, setSplitLeft] = useState<string | null>(byId(s.splitLeft)?.id ?? null)
  const [splitRight, setSplitRight] = useState<string | null>(byId(s.splitRight)?.id ?? null)
  const [dragApp, setDragApp] = useState<string | null>(null)
  const [dropHover, setDropHover] = useState<DropZone | null>(null)
  const [actionApp, setActionApp] = useState<string | null>(null)
  const holdTimer = useRef<number | null>(null)
  const held = useRef(false)

  const recent = recentApps
    .map((id) => apps.find((app) => app.id === id))
    .filter((app): app is AppDef => Boolean(app))
    .filter((app, index, list) => list.findIndex((entry) => entry.id === app.id) === index)
  const cards = [
    ...recent,
    ...apps.filter((app) => !recent.some((entry) => entry.id === app.id)),
  ].slice(0, 8)

  const nameOf = (id: string | null) => byId(id)?.name ?? 'Empty'
  const clearHold = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    holdTimer.current = null
  }

  const beginHold = (appId: string) => {
    clearHold()
    held.current = false
    holdTimer.current = window.setTimeout(() => {
      held.current = true
      setActionApp(appId)
      holdTimer.current = null
    }, 520)
  }

  const pickForSplit = (id: string) => {
    if (!splitLeft) setSplitLeft(id)
    else if (!splitRight) setSplitRight(id)
    else if (splitLeft === id) setSplitLeft(null)
    else if (splitRight === id) setSplitRight(null)
    else {
      setSplitLeft(splitRight)
      setSplitRight(id)
    }
  }

  const openCurrentSplit = () => {
    if (!splitLeft || !splitRight) {
      toast('Choose two apps for split screen')
      return
    }
    openSplit(splitLeft, splitRight, folded ? 'cover' : 'main')
  }

  const clearSplit = () => {
    setSplitLeft(null)
    setSplitRight(null)
    update({ splitLeft: null, splitRight: null })
  }

  const drop = (zone: DropZone) => {
    const id = dragApp
    if (!id) return
    if (zone === 'left') {
      setSplitLeft(id)
      update({ splitLeft: id })
    } else if (zone === 'right') {
      setSplitRight(id)
      update({ splitRight: id })
    } else if (zone === 'popup' || zone === 'cover-popup') {
      openPopup(id, zone === 'cover-popup')
    } else {
      const peer =
        (splitLeft && splitLeft !== id ? splitLeft : splitRight && splitRight !== id ? splitRight : null) ??
        cards.find((app) => app.id !== id)?.id ??
        null
      if (!peer) {
        toast('Add a second app before folding into a split')
      } else {
        openSplit(id, peer, 'cover')
      }
    }
    setDragApp(null)
    setDropHover(null)
  }

  const dropProps = (zone: DropZone) => ({
    onDragOver: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
      setDropHover(zone)
    },
    onDragLeave: () => setDropHover((current) => (current === zone ? null : current)),
    onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault()
      drop(zone)
    },
  })

  const action = byId(actionApp)

  return (
    <div className="screen recents-screen" data-folded={folded ? 'on' : 'off'}>
      <StatusBar />
      <header className="recents-head">
        <button type="button" className="round-button" onClick={back} aria-label="Back">
          <ChevronLeft size={24} />
        </button>
        <div className="recents-head-text">
          <p className="recents-eyebrow">Overview · {folded ? 'cover target' : 'inner target'}</p>
          <h1>Multitasking</h1>
        </div>
        <button
          type="button"
          className={`fold-toggle ${folded ? 'is-on' : ''}`}
          onClick={() => setFolded(!folded)}
          aria-pressed={folded}
          aria-label={folded ? 'Unfold device' : 'Fold device'}
        >
          <Layers size={20} />
          {folded ? 'Cover target' : 'Fold to cover'}
        </button>
      </header>

      <div className="recents-scroll">
        {s.splitLeft && s.splitRight && (
          <button
            type="button"
            className="split-resume"
            aria-label="Resume last split"
            onClick={() => openSplit(s.splitLeft!, s.splitRight!, s.splitTarget)}
          >
            <Layers size={24} />
            <span>
              <b>Resume last split</b>
              <small>
                {nameOf(s.splitLeft)} + {nameOf(s.splitRight)} · {Math.round(s.splitRatio * 100)}%
                {s.splitTarget === 'cover' ? ' · cover target' : ''}
              </small>
            </span>
            <Maximize2 size={20} />
          </button>
        )}

        <section className="split-builder" aria-label="Build a split">
          <header>
            <span>Split workspace</span>
            <button type="button" className="text-button" onClick={clearSplit}>
              Clear
            </button>
          </header>
          <div className="split-slots">
            <button
              type="button"
              className={`split-slot ${splitLeft ? 'is-filled' : ''}`}
              onClick={() => setSplitLeft(null)}
              aria-label="Clear left split app"
            >
              <span>Left</span>
              <strong>{nameOf(splitLeft)}</strong>
            </button>
            <ArrowLeftRight size={22} aria-hidden />
            <button
              type="button"
              className={`split-slot ${splitRight ? 'is-filled' : ''}`}
              onClick={() => setSplitRight(null)}
              aria-label="Clear right split app"
            >
              <span>Right</span>
              <strong>{nameOf(splitRight)}</strong>
            </button>
          </div>
          <button type="button" className="primary-button split-open" onClick={openCurrentSplit} aria-label="Open split screen">
            Open split screen
          </button>
        </section>

        <div className="multitask-drop-head">
          <span>Drop targets</span>
          <small>{dragApp ? 'Folding switches to cover targets' : 'Drag an app card onto a target'}</small>
        </div>
        <div className="multitask-drops" data-drag={dragApp ? 'on' : 'off'}>
          <div className={`drop-zone ${dropHover === 'left' ? 'is-hot' : ''}`} data-drop="left" {...dropProps('left')}>
            <span>Split left</span>
            <strong>{nameOf(splitLeft)}</strong>
          </div>
          <div className={`drop-zone ${dropHover === 'right' ? 'is-hot' : ''}`} data-drop="right" {...dropProps('right')}>
            <span>Split right</span>
            <strong>{nameOf(splitRight)}</strong>
          </div>
          <div className={`drop-zone ${dropHover === 'popup' ? 'is-hot' : ''}`} data-drop="popup" {...dropProps('popup')}>
            <span>Pop-up</span>
            <strong>Floating window</strong>
          </div>
          {folded && (
            <>
              <div
                className={`drop-zone is-cover ${dropHover === 'cover-split' ? 'is-hot' : ''}`}
                data-drop="cover-split"
                {...dropProps('cover-split')}
              >
                <span>Cover split</span>
                <strong>Folded target</strong>
              </div>
              <div
                className={`drop-zone is-cover ${dropHover === 'cover-popup' ? 'is-hot' : ''}`}
                data-drop="cover-popup"
                {...dropProps('cover-popup')}
              >
                <span>Cover pop-up</span>
                <strong>Folded target</strong>
              </div>
            </>
          )}
        </div>

        <div className="recent-heading">
          <h2>Open apps</h2>
          <span>Long-press for actions · drag to a target</span>
        </div>
        <div className="recent-grid">
          {cards.map((app) => (
            <article
              className={`recent-card ${dragApp === app.id ? 'is-dragging' : ''}`}
              key={app.id}
              data-app={app.id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', app.id)
                event.dataTransfer.effectAllowed = 'copy'
                setDragApp(app.id)
              }}
              onDragEnd={() => {
                setDragApp(null)
                setDropHover(null)
              }}
            >
              <button
                type="button"
                className="recent-main"
                aria-label={`Open ${app.name}`}
                onPointerDown={(event) => {
                  if (event.button !== 0) return
                  beginHold(app.id)
                }}
                onPointerUp={clearHold}
                onPointerLeave={clearHold}
                onPointerCancel={clearHold}
                onClick={() => {
                  if (held.current) {
                    held.current = false
                    return
                  }
                  openApp(app.id)
                }}
              >
                <AppIcon app={app} />
                <span>
                  <b>{app.name}</b>
                  <small>{app.category}</small>
                </span>
              </button>
              <div className="recent-actions">
                <button type="button" className="recent-action" aria-label={`Split ${app.name}`} onClick={() => pickForSplit(app.id)}>
                  <ArrowLeftRight size={18} />
                </button>
                <button
                  type="button"
                  className="recent-action"
                  aria-label={`Pop-up ${app.name}`}
                  onClick={() => openPopup(app.id, folded)}
                >
                  <PictureInPicture2 size={18} />
                </button>
                <button
                  type="button"
                  className="recent-action"
                  aria-label={`Actions for ${app.name}`}
                  onClick={() => setActionApp(app.id)}
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <GestureBar />
      <Sheet open={Boolean(action)} onClose={() => setActionApp(null)} title={action?.name ?? 'App'}>
        <div className="multitask-sheet-actions">
          <button type="button" onClick={() => {
            if (action) openApp(action.id)
            setActionApp(null)
          }}>
            <Maximize2 size={22} /> Open full screen
          </button>
          <button type="button" onClick={() => {
            if (action) pickForSplit(action.id)
            setActionApp(null)
          }}>
            <ArrowLeftRight size={22} /> Put in split
          </button>
          <button type="button" onClick={() => {
            if (action) openPopup(action.id, folded)
            setActionApp(null)
          }}>
            <PictureInPicture2 size={22} /> Open pop-up
          </button>
          <button type="button" onClick={() => setActionApp(null)}>
            <X size={22} /> Cancel
          </button>
        </div>
      </Sheet>
    </div>
  )
}
