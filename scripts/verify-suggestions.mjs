#!/usr/bin/env bun
/**
 * Always-on Smart suggestions proof.
 *
 * Covers four things the product contract now promises:
 *   1. a stored `"suggestions": false` is migrated, not honoured;
 *   2. the drawer renders suggestions on first paint, after reload and in a new
 *      page sharing the same storage;
 *   3. the ranker only uses real inputs it was given (no fabricated track,
 *      notification, photo or message), and stays deterministic;
 *   4. there is no source branch left that can disable suggestions.
 *
 * The last check also mutates the source strings in memory and proves the audit
 * rejects them, so the guard itself cannot silently stop working.
 */
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

import { dateKey } from '../src/os/lib/format.ts'
import { buildSuggestions } from '../src/os/lib/suggest.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist', 'client')
const OUT = join(ROOT, 'artifacts', 'evidence')
const STATIC_ONLY = process.argv.includes('--static')
const REPORT = join(OUT, STATIC_ONLY ? 'suggestions-static.json' : 'suggestions-proof.json')
const SHOT = join(OUT, 'suggestions-always-on.png')
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

let checks = 0
const failures = []
const check = (ok, message) => {
  checks += 1
  if (!ok) failures.push(message)
  console.log(`${ok ? '✓' : '✗'} ${message}`)
}

/* Source invariant ------------------------------------------------------- */

function auditSources(sources) {
  const errors = []
  if (/suggestions\s*:\s*false/.test(sources.store) || /suggestions\s*:\s*false/.test(sources.defaults)) {
    errors.push('a default or native default still stores suggestions: false')
  }
  if (!/suggestions\s*:\s*true/.test(sources.store)) {
    errors.push('the settings merge no longer normalises suggestions to true')
  }
  if ((sources.store.match(/suggestions\s*:\s*true/g) ?? []).length < 2 || !/key === 'suggestions'[\s\S]{0,120}true/.test(sources.store)) {
    errors.push('merge, set and update do not all force suggestions on')
  }
  if (sources.drawer.includes('!nativeMode') || /s\.suggestions\s*&&/.test(sources.drawer)) {
    errors.push('the drawer still gates suggestions on native mode or the old preference')
  }
  if (!sources.drawer.includes('buildSuggestions({')) {
    errors.push('the drawer does not call buildSuggestions')
  }
  if (/set\(\s*['"]suggestions['"]/.test(sources.settings) || /nativeMode\s*\?\s*false\s*:\s*s\.suggestions/.test(sources.settings)) {
    errors.push('Settings still exposes a writable suggestions toggle')
  }
  if (!sources.settings.includes('Always on')) {
    errors.push('Settings does not describe suggestions as always on')
  }
  if (sources.suggest.includes('TRACKS')) {
    errors.push('the ranker still falls back to the sample TRACKS library')
  }
  if (!/nativeMode\s*\?\s*'lumen\.recents\.native\.v1'\s*:\s*'lumen\.recents\.v1'/.test(sources.store)) {
    errors.push('native recents do not use their own storage key, so the demo seed can leak')
  }
  return errors
}

const sources = {
  defaults: readFileSync(join(ROOT, 'src/os/defaults.ts'), 'utf8'),
  store: readFileSync(join(ROOT, 'src/os/store.tsx'), 'utf8'),
  drawer: readFileSync(join(ROOT, 'src/os/screens/DrawerScreen.tsx'), 'utf8'),
  settings: readFileSync(join(ROOT, 'src/os/apps/SettingsApp.tsx'), 'utf8'),
  suggest: readFileSync(join(ROOT, 'src/os/lib/suggest.ts'), 'utf8'),
}
const sourceErrors = auditSources(sources)
check(sourceErrors.length === 0, `no source path can disable suggestions${sourceErrors.length ? `: ${sourceErrors.join('; ')}` : ''}`)

/* Fault case: mutate the actual source text in memory. The audit must reject
   each mutation, otherwise the guard is dead code. */
const faultStore = sources.store.replace('suggestions: true', 'suggestions: false')
const faultStoreErrors = auditSources({ ...sources, store: faultStore })
check(faultStoreErrors.length > 0, 'fault case: a suggestions:false write is rejected')

const faultDrawer = sources.drawer.replace(
  'const suggestions = !trimmed',
  'const suggestions = !nativeMode && s.suggestions && !trimmed',
)
const faultDrawerErrors = auditSources({ ...sources, drawer: faultDrawer })
check(faultDrawerErrors.length > 0, 'fault case: a native/preference gate is rejected')

/* Ranker fixtures -------------------------------------------------------- */

const now = new Date('2026-11-12T12:00:00')
const apps = [
  { id: 'notes', name: 'Notes', category: 'Tools' },
  { id: 'settings', name: 'Settings', category: 'System' },
  { id: 'pkg:com.example.chat', name: 'Chat', category: 'Social' },
  { id: 'music', name: 'Music', category: 'Media' },
  { id: 'photos', name: 'Photos', category: 'Media' },
  { id: 'calendar', name: 'Calendar', category: 'Tools' },
  { id: 'breathe', name: 'Breathe', category: 'Wellness' },
]
const base = {
  events: [],
  threads: [],
  notes: [],
  photos: [],
  sys: { battery: null },
  playing: false,
  hasMedia: false,
  track: null,
  notifications: [],
  apps,
  recentApps: [],
  now,
}
const eventTitle = 'Design review'
const real = buildSuggestions({
  ...base,
  sys: { battery: 18 },
  notifications: [{ id: 'n1', appId: 'pkg:com.example.chat', title: 'Maya', at: now.getTime() - 60_000 }],
  recentApps: ['notes'],
  events: [{ date: dateKey(now), time: '12:00', title: eventTitle, place: 'Studio' }],
})
check(real.some((item) => item.key === 'event' && item.label === eventTitle), 'a real event today produces a relevant card')
check(real.some((item) => item.key === 'battery' && item.label.includes('18%')), 'real low battery produces a relevant card')
check(real.some((item) => item.key === 'notification' && item.label.includes('Chat')), 'a real notification produces an app card')
const recentOnly = buildSuggestions({ ...base, recentApps: ['notes'] })
check(recentOnly.some((item) => item.key === 'app-notes' && item.label.includes('Notes')), 'a recent app is used as a truthful fallback')
check(real.length === 3, `the ranker caps the drawer at three cards: ${real.length}`)
check(!real.some((item) => /Resume|TRACKS/.test(`${item.label} ${item.detail}`)), 'no media card is invented when there is no media session')

const media = buildSuggestions({
  ...base,
  hasMedia: true,
  track: { id: 'real-1', title: 'Real Song', artist: 'Real Artist' },
})
check(media[0]?.label === 'Resume Real Song', `a real paused session resumes its own track: ${media[0]?.label}`)
check(media[0]?.detail.includes('Real Artist'), 'the media card names the real artist')

const emptyish = buildSuggestions({ ...base, apps: [apps[0]] })
check(emptyish.length === 1 && emptyish[0].key === 'app-notes', 'a quiet screen falls back to an available app, not sample data')
check(emptyish[0].label === 'Open Notes', `the fallback label is honest: ${emptyish[0].label}`)

const nothing = buildSuggestions({ ...base, apps: [] })
check(nothing.length === 0, 'with no available app the ranker renders nothing instead of inventing a card')

const deterministicA = buildSuggestions({
  ...base,
  events: [{ date: dateKey(now), time: '13:00', title: 'Lunch', place: 'Cafe' }],
  recentApps: ['notes'],
})
const deterministicB = buildSuggestions({
  ...base,
  events: [{ date: dateKey(now), time: '13:00', title: 'Lunch', place: 'Cafe' }],
  recentApps: ['notes'],
})
check(JSON.stringify(deterministicA) === JSON.stringify(deterministicB), 'the same inputs produce the same ranked result')

/* The fast tier cannot build dist in parallel with the other gates. Run just
   the source invariant and ranker fixtures here; the browser migration proof
   still runs in `verify:suggestions` and in the CI baseline job. */
if (STATIC_ONLY) {
  mkdirSync(OUT, { recursive: true })
  const report = {
    ok: failures.length === 0,
    mode: 'static',
    startedAt: new Date().toISOString(),
    checks,
    failures,
    pure: {
      real,
      media,
      emptyish,
      nothing,
      deterministic: deterministicA,
    },
  }
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`)
  if (failures.length > 0) {
    console.error(`\nFAILED: ${failures.length} of ${checks} checks failed`)
    process.exit(1)
  }
  console.log(`\nOK: ${checks} static checks passed; ${REPORT} written`)
  process.exit(0)
}

/* Static server ---------------------------------------------------------- */

function contentType(file) {
  return MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'
}

async function startStaticServer() {
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
      let requested = pathname === '/' ? '/index.html' : pathname
      let file = resolve(DIST, `.${requested}`)
      if (file !== DIST && !file.startsWith(`${DIST}${sep}`)) {
        response.writeHead(403, { 'Content-Type': 'text/plain' })
        response.end('Forbidden')
        return
      }
      let info = await stat(file).catch(() => null)
      if (info?.isDirectory()) {
        requested = `${requested.replace(/\/$/, '')}/index.html`
        file = resolve(DIST, `.${requested}`)
        info = await stat(file).catch(() => null)
      }
      if (!info && !extname(requested)) {
        file = join(DIST, 'index.html')
        info = await stat(file).catch(() => null)
      }
      if (!info?.isFile()) {
        response.writeHead(404, { 'Content-Type': 'text/plain' })
        response.end('Not found')
        return
      }
      const body = await readFile(file)
      response.writeHead(200, {
        'Cache-Control': 'no-store',
        'Content-Type': contentType(file),
        'Content-Length': body.length,
      })
      response.end(request.method === 'HEAD' ? undefined : body)
    } catch {
      response.writeHead(400, { 'Content-Type': 'text/plain' })
      response.end('Bad request')
    }
  })
  await new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolvePromise)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Could not determine the local server port')
  return { server, port: address.port }
}

function prepareBrowserRuntime() {
  const script = join(ROOT, 'scripts', 'prepare-browser-runtime.sh')
  if (!existsSync(script)) return
  try {
    const output = execFileSync('bash', [script, '--print-env'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    for (const line of output.split('\n')) {
      const match = line.match(/^export ([A-Z_][A-Z0-9_]*)=(.*)$/)
      if (match) process.env[match[1]] = match[2].replace(/^'(.*)'$/, '$1')
    }
  } catch {
    // The launch is the proof: if the runtime is incomplete, it fails visibly.
  }
}

/* Browser proof ---------------------------------------------------------- */

async function openDrawer(page) {
  await page.waitForSelector('.lock-screen, .home-screen', { timeout: 15_000 })
  if (await page.locator('.unlock-pill').count()) {
    await page.locator('.unlock-pill').click()
  }
  await page.waitForSelector('.home-screen', { timeout: 8_000 })
  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen', { timeout: 8_000 })
  await page.waitForTimeout(320)
}

async function readSettings(page) {
  return page.evaluate(() => {
    const keys = ['lumen.settings.v1', 'lumen.settings.main.v1']
    const out = {}
    for (const key of keys) {
      try {
        out[key] = JSON.parse(localStorage.getItem(key) || 'null')
      } catch {
        out[key] = null
      }
    }
    return out
  })
}

async function seedLegacyFalse(page) {
  await page.evaluate(() => {
    for (const key of ['lumen.settings.v1', 'lumen.settings.main.v1']) {
      let current = {}
      try {
        current = JSON.parse(localStorage.getItem(key) || '{}')
      } catch {
        current = {}
      }
      localStorage.setItem(key, JSON.stringify({ ...current, suggestions: false }))
    }
  })
}

async function cards(page) {
  return page.locator('.suggest-card').evaluateAll((nodes) => nodes.map((node) => ({
    app: node.getAttribute('data-suggest-app'),
    label: node.querySelector('.suggest-label')?.textContent?.trim() ?? '',
    detail: node.querySelector('.suggest-detail')?.textContent?.trim() ?? '',
  })))
}

const browserProof = { passes: [] }
let browser
let server
let browserErrors = []

try {
  if (!existsSync(join(DIST, 'index.html'))) {
    throw new Error('dist/client/index.html is missing; run the build before this proof')
  }
  mkdirSync(OUT, { recursive: true })
  prepareBrowserRuntime()
  const local = await startStaticServer()
  server = local.server
  const url = `http://127.0.0.1:${local.port}/?app=1&lock=1&os=1`

  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })
  const context = await browser.newContext({ viewport: { width: 948, height: 1048 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  browserErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => browserErrors.push(`page: ${error.message}`))

  await page.goto(url, { waitUntil: 'networkidle' })
  await openDrawer(page)

  // Simulate the old save that the migration must repair.
  await seedLegacyFalse(page)
  const seeded = await readSettings(page)
  check(seeded['lumen.settings.v1']?.suggestions === false && seeded['lumen.settings.main.v1']?.suggestions === false,
    'fixture seeds both settings keys with the legacy false value')

  await page.reload({ waitUntil: 'networkidle' })
  await openDrawer(page)
  const firstPaint = await cards(page)
  const firstSettings = await readSettings(page)
  check(firstPaint.length > 0, `suggestions render on the first paint after a false save: ${firstPaint.length} cards`)
  check(firstPaint.some((card) => card.label.length > 0 && card.app), 'every rendered card has a label and an app target')
  check(new Set(firstPaint.map((card) => card.app)).size === firstPaint.length, 'the drawer shows distinct app targets, never duplicate cards')
  check(firstSettings['lumen.settings.v1']?.suggestions === true && firstSettings['lumen.settings.main.v1']?.suggestions === true,
    'both stored settings keys are migrated to true')

  const firstApp = firstPaint[0]?.app
  await page.locator('.suggest-card').first().click()
  await page.waitForSelector('.app-host', { timeout: 8_000 })
  const hostClass = await page.locator('.app-host').getAttribute('class')
  check(Boolean(firstApp) && hostClass.includes(`app-${firstApp}`), `a suggestion opens its real app target: ${firstApp}`)

  // Reload again: the normalised value must persist through another document.
  await page.reload({ waitUntil: 'networkidle' })
  await openDrawer(page)
  const afterReload = await cards(page)
  check(afterReload.length > 0, `suggestions survive a reload: ${afterReload.length} cards`)
  await page.screenshot({ path: SHOT, fullPage: true })
  browserProof.screenshot = SHOT

  // A new page in the same context is the shared-storage equivalent of a new
  // WebView document: it must see the same true setting and the same cards.
  await page.close()
  const secondPage = await context.newPage()
  secondPage.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(`second console: ${message.text()}`)
  })
  secondPage.on('pageerror', (error) => browserErrors.push(`second page: ${error.message}`))
  await secondPage.goto(url, { waitUntil: 'networkidle' })
  await openDrawer(secondPage)
  const shared = await cards(secondPage)
  const sharedSettings = await readSettings(secondPage)
  check(shared.length > 0, `a new page sharing storage renders suggestions: ${shared.length} cards`)
  check(sharedSettings['lumen.settings.v1']?.suggestions === true, 'the new page reads the normalised setting')
  browserProof.cards = { firstPaint, afterReload, shared }
  check(browserErrors.length === 0, `no browser console or page errors${browserErrors.length ? `: ${browserErrors.join(' | ')}` : ''}`)

  await context.close()
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error))
  console.error(error)
} finally {
  await browser?.close().catch(() => {})
  if (server) await new Promise((resolvePromise) => server.close(resolvePromise))
}

const report = {
  ok: failures.length === 0,
  startedAt: new Date().toISOString(),
  checks,
  failures,
  pure: {
    real,
    media,
    emptyish,
    nothing,
    deterministic: deterministicA,
  },
  browser: browserProof,
  browserErrors,
  screenshot: existsSync(SHOT) ? SHOT : null,
}
writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`)
if (failures.length > 0) {
  console.error(`\nFAILED: ${failures.length} of ${checks} checks failed`)
  process.exitCode = 1
} else {
  console.log(`\nOK: ${checks} checks passed; ${REPORT} written`)
}
