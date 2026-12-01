import type { ReactNode } from 'react'

import type { PluginNode } from '../contracts/plugins'

/** One painter for plugin nodes, shared by the document surface and the shell preview. */
export function pluginTree(node: PluginNode, key = 0): ReactNode {
  switch (node.kind) {
    case 'text':
      return <span key={key} data-plugin-node="text" style={{ fontSize: node.role === 'display' ? 28 : node.role === 'eyebrow' ? 11 : 15 }}>{node.text}</span>
    case 'number':
      return <span key={key} data-plugin-node="number" style={{ fontSize: 28 }}>{`${node.value}${node.suffix ?? ''}`}</span>
    case 'image':
      return <span key={key} data-plugin-node="image" data-asset={node.assetId} style={{ display: 'block', minHeight: 40, backgroundImage: `url(${node.assetId})`, backgroundSize: 'cover' }} />
    case 'shape':
      return <span key={key} data-plugin-node="shape" data-shape={node.shape} style={{ display: 'block', height: node.shape === 'rule' ? 1 : 8, background: node.fill ?? 'currentColor' }} />
    case 'row':
    case 'column':
      return (
        <div key={key} data-plugin-node={node.kind} style={{ display: 'flex', flexDirection: node.kind === 'row' ? 'row' : 'column', gap: node.gap ?? 8 }}>
          {node.children.map((child, index) => pluginTree(child, index))}
        </div>
      )
  }
}
