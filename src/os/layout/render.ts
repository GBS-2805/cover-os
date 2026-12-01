/**
 * L1: turn a LayoutDoc screen into the render tree the shell already knows.
 *
 * The renderer is deliberately pure: no React, no measurement, no theme. It is
 * the composition counterpart of `contracts/render.ts` and the one place that
 * decides how each layer kind becomes a node. Widget layers resolve through
 * the atlas corpus, with `widgetDefaults` kept for unknown ids.
 */
import type { Layer, LayoutDoc, ScreenId } from '../contracts/documents'
import type { RenderNode } from '../contracts/render'
import { resolveWidgetRef } from './atlas'

function layerNode(layer: Layer): RenderNode {
  const rect = layer.rect
  switch (layer.props.kind) {
    case 'text':
      return { kind: 'text', rect, text: layer.props.text, role: layer.props.role ?? 'body' }
    case 'shape':
      return { kind: 'shape', rect, shape: layer.props.shape, ...(layer.props.fill ? { fill: layer.props.fill } : {}) }
    case 'image':
      return {
        kind: 'image',
        rect,
        assetId: layer.props.assetId ?? 'wall-great-wave',
        fit: layer.props.fit ?? 'cover',
        ...(layer.props.treatment ? { treatment: layer.props.treatment } : {}),
      }
    case 'widget': {
      const widget = resolveWidgetRef(layer.props.widgetId, layer.props.size).doc
      return { kind: 'widget', rect, widget }
    }
    case 'apps':
      return { kind: 'apps', rect, page: layer.props.page }
    case 'native-widget':
      return { kind: 'native-widget', rect, hostId: layer.props.hostId }
    case 'dock':
    case 'gesture':
    case 'status':
      return { kind: 'shape', rect, shape: layer.id === 'gesture' ? 'dot' : 'rule' }
    case 'folder':
      return {
        kind: 'group',
        rect,
        children: [{ kind: 'text', rect, text: layer.props.folderId, role: 'caption' }],
      }
    case 'plugin':
      return {
        kind: 'plugin',
        rect,
        pluginId: layer.props.pluginId,
        props: layer.props.props,
        node: { kind: 'text', text: layer.props.fallback ?? layer.props.entry },
      }
    case 'stack':
      return { kind: 'group', rect, children: [] }
  }
}

/** Compose one screen. Layers are painted in z order, ties in array order. */
export function layoutScreenNode(doc: LayoutDoc, screen: ScreenId = 'home'): RenderNode {
  const composition = doc.screens[screen]
  const stackIds = new Set(composition.layers.filter((layer) => layer.props.kind === 'stack').map((layer) => layer.id))
  const nodeFor = (layer: Layer): RenderNode => {
    if (layer.props.kind !== 'stack') return layerNode(layer)
    return {
      kind: 'group',
      rect: layer.rect,
      stack: {
        id: layer.id,
        ...(layer.props.focus ? { focus: layer.props.focus } : {}),
        ...(layer.props.pinned ? { pinned: true } : {}),
        ...(layer.props.locked ? { locked: true } : {}),
      },
      children: composition.layers
        .filter((child) => child.groupId === layer.id)
        .sort((a, b) => a.z - b.z)
        .map(nodeFor),
    }
  }
  return {
    kind: 'group',
    rect: { x: 0, y: 0, w: 100, h: 100 },
    children: [...composition.layers]
      .sort((a, b) => a.z - b.z)
      .filter((layer) => !(layer.groupId && stackIds.has(layer.groupId)))
      .map(nodeFor),
  }
}

/** Node count, used by diagnostics and the gates to prove a document composed. */
export function countRenderNodes(node: RenderNode): number {
  if (node.kind !== 'group') return 1
  return 1 + node.children.reduce((total, child) => total + countRenderNodes(child), 0)
}

export function layoutNodeCount(doc: LayoutDoc, screen: ScreenId = 'home'): number {
  return countRenderNodes(layoutScreenNode(doc, screen))
}
