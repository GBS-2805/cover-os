/**
 * L2 built-in plugins and the host the shell uses.
 *
 * Permissions come from each manifest, never from the plugin id: `lumen.weather`
 * declares `host-data` and may read the snapshot, `lumen.clock` does not and is
 * refused the moment it asks for data.
 */
import type { JsonObject, PluginManifest } from '../contracts/plugins'
import { createPluginHost } from './host'

const weather: PluginManifest = {
  v: 1,
  id: 'lumen.weather',
  name: 'Weather strip',
  version: '1.0.0',
  api: 1,
  entry: 'weather.js',
  hash: 'a'.repeat(64),
  permissions: ['host-data'],
  contributes: { blocks: ['weather-strip'] },
  limits: { timeoutMs: 400, maxOutputBytes: 4096, maxInstances: 2 },
}

const clock: PluginManifest = {
  v: 1,
  id: 'lumen.clock',
  name: 'Clock strip',
  version: '1.0.0',
  api: 1,
  entry: 'clock.js',
  hash: 'b'.repeat(64),
  permissions: [],
  contributes: { blocks: ['clock-strip'] },
  limits: { timeoutMs: 400, maxOutputBytes: 4096, maxInstances: 2 },
}

export const PLUGIN_DEFINITIONS = [
  {
    manifest: weather,
    render: (props: JsonObject, data?: JsonObject) => ({
      kind: 'row' as const,
      gap: 8,
      children: [
        { kind: 'text' as const, text: String(props.label ?? 'Weather'), role: 'eyebrow' },
        { kind: 'text' as const, text: `${String(data?.tempC ?? '—')}°`, role: 'display' },
      ],
    }),
  },
  {
    manifest: clock,
    render: (props: JsonObject) => ({ kind: 'text' as const, text: String(props.label ?? 'Clock'), role: 'eyebrow' }),
  },
]

export const pluginHost = createPluginHost({ definitions: PLUGIN_DEFINITIONS })
