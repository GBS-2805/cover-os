/**
 * The shell's plugin preview: two layers request live data; only the manifest
 * that declares `host-data` paints values, the other shows the host's refusal.
 */
import { pluginHost } from './registry'
import { pluginTree } from './paint'

function attempt(pluginId: string, label: string) {
  const result = pluginHost.attempt(pluginId, { label, data: true }, { tempC: 18 })
  if (!result.ok) {
    return (
      <div data-plugin-refusal={result.error} style={{ padding: 8, border: '1px dashed currentColor', borderRadius: 10, fontSize: 12 }}>
        {result.error}
      </div>
    )
  }
  return (
    <div data-plugin-rendered={pluginId} style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
      {pluginTree(result.node)}
    </div>
  )
}

export function PluginDocumentSurface() {
  return (
    <div data-plugin-surface style={{ display: 'grid', gap: 8 }}>
      {attempt('lumen.weather', 'Weather')}
      {attempt('lumen.clock', 'Clock')}
    </div>
  )
}
