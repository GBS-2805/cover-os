#!/usr/bin/env bun
/**
 * Gate: the L2 plugin host and its manifest-declared permissions.
 *
 * The host must resolve `host-data` from the manifest — never from a plugin id
 * — refuse a data request from a plugin that did not declare it, and refuse
 * malformed output. Each refusal has a reason string that the shell renders.
 */
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'

import { PLUGIN_DEFINITIONS, pluginHost } from '../src/os/plugins/registry.ts'
import { createPluginHost, PLUGIN_LIMITS, validateManifest, validatePluginNode } from '../src/os/plugins/host.ts'
import { PluginDocumentSurface } from '../src/os/plugins/surface.tsx'

const errors = []
const passes = []
const check = (ok, message) => (ok ? passes.push(message) : errors.push(message))

for (const definition of PLUGIN_DEFINITIONS) {
  const result = validateManifest(definition.manifest)
  check(result.ok, `manifest ${definition.manifest.id} validates${result.ok ? '' : `: ${result.errors[0]}`}`)
}

const badPermission = structuredClone(PLUGIN_DEFINITIONS[0].manifest)
badPermission.permissions = ['read-everything']
check(!validateManifest(badPermission).ok && validateManifest(badPermission).errors.some((error) => error.includes('read-everything')), 'an undeclared permission is rejected by name')

const badHash = structuredClone(PLUGIN_DEFINITIONS[0].manifest)
badHash.hash = 'short'
check(!validateManifest(badHash).ok && validateManifest(badHash).errors.some((error) => error.startsWith('hash')), 'a malformed digest is rejected')

const granted = pluginHost.attempt('lumen.weather', { label: 'Weather' }, { tempC: 18 })
check(granted.ok && granted.node.children.some((child) => child.kind === 'text' && child.text === '18°'), 'a plugin holding host-data renders the data it asked for')

const refused = pluginHost.attempt('lumen.clock', { label: 'Clock' }, { tempC: 18 })
check(!refused.ok && refused.error === 'permission-denied: host-data', `a plugin without host-data is refused with the permission name: ${refused.error}`)

const noData = pluginHost.attempt('lumen.clock', { label: 'Clock' })
check(noData.ok, 'the same plugin still renders without data — the permission governs data, not existence')

check(pluginHost.attempt('lumen.missing', {})?.ok === false, 'an unknown plugin id is refused instead of guessed')
check(pluginHost.attempt('lumen.missing', {}).error === 'unknown-plugin', 'the unknown refusal names the reason')

let rejected = false
try {
  await pluginHost.render('lumen.clock', {}, { tempC: 18 })
} catch (error) {
  rejected = String(error.message).includes('permission-denied')
}
check(rejected, 'the async contract surface rejects with the same permission reason')

check(validatePluginNode({ kind: 'text', text: 'ok' }).ok, 'a valid plugin node passes validation')
check(!validatePluginNode({ kind: 'iframe', src: 'x' }).ok, 'an unknown node kind is refused')
let deep = { kind: 'text', text: 'x' }
for (let index = 0; index < PLUGIN_LIMITS.depth + 2; index += 1) deep = { kind: 'row', children: [deep] }
check(validatePluginNode(deep).error?.includes('nesting too deep'), 'deep nesting is refused with a reason')
const wide = { kind: 'row', children: Array.from({ length: PLUGIN_LIMITS.nodes + 5 }, () => ({ kind: 'text', text: 'x' })) }
check(validatePluginNode(wide).error?.startsWith('output-too-large'), 'oversize output is refused as output-too-large')

const tiny = createPluginHost({
  definitions: [
    {
      ...PLUGIN_DEFINITIONS[0],
      manifest: { ...PLUGIN_DEFINITIONS[0].manifest, limits: { timeoutMs: 200, maxOutputBytes: 256, maxInstances: 1 } },
      render: () => ({ kind: 'row', children: Array.from({ length: 20 }, (_, index) => ({ kind: 'text', text: `node-${index}` })) }),
    },
  ],
})
check(tiny.attempt('lumen.weather', {})?.error === 'output-too-large', 'a plugin exceeding its byte limit is refused')

const surfaceMarkup = renderToStaticMarkup(createElement(PluginDocumentSurface))
check(surfaceMarkup.includes('data-plugin-rendered="lumen.weather"'), 'the shell paints the granted plugin')
check(surfaceMarkup.includes('data-plugin-refusal="permission-denied: host-data"'), 'the shell paints the refusal, not an empty box')
check(surfaceMarkup.includes('18°'), 'the granted plugin output reaches the DOM')
check(!surfaceMarkup.includes('data-plugin-refusal="unknown-plugin"'), 'a known plugin is not refused as unknown')

if (errors.length) {
  console.error(`plugins gate failed (${errors.length}):`)
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}
console.log(`OK: ${passes.length} checks — manifests, host-data permission both ways, node validation, byte/depth limits, rendered refusals`)
