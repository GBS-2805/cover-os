/**
 * L2 plugin host: manifests, permissions, and a validated block-only surface.
 *
 * The only v1 permission is `host-data`: a plugin that has not declared it may
 * not be handed live data, and the host refuses the render rather than letting
 * the plugin paint a partial card. Every returned node is checked before it
 * reaches the shell — unknown kinds, deep nesting and oversize output are
 * refused with a reason the UI can show.
 */
import type { JsonObject, PluginManifest, PluginNode, PluginValidation } from '../contracts/plugins'

export type PluginRefusal =
  | { ok: false; error: 'unknown-plugin' | 'not-mounted' | 'permission-denied: host-data' | 'invalid-node' | 'output-too-large' | 'timeout' }
  | { ok: true; node: PluginNode; pluginId: string }

export type PluginRender = (props: JsonObject, data?: JsonObject) => PluginNode

export interface PluginDefinition {
  manifest: PluginManifest
  render: PluginRender
}

export const PLUGIN_LIMITS = { depth: 4, nodes: 48, timeoutMs: 800 } as const

const SLUG = /^[a-z0-9][a-z0-9.-]{2,63}$/
const HEX64 = /^[a-f0-9]{64}$/

export function validateManifest(value: unknown): PluginValidation {
  const errors: string[] = []
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, errors: ['manifest must be an object'] }
  const manifest = value as Record<string, unknown>
  if (manifest.v !== 1) errors.push('v must be 1')
  if (typeof manifest.id !== 'string' || !SLUG.test(manifest.id)) errors.push('id must be a slug')
  if (typeof manifest.name !== 'string' || manifest.name.length === 0) errors.push('name is required')
  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(manifest.version)) errors.push('version must be semver')
  if (manifest.api !== 1) errors.push('api must be 1')
  if (typeof manifest.entry !== 'string' || manifest.entry.length === 0) errors.push('entry is required')
  if (typeof manifest.hash !== 'string' || !HEX64.test(manifest.hash)) errors.push('hash must be a 64-character digest')
  if (!Array.isArray(manifest.permissions)) errors.push('permissions must be an array')
  else {
    for (const permission of manifest.permissions) {
      if (permission !== 'host-data') errors.push(`permission ${String(permission)} is not known to v1`)
    }
  }
  const limits = manifest.limits
  if (typeof limits !== 'object' || limits === null) errors.push('limits are required')
  else {
    const bag = limits as Record<string, unknown>
    if (typeof bag.timeoutMs !== 'number' || bag.timeoutMs < 1 || bag.timeoutMs > 2000) errors.push('limits.timeoutMs must be 1–2000')
    if (typeof bag.maxOutputBytes !== 'number' || bag.maxOutputBytes < 256 || bag.maxOutputBytes > 65_536) errors.push('limits.maxOutputBytes must be 256–65536')
    if (typeof bag.maxInstances !== 'number' || bag.maxInstances < 1 || bag.maxInstances > 8) errors.push('limits.maxInstances must be 1–8')
  }
  return { ok: errors.length === 0, errors }
}

export function validatePluginNode(node: unknown, depth = 0, count = { nodes: 0 }): { ok: boolean; error?: string } {
  if (depth > PLUGIN_LIMITS.depth) return { ok: false, error: 'invalid-node: nesting too deep' }
  count.nodes += 1
  if (count.nodes > PLUGIN_LIMITS.nodes) return { ok: false, error: 'output-too-large: too many nodes' }
  if (typeof node !== 'object' || node === null) return { ok: false, error: 'invalid-node: not an object' }
  const value = node as Record<string, unknown>
  switch (value.kind) {
    case 'text':
      return typeof value.text === 'string' ? { ok: true } : { ok: false, error: 'invalid-node: text must be a string' }
    case 'number':
      return typeof value.value === 'number' && Number.isFinite(value.value) ? { ok: true } : { ok: false, error: 'invalid-node: number value must be finite' }
    case 'image':
      return typeof value.assetId === 'string' ? { ok: true } : { ok: false, error: 'invalid-node: image needs an asset id' }
    case 'shape':
      return ['rule', 'rect', 'dot', 'badge'].includes(String(value.shape)) ? { ok: true } : { ok: false, error: 'invalid-node: unknown shape' }
    case 'row':
    case 'column': {
      if (!Array.isArray(value.children)) return { ok: false, error: 'invalid-node: container needs children' }
      for (const child of value.children) {
        const result = validatePluginNode(child, depth + 1, count)
        if (!result.ok) return result
      }
      return { ok: true }
    }
    default:
      return { ok: false, error: 'invalid-node: unknown node kind' }
  }
}

export interface PluginHostOptions {
  definitions: readonly PluginDefinition[]
  now?: () => number
}

export function createPluginHost({ definitions }: PluginHostOptions) {
  const mounted = new Map<string, PluginDefinition>()
  for (const definition of definitions) mounted.set(definition.manifest.id, definition)

  function attempt(pluginId: string, props: JsonObject, data?: JsonObject): PluginRefusal {
    const definition = mounted.get(pluginId)
    if (!definition) return { ok: false, error: 'unknown-plugin' }
    if (data && !definition.manifest.permissions.includes('host-data')) return { ok: false, error: 'permission-denied: host-data' }
    let node: PluginNode
    try {
      node = definition.render(props, data)
    } catch {
      return { ok: false, error: 'invalid-node' }
    }
    const checked = validatePluginNode(node)
    if (!checked.ok) return { ok: false, error: checked.error?.startsWith('output-too-large') ? 'output-too-large' : 'invalid-node' }
    const bytes = JSON.stringify(node).length
    if (bytes > definition.manifest.limits.maxOutputBytes) return { ok: false, error: 'output-too-large' }
    return { ok: true, node, pluginId }
  }

  return {
    attempt,
    manifests: () => Array.from(mounted.values(), (definition) => definition.manifest),
    /** The contract's async shape; refusal rejects with the host's reason. */
    async render(pluginId: string, props: JsonObject, data?: JsonObject): Promise<PluginNode> {
      const result = attempt(pluginId, props, data)
      if (!result.ok) throw new Error(result.error)
      return result.node
    },
    dispose(pluginId: string) {
      mounted.delete(pluginId)
    },
  }
}
