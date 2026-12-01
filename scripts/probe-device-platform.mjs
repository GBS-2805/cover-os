#!/usr/bin/env bun
/**
 * Device proof: run the platform probes on a connected Android device's WebView
 * and write artifacts/platform-report.json for scripts/verify-platform.mjs.
 *
 * Nothing is inferred. Every `supported` value is the device WebView evaluating
 * the probe expression itself; the device model, Android release and WebView
 * version are read from the phone. If any step is missing the script exits 1
 * and writes no report, so a stale or hand-written file cannot pass the gate.
 *
 * WebView DevTools is only exposed by a debuggable build (MainActivity enables
 * it when FLAG_DEBUGGABLE is set), so install the debug APK described in
 * docs/flip7-device-run.md, launch Lumen, and keep it in the foreground.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { FEATURES } from './platform-features.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REPORT = resolve(ROOT, 'artifacts/platform-report.json')
const APP = 'os.lumen.cover'

function fail(message) {
  console.error(`device probe: ${message}`)
  process.exit(1)
}

function adb(args, { allowFail = false } = {}) {
  try {
    return execFileSync('adb', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch (error) {
    if (allowFail) return ''
    const stderr = error?.stderr?.toString().trim()
    fail(`adb ${args.join(' ')} failed: ${stderr || error?.message || String(error)}`)
  }
}

if (typeof WebSocket !== 'function') {
  fail('this probe needs Bun or Node 22+ (global WebSocket)')
}

if (!adb(['version'], { allowFail: true }).includes('Android Debug Bridge')) {
  fail('adb is not installed or not on PATH; install Android platform-tools and run adb devices')
}

const lines = adb(['devices']).split('\n').slice(1).map((line) => line.trim()).filter(Boolean)
const ready = lines.filter((line) => line.endsWith('\tdevice')).map((line) => line.split('\t')[0])
if (ready.length !== 1) {
  fail(`need exactly one device in "device" state, found ${ready.length}: ${lines.join('; ') || 'none'}`)
}
const serial = ready[0]
const shell = (...args) => adb(['-s', serial, 'shell', ...args])

const model = shell('getprop', 'ro.product.model')
const android = shell('getprop', 'ro.build.version.release')
if (!model) fail('could not read ro.product.model from the device')
if (!/flip|sm-f7/i.test(model)) {
  console.warn(`device probe: warning: ${model} does not look like a Galaxy Z Flip 7; the report will name it as-is`)
}

const pid = shell('pidof', APP, { allowFail: true })
if (!pid) fail(`${APP} is not running; launch it with: adb shell am start -n ${APP}/.MainActivity`)

const unixSockets = shell('cat', '/proc/net/unix', { allowFail: true })
const socketName = `webview_devtools_remote_${pid}`
if (!unixSockets.includes(socketName)) {
  fail(`no WebView devtools socket for ${APP} (pid ${pid}); the installed build is not debuggable — install the debug APK from docs/flip7-device-run.md`)
}
const port = Number(adb(['-s', serial, 'forward', 'tcp:0', `localabstract:${socketName}`]).trim())
if (!Number.isInteger(port) || port <= 0) fail('adb forward did not report a port for the WebView socket')

const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json())
const target = targets.find((entry) => entry.type === 'page' && /index\.html/.test(entry.url))
  ?? targets.find((entry) => entry.type === 'page')
if (!target) fail('the WebView exposes no page target; bring Lumen to the foreground and retry')

function webviewVersion() {
  const dump = shell('dumpsys', 'webviewupdate', { allowFail: true })
  const current = dump.match(/Current WebView package[^:]*:\s*\(([^,]+),\s*([^)]+)\)/)
  if (current) return `${current[1].trim()} ${current[2].trim()}`
  for (const pkg of ['com.google.android.webview', 'com.android.webview']) {
    const version = shell('pm', 'dump', pkg, { allowFail: true }).match(/versionName=(\S+)/)
    if (version) return `${pkg} ${version[1]}`
  }
  return ''
}
const webview = webviewVersion()
if (!webview) fail('could not read the system WebView package/version from the device')

const expression = `JSON.stringify({${FEATURES.map((feature) => `${JSON.stringify(feature.id)}: Boolean((${feature.detect.toString()})())`).join(',')}})`
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolveOpen, rejectOpen) => {
  socket.addEventListener('open', resolveOpen, { once: true })
  socket.addEventListener('error', () => rejectOpen(new Error('WebSocket connection to the WebView failed')), { once: true })
})
const measured = await new Promise((resolveResult, rejectResult) => {
  const timer = setTimeout(() => rejectResult(new Error('Runtime.evaluate timed out after 15 s')), 15000)
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.id !== 1) return
    clearTimeout(timer)
    if (message.error) rejectResult(new Error(message.error.message))
    else if (message.result?.exceptionDetails) rejectResult(new Error(message.result.exceptionDetails.text ?? 'probe threw'))
    else resolveResult(message.result?.result?.value)
  })
  socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }))
})
socket.close()
if (typeof measured !== 'string') fail('the WebView returned no probe result')

const results = JSON.parse(measured)
for (const feature of FEATURES) {
  if (typeof results[feature.id] !== 'boolean') fail(`the WebView returned no boolean for ${feature.id}`)
}

const report = {
  device: `${model} (Android ${android})`,
  webview,
  serial,
  capturedAt: new Date().toISOString(),
  features: Object.fromEntries(FEATURES.map((feature) => [feature.id, { supported: results[feature.id] }])),
}
mkdirSync(dirname(REPORT), { recursive: true })
writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`)

console.log(`wrote ${REPORT}`)
console.log(`  device:  ${report.device}`)
console.log(`  webview: ${report.webview}`)
for (const feature of FEATURES) {
  console.log(`  ${results[feature.id] ? 'yes' : ' no'} ${feature.id}${results[feature.id] ? '' : `  -> fallback: ${feature.fallback}`}`)
}
console.log('now run: bun run verify:platform:device')
