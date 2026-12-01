import { ArrowLeftRight, ChevronLeft, Layers, X } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

import { GestureBar } from '../components/chrome'
import { StatusBar } from '../components/StatusBar'
import { AppIcon } from '../components/ui'
import { useOS } from '../store'
import type { AppDef } from '../types'

function SplitPane({ app, side, onClose }: { app: AppDef; side: 'left' | 'right'; onClose: () => void }) {
  const Component = app.component
  if (!Component) return null
  return (
    <section className="split-pane" data-pane={side} aria-label={`${side} pane: ${app.name}`}>
      <header className="split-pane-head">
        <AppIcon app={app} size="sm" />
        <span className="split-pane-name">{app.name}</span>
        <button type="button" aria-label={`Close ${app.name} pane`} onClick={onClose}>
          <X size={17} />
        </button>
      </header>
      <div className="split-pane-body">
        <Component close={onClose} />
      </div>
    </section>
  )
}

export function SplitScreen() {
  const { s, apps, back, swapSplit, closeSplitPane, setSplitRatio, folded } = useOS()
  const left = s.splitLeft ? apps.find((app) => app.id === s.splitLeft) : null
  const right = s.splitRight ? apps.find((app) => app.id === s.splitRight) : null
  const [ratio, setRatio] = useState(s.splitRatio)
  const ratioRef = useRef(s.splitRatio)
  const bodyRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  useEffect(() => {
    setRatio(s.splitRatio)
    ratioRef.current = s.splitRatio
  }, [s.splitRatio])

  if (!left?.component || !right?.component) {
    return (
      <div className="screen split-screen">
        <StatusBar />
        <div className="split-empty">
          <Layers size={40} />
          <h2>No split pair yet</h2>
          <p>Choose two apps from Multitasking.</p>
          <button type="button" className="primary-button" onClick={back}>
            Open multitasking
          </button>
        </div>
        <GestureBar />
      </div>
    )
  }

  const applyRatio = (clientX: number) => {
    const rect = bodyRef.current?.getBoundingClientRect()
    if (!rect) return
    const next = Math.max(0.25, Math.min(0.75, (clientX - rect.left) / rect.width))
    ratioRef.current = next
    setRatio(next)
  }

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointer events (used by the browser harness) have no
      // capture target; the divider still works from its own handlers.
    }
    dragging.current = true
    applyRatio(event.clientX)
  }

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    applyRatio(event.clientX)
  }

  const endDrag = () => {
    if (!dragging.current) return
    dragging.current = false
    setSplitRatio(ratioRef.current)
  }

  return (
    <div
      className="screen split-screen"
      data-target={s.splitTarget}
      data-folded={folded ? 'on' : 'off'}
    >
      <StatusBar />
      <header className="split-head">
        <button type="button" className="round-button" onClick={back} aria-label="Back to multitasking">
          <ChevronLeft size={24} />
        </button>
        <div>
          <p className="split-eyebrow">Split screen · {s.splitTarget === 'cover' ? 'cover target' : 'inner target'}</p>
          <h1>{left.name} <span>+</span> {right.name}</h1>
        </div>
        <button type="button" className="split-swap" onClick={swapSplit} aria-label="Swap split panes">
          <ArrowLeftRight size={18} />
          Swap
        </button>
      </header>

      <div
        className="split-body"
        ref={bodyRef}
        style={{ gridTemplateColumns: `${ratio}fr 12px ${1 - ratio}fr` }}
      >
        <SplitPane app={left} side="left" onClose={() => closeSplitPane('left')} />
        <div
          className="split-divider"
          role="separator"
          aria-label="Resize split panes"
          aria-orientation="vertical"
          aria-valuemin={25}
          aria-valuemax={75}
          aria-valuenow={Math.round(ratio * 100)}
          tabIndex={0}
          onPointerDown={beginDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            const next = Math.max(0.25, Math.min(0.75, ratioRef.current + (event.key === 'ArrowLeft' ? -0.05 : 0.05)))
            ratioRef.current = next
            setRatio(next)
            setSplitRatio(next)
          }}
        >
          <span />
        </div>
        <SplitPane app={right} side="right" onClose={() => closeSplitPane('right')} />
      </div>
      <GestureBar />
    </div>
  )
}
