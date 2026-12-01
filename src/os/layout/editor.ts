/**
 * L1 editing: the pure operations the canvas applies to a LayoutDoc.
 *
 * Every edit returns a new document (the stored one is never mutated) and
 * clamps inside the safe area, so a drag or a resize cannot push a layer off
 * screen. The canvas persists the result through `persist/documentStore.ts`.
 */
import type { Layer, LayoutDoc, ScreenId } from '../contracts/documents'

export const SAFE_AREA = { left: 2, top: 2, right: 98, bottom: 98 } as const
export const MIN_LAYER = { w: 4, h: 2 } as const

export type Rect = Layer['rect']

export function clampRect(rect: Rect): Rect {
  const w = Math.min(Math.max(rect.w, MIN_LAYER.w), SAFE_AREA.right - SAFE_AREA.left)
  const h = Math.min(Math.max(rect.h, MIN_LAYER.h), SAFE_AREA.bottom - SAFE_AREA.top)
  return {
    x: Math.min(Math.max(rect.x, SAFE_AREA.left), SAFE_AREA.right - w),
    y: Math.min(Math.max(rect.y, SAFE_AREA.top), SAFE_AREA.bottom - h),
    w,
    h,
  }
}

function withRect(doc: LayoutDoc, screen: ScreenId, nodeId: string, next: (rect: Rect) => Rect): LayoutDoc {
  const composition = doc.screens[screen]
  let touched = false
  const layers = composition.layers.map((layer) => {
    if ((layer.nodeId ?? layer.id) !== nodeId) return layer
    touched = true
    return { ...layer, rect: clampRect(next(layer.rect)) }
  })
  if (!touched) throw new Error(`no layer ${nodeId} on ${screen}`)
  return { ...doc, screens: { ...doc.screens, [screen]: { ...composition, layers } } }
}

export function moveLayer(doc: LayoutDoc, screen: ScreenId, nodeId: string, dx: number, dy: number): LayoutDoc {
  return withRect(doc, screen, nodeId, (rect) => ({ ...rect, x: rect.x + dx, y: rect.y + dy }))
}

export function resizeLayer(doc: LayoutDoc, screen: ScreenId, nodeId: string, dw: number, dh: number): LayoutDoc {
  return withRect(doc, screen, nodeId, (rect) => ({ ...rect, w: rect.w + dw, h: rect.h + dh }))
}

export function layerFor(doc: LayoutDoc, screen: ScreenId, nodeId: string): Layer | undefined {
  return doc.screens[screen].layers.find((layer) => (layer.nodeId ?? layer.id) === nodeId)
}

/* ---- L2 stacks: a container layer owns its members through `groupId`. ---- */

export interface StackPatch {
  label?: string
  focus?: string
  pinned?: boolean
  locked?: boolean
}

export function stacks(doc: LayoutDoc, screen: ScreenId): Layer[] {
  return doc.screens[screen].layers.filter((layer) => layer.props.kind === 'stack')
}

export function stackChildren(doc: LayoutDoc, screen: ScreenId, stackId: string): Layer[] {
  return doc.screens[screen].layers.filter((layer) => layer.groupId === stackId).sort((a, b) => a.z - b.z)
}

function replaceLayers(doc: LayoutDoc, screen: ScreenId, layers: Layer[]): LayoutDoc {
  return { ...doc, screens: { ...doc.screens, [screen]: { ...doc.screens[screen], layers } } }
}

export function createStack(doc: LayoutDoc, screen: ScreenId, stackId: string, childIds: readonly string[], patch: StackPatch = {}): LayoutDoc {
  if (childIds.length < 2) throw new Error('a stack needs at least two children')
  if (childIds.includes(stackId)) throw new Error('a stack cannot contain itself')
  const composition = doc.screens[screen]
  const children = childIds.map((id) => {
    const layer = composition.layers.find((entry) => (entry.nodeId ?? entry.id) === id)
    if (!layer) throw new Error(`no layer ${id} on ${screen}`)
    return layer
  })
  const left = Math.min(...children.map((layer) => layer.rect.x))
  const top = Math.min(...children.map((layer) => layer.rect.y))
  const right = Math.max(...children.map((layer) => layer.rect.x + layer.rect.w))
  const bottom = Math.max(...children.map((layer) => layer.rect.y + layer.rect.h))
  const topZ = Math.max(...composition.layers.map((layer) => layer.z), 0) + 1
  const ids = new Set(childIds)
  const members = children.map((layer, index) => ({ ...layer, groupId: stackId, z: index + 1 }))
  const container: Layer = {
    id: stackId,
    kind: 'stack',
    rect: { x: left, y: top, w: right - left, h: bottom - top },
    rotation: 0,
    scale: { x: 1, y: 1 },
    skew: { x: 0, y: 0 },
    opacity: 1,
    blend: 'normal',
    z: topZ,
    anchor: { x: 'left', y: 'top' },
    constraints: {},
    props: { kind: 'stack', ...patch },
  }
  const rest = composition.layers.filter((layer) => !ids.has(layer.nodeId ?? layer.id))
  return replaceLayers(doc, screen, [...rest, ...members, container])
}

export function unstack(doc: LayoutDoc, screen: ScreenId, stackId: string): LayoutDoc {
  const layers = doc.screens[screen].layers
  if (!layers.some((layer) => layer.id === stackId && layer.props.kind === 'stack')) throw new Error(`no stack ${stackId}`)
  const next = layers
    .filter((layer) => layer.id !== stackId)
    .map((layer) => (layer.groupId === stackId ? { ...layer, groupId: undefined } : layer))
  return replaceLayers(doc, screen, next)
}

export function reorderStack(doc: LayoutDoc, screen: ScreenId, stackId: string, order: readonly string[]): LayoutDoc {
  const children = stackChildren(doc, screen, stackId)
  if (order.length !== children.length) throw new Error(`${stackId} has ${children.length} children, not ${order.length}`)
  const byId = new Map(children.map((layer) => [layer.nodeId ?? layer.id, layer]))
  const next = doc.screens[screen].layers.map((layer) => {
    const index = order.indexOf(layer.nodeId ?? layer.id)
    if (layer.groupId !== stackId || index === -1) return layer
    return { ...layer, z: index + 1 }
  })
  if (order.some((id) => !byId.has(id))) throw new Error(`unknown stack child in ${stackId}`)
  return replaceLayers(doc, screen, next)
}

export function setStackState(doc: LayoutDoc, screen: ScreenId, stackId: string, patch: StackPatch): LayoutDoc {
  let found = false
  const next = doc.screens[screen].layers.map((layer) => {
    if (layer.id !== stackId || layer.props.kind !== 'stack') return layer
    found = true
    return { ...layer, props: { ...layer.props, ...patch } }
  })
  if (!found) throw new Error(`no stack ${stackId}`)
  return replaceLayers(doc, screen, next)
}
