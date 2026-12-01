/**
 * Plugins are local, block-only and untrusted. The host validates every node
 * returned over this RPC; a plugin never receives DOM, storage, actions or
 * network access.
 */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }
export type JsonObject = { [key: string]: JsonValue }

/** v1 has exactly one permission and no additive contribution kinds. */
export type PluginPermission = 'host-data'

export interface PluginManifest {
  v: 1
  id: string
  name: string
  version: string
  api: 1
  entry: string
  hash: string
  permissions: readonly PluginPermission[]
  contributes: { blocks?: readonly string[] }
  limits: {
    timeoutMs: number
    maxOutputBytes: number
    maxInstances: number
  }
}

export type PluginNode =
  | { kind: 'text'; text: string; role?: string }
  | { kind: 'number'; value: number; suffix?: string }
  | { kind: 'image'; assetId: string; fit?: 'cover' | 'contain' }
  | { kind: 'shape'; shape: 'rule' | 'rect' | 'dot' | 'badge'; fill?: string }
  | { kind: 'row' | 'column'; gap?: number; children: readonly PluginNode[] }

export type PluginRpcRequest =
  | { id: string; method: 'render'; params: { props: JsonObject; data?: JsonObject } }
  | { id: string; method: 'dispose' }

export type PluginRpcResponse =
  | { id: string; ok: true; node: PluginNode }
  | { id: string; ok: false; error: string }

export interface PluginHost {
  mount(manifest: PluginManifest, surface: 'cover' | 'main'): Promise<void>
  render(pluginId: string, props: JsonObject, data?: JsonObject): Promise<PluginNode>
  dispose(pluginId: string): void
}

export interface PluginInstall {
  manifest: PluginManifest
  enabled: boolean
  installedAt: number
}

export interface PluginValidation {
  ok: boolean
  errors: readonly string[]
}
