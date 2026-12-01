/**
 * L1 canvas: the document editor behind LayoutApp's *Edit layout*.
 *
 * It renders the stored home document of the surface it was opened on with the
 * composition renderer and lets a layer be dragged or resized with pointer
 * events. Every gesture ends with a write through `persist/documentStore.ts` to
 * that same surface's key, so a moved layer survives a reload and an edit on the
 * inner display never lands in the cover's document.
 */
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'

import type { LayoutDoc, Surface } from '../contracts/documents'
import { browserDriver, writeDocument } from '../persist/documentStore'
import { validateLayout } from '../schema/layout'
import { DocumentSurface } from './DocumentSurface'
import { PluginDocumentSurface } from '../plugins/surface'
import { layoutDocumentStatus } from './status'
import { clampRect, createStack, MIN_LAYER, moveLayer, reorderStack, resizeLayer, setStackState, stackChildren, stacks, unstack } from './editor'

interface Drag {
  nodeId: string
  mode: 'move' | 'resize'
  startX: number
  startY: number
  width: number
  height: number
}

export function CanvasEditor({ surface, onClose }: { surface: Surface; onClose?: () => void }) {
  const options = useMemo(
    () => ({ kind: 'layout' as const, surface, driver: browserDriver(), validate: validateLayout }),
    [surface],
  )
  const initial = useMemo(() => layoutDocumentStatus(surface), [surface])
  const [doc, setDoc] = useState<LayoutDoc | null>(initial.doc)
  const [status, setStatus] = useState(initial.source === 'refused' ? 'Layout document unavailable' : 'Saved')
  const drag = useRef<Drag | null>(null)

  if (!doc) return <p className="settings-hint is-error">Layout document unavailable.</p>

  const persist = (next: LayoutDoc) => {
    const result = writeDocument(options, next)
    setStatus(result.ok ? `Saved · ${next.screens.home.layers.length} layers` : `Refused: ${result.errors[0]}`)
  }

  const onPointerDown = (nodeId: string, mode: Drag['mode']) => (event: ReactPointerEvent<HTMLElement>) => {
    const surface = (event.currentTarget.closest('[data-canvas-surface]') as HTMLElement | null)?.getBoundingClientRect()
    if (!surface) return
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
    drag.current = { nodeId, mode, startX: event.clientX, startY: event.clientY, width: surface.width, height: surface.height }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const active = drag.current
    if (!active || !doc) return
    const dx = ((event.clientX - active.startX) / active.width) * 100
    const dy = ((event.clientY - active.startY) / active.height) * 100
    const next = active.mode === 'move' ? moveLayer(doc, 'home', active.nodeId, dx, dy) : resizeLayer(doc, 'home', active.nodeId, dx, dy)
    setDoc(next)
    drag.current = { ...active, startX: event.clientX, startY: event.clientY }
  }

  const onPointerUp = () => {
    const active = drag.current
    drag.current = null
    if (active && doc) persist(doc)
  }

  const apply = (next: LayoutDoc) => {
    setDoc(next)
    persist(next)
  }

  const stackList = stacks(doc, 'home')

  const addPlugin = (pluginId: string) => {
    const layers = doc.screens.home.layers
    const layer = {
      id: pluginId.replace('.', '-'),
      kind: 'plugin' as const,
      rect: { x: 8, y: 72, w: 64, h: 12 },
      rotation: 0,
      scale: { x: 1, y: 1 },
      skew: { x: 0, y: 0 },
      opacity: 1,
      blend: 'normal' as const,
      z: Math.max(...layers.map((entry) => entry.z), 0) + 1,
      anchor: { x: 'left' as const, y: 'top' as const },
      constraints: {},
      props: { kind: 'plugin' as const, pluginId, entry: 'main', props: { data: true }, fallback: 'Plugin refused' },
    }
    apply({ ...doc, screens: { ...doc.screens, home: { ...doc.screens.home, layers: [...layers, layer] } } })
  }

  return (
    <section className="layout-section" data-canvas-editor data-canvas-status={status}>
      <header className="layout-section-head">
        <div>
          <h2>Edit layout</h2>
          <p>Drag a layer to move it, drag its corner to resize it. Every change is saved to the layout document.</p>
        </div>
        {onClose && (
          <button type="button" className="text-button" onClick={onClose}>
            Close editor
          </button>
        )}
      </header>
      <div
        className="layout-preview"
        data-canvas-surface
        style={{ position: 'relative', aspectRatio: '416 / 500', touchAction: 'none' }}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <DocumentSurface doc={doc} screen="home" surface={surface} />
        {doc.screens.home.layers.map((layer) => {
          const nodeId = layer.nodeId ?? layer.id
          const rect = clampRect(layer.rect)
          return (
            <div
              key={nodeId}
              data-canvas-node={nodeId}
              aria-label={`Layer ${layer.id}`}
              onPointerDown={onPointerDown(nodeId, 'move')}
              style={{
                position: 'absolute',
                left: `${rect.x}%`,
                top: `${rect.y}%`,
                width: `${rect.w}%`,
                height: `${rect.h}%`,
                cursor: 'grab',
                zIndex: 5,
                outline: '1px dashed color-mix(in srgb, currentColor 35%, transparent)',
              }}
            >
              <span
                data-canvas-handle={nodeId}
                aria-label={`Resize ${layer.id}`}
                onPointerDown={onPointerDown(nodeId, 'resize')}
                style={{
                  position: 'absolute',
                  right: -6,
                  bottom: -6,
                  width: MIN_LAYER.w * 3,
                  height: MIN_LAYER.w * 3,
                  borderRadius: 999,
                  background: 'currentColor',
                  opacity: 0.6,
                  cursor: 'nwse-resize',
                  zIndex: 6,
                }}
              />
            </div>
          )
        })}
      </div>
      <section className="layout-section" data-stack-panel>
        <header className="layout-section-head">
          <div>
            <h2>Stacks</h2>
            <p>Group layers into a stack, then reorder its children, move focus, pin or lock it. Saved with the document.</p>
          </div>
        </header>
        <button
          type="button"
          className="layout-edit-entry"
          data-stack-create
          onClick={() => {
            const free = doc.screens.home.layers.filter((layer) => !layer.groupId && layer.props.kind !== 'stack')
            if (free.length < 2) return
            apply(createStack(doc, 'home', 'stack-one', [free[0].id, free[1].id], { label: 'Stack one' }))
          }}
        >
          <span>Group the first two layers</span>
          <small>Creates stack-one</small>
        </button>
        {stackList.map((stack) => {
          const children = stackChildren(doc, 'home', stack.id)
          const props = stack.props as { label?: string; focus?: string; pinned?: boolean; locked?: boolean }
          return (
            <div key={stack.id} data-stack-row={stack.id} data-stack-focus={props.focus ?? ''} data-stack-pinned={props.pinned ? 'true' : 'false'} data-stack-locked={props.locked ? 'true' : 'false'}>
              <p>{props.label ?? stack.id} · {children.length} children</p>
              <button type="button" data-stack-reorder={stack.id} onClick={() => apply(reorderStack(doc, 'home', stack.id, [...children].reverse().map((child) => child.nodeId ?? child.id)))}>
                Reverse order
              </button>
              <button type="button" data-stack-focus-next={stack.id} onClick={() => {
                const index = children.findIndex((child) => (child.nodeId ?? child.id) === props.focus)
                const next = children[(index + 1) % children.length]
                apply(setStackState(doc, 'home', stack.id, { focus: next.nodeId ?? next.id }))
              }}>
                Focus next
              </button>
              <button type="button" data-stack-pin={stack.id} onClick={() => apply(setStackState(doc, 'home', stack.id, { pinned: !props.pinned }))}>
                {props.pinned ? 'Unpin' : 'Pin'}
              </button>
              <button type="button" data-stack-lock={stack.id} onClick={() => apply(setStackState(doc, 'home', stack.id, { locked: !props.locked }))}>
                {props.locked ? 'Unlock' : 'Lock'}
              </button>
              <button type="button" data-stack-unstack={stack.id} onClick={() => apply(unstack(doc, 'home', stack.id))}>
                Unstack
              </button>
            </div>
          )
        })}
      </section>

      <section className="layout-section" data-plugin-panel>
        <header className="layout-section-head">
          <div>
            <h2>Plugins</h2>
            <p>The weather plugin declares host-data; the clock plugin does not, so asking it for data is refused by the host.</p>
          </div>
        </header>
        <button type="button" className="layout-edit-entry" data-add-plugin="lumen.weather" onClick={() => addPlugin('lumen.weather')}>
          <span>Add weather plugin</span>
          <small>host-data granted</small>
        </button>
        <button type="button" className="layout-edit-entry" data-add-plugin="lumen.clock" onClick={() => addPlugin('lumen.clock')}>
          <span>Add clock plugin</span>
          <small>no host-data permission</small>
        </button>
        <PluginDocumentSurface />
      </section>

      <p className="settings-hint" data-canvas-save-status>
        {status}
      </p>
    </section>
  )
}
