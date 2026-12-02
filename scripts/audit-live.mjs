#!/usr/bin/env bun
/**
 * Live-site audit: the production URL is the app, not a stale handoff redirect.
 *
 * It checks anonymously:
 *   - app root HTML, JS and CSS;
 *   - the assets a deep SPA route references, resolved against that route the way a browser
 *     resolves them, so a relative link that 404s on `/settings/appearance` cannot pass;
 *   - the served CSP still naming the two origins the platform's analytics beacon needs;
 *   - the expanded Studio control markers in the served JS;
 *   - the preserved handoff page, its images and the signed APK/record;
 *   - that the handoff names the current version and the live app root.
 *
 * Run after every deploy:
 *   bun run audit:live
 * Add --with-browser to assert that /studio renders the full editor.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const publish = JSON.parse(readFileSync(resolve(ROOT, 'site.publish.json'), 'utf8'))
/* `live` is the environment the handoff links and the one audited here, so the two cannot disagree. */
const liveEnvironment = publish.live === 'production' ? 'production' : 'preview'
const base = String(publish.environments?.[liveEnvironment] ?? '').replace(/\/+$/, '')
if (!base.startsWith('https://')) {
  console.error(`audit:live: site.publish.json has no https ${liveEnvironment} URL`)
  process.exit(1)
}

const version = JSON.parse(readFileSync(resolve(ROOT, 'version.json'), 'utf8'))
const record = JSON.parse(
  readFileSync(resolve(ROOT, 'artifacts', `LumenOS-${version.versionName}.release.json`), 'utf8'),
)
const browser = JSON.parse(
  readFileSync(resolve(ROOT, 'artifacts', 'evidence', 'browser-verification.json'), 'utf8'),
)
const checks = []
const problems = []
const withBrowser = process.argv.includes('--with-browser')

function check(ok, message) {
  checks.push({ ok, message })
  if (!ok) problems.push(message)
}

function tagged(url) {
  const parsed = new URL(url)
  parsed.searchParams.set('audit', String(Date.now()))
  return parsed.toString()
}

async function get(url, expectedType) {
  const response = await fetch(tagged(url), {
    redirect: 'follow',
    headers: { 'user-agent': 'Lumen-live-audit/1.0', accept: '*/*' },
    signal: AbortSignal.timeout(30_000),
  })
  const type = (response.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase()
  const body = await response.text()
  check(response.status === 200, `${url} returned HTTP ${response.status}`)
  if (expectedType) {
    check(type === expectedType, `${url} content-type ${type || '(missing)'}, expected ${expectedType}`)
  }
  check(response.url.startsWith(base), `${url} redirected away from ${base}`)
  return { response, type, body }
}

function assetPaths(html) {
  return [...new Set(
    [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)]
      .map((match) => match[1])
      .filter((path) => !path.startsWith('data:')),
  )]
}

/* A relative asset link resolves against the document that carried it, not against the origin: the
   root-relative rewrite that keeps `/studio` working is exactly what must be checked here. */
function assetUrl(path, documentUrl) {
  return new URL(path, documentUrl).toString()
}

/* The host injects Cloudflare Web Analytics into every page; its beacon only loads while the policy
   names these two origins. Dropping either is a live console error, so the audit fails on it. */
const REQUIRED_CSP_SOURCES = [
  ['script-src', 'https://static.cloudflareinsights.com'],
  ['connect-src', 'https://cloudflareinsights.com'],
]

function cspSources(csp, directive) {
  const match = new RegExp(`(?:^|;)\\s*${directive}\\s+([^;]+)`, 'i').exec(csp)
  return match ? match[1].trim().split(/\s+/) : []
}

console.log(`audit:live: ${base} · Lumen ${version.versionName}`)

const root = await get(`${base}/`, 'text/html')
check(root.body.includes('<div id="root"></div>'), 'app root does not contain the React root')
check(root.body.includes('Lumen OS'), 'app root does not name Lumen OS')

const servedCsp = root.response.headers.get('content-security-policy') ?? ''
for (const [directive, origin] of REQUIRED_CSP_SOURCES) {
  check(
    cspSources(servedCsp, directive).includes(origin),
    `served content-security-policy ${directive} no longer names ${origin}; the platform beacon needs it`,
  )
}

/* This build, not merely some app on the origin: the entry script the origin serves is the one
   dist/site ships, so a handoff link to an older deployment fails here instead of silently passing. */
const localIndex = resolve(ROOT, 'dist', 'site', 'index.html')
if (!existsSync(localIndex)) {
  problems.push('dist/site/index.html is missing; run deploy:prepare before auditing')
} else {
  const entryOf = (html) => (html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/) ?? [])[0]
  const shipped = entryOf(readFileSync(localIndex, 'utf8'))
  const served = entryOf(root.body)
  check(
    Boolean(shipped) && shipped === served,
    `live app is not this build: served entry ${served ?? '(none)'}, dist/site ships ${shipped ?? '(none)'}`,
  )
}
for (const path of assetPaths(root.body)) {
  const absolute = assetUrl(path, `${base}/`)
  const expected = absolute.endsWith('.css') ? 'text/css' : 'text/javascript'
  await get(absolute, expected)
}

for (const route of ['/settings/appearance', '/studio']) {
  const deep = await get(`${base}${route}`, 'text/html')
  check(deep.body.includes('<div id="root"></div>'), `${route} did not return the app HTML`)
  for (const path of assetPaths(deep.body)) {
    const absolute = assetUrl(path, `${base}${route}`)
    const expected = absolute.endsWith('.css') ? 'text/css' : 'text/javascript'
    await get(absolute, expected)
  }
}

const jsPath = assetPaths(root.body).find((path) => path.endsWith('.js'))
if (!jsPath) {
  problems.push('app root exposes no JavaScript asset')
} else {
  const js = await get(new URL(jsPath, `${base}/`).toString(), 'text/javascript')
  for (const marker of ['Canvas and ink', 'Measured steps', 'Baseline step', 'Advanced Studio']) {
    check(js.body.includes(marker), `served app JS is missing Studio marker: ${marker}`)
  }
}

const handoff = await get(`${base}/handoff/`, 'text/html')
check(handoff.body.includes('Lumen OS — build handoff'), 'handoff page title is missing')
check(handoff.body.includes(version.versionName), `handoff does not name version ${version.versionName}`)
check(handoff.body.includes(String(record.bytes.toLocaleString('en-US'))), 'handoff does not name the current APK size')
check(handoff.body.includes(record.sha256), 'handoff does not name the current APK SHA-256')
check(handoff.body.includes(`${base}/`), 'handoff does not link to the live app root')
check(handoff.body.includes(`${base}/studio`), 'handoff does not link to the direct Studio route')
check(
  !/https:\/\/site-[a-f0-9]+\.freebuff\.page/i.test(handoff.body),
  'handoff links a platform site URL, which may name a deleted site',
)
check(handoff.body.includes('Canvas and ink'), 'handoff does not describe the expanded Studio controls')
check(
  handoff.body.includes(`${browser.checks} browser checks`),
  `handoff does not name the current browser check count (${browser.checks})`,
)

await get(`${base}/handoff/shots/editorial-home.webp`, 'image/webp')
await get(`${base}/artifacts/evidence/`, 'text/html')
await get(`${base}/artifacts/${record.name}`, 'application/vnd.android.package-archive')

const apk = await fetch(tagged(`${base}/artifacts/${record.name}`), {
  redirect: 'follow',
  signal: AbortSignal.timeout(30_000),
})
const apkBytes = Buffer.from(await apk.arrayBuffer())
check(apk.status === 200, `APK returned HTTP ${apk.status}`)
check(apkBytes.length === record.bytes, `APK length ${apkBytes.length}, record says ${record.bytes}`)

if (withBrowser) {
  let browser
  try {
    const { chromium } = await import('playwright')
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] })
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    await page.goto(new URL('/studio', base).toString(), {
      waitUntil: 'domcontentloaded',
      timeout: 45_000,
    })
    await page.waitForSelector('[data-studio-page]', { timeout: 20_000 })
    const state = await page.evaluate(() => {
      const root = document.querySelector('[data-studio-page]')
      return {
        heading: root?.querySelector('h1, h2')?.textContent?.trim() ?? '',
        categories: [...new Set([...document.querySelectorAll('nav.studio-modes button')].map((button) => button.getAttribute('data-studio-mode-tab') ?? button.innerText?.trim() ?? ''))],
        body: document.body.innerText,
      }
    })
    check(state.heading.includes('Studio'), `direct /studio heading is ${JSON.stringify(state.heading)}`)
    check(state.categories.includes('look'), 'direct /studio is missing the Look category')
    check(state.categories.includes('type'), 'direct /studio is missing the Type category')
    check(state.categories.includes('form'), 'direct /studio is missing the Form category')
    check(state.body.includes('CANVAS AND INK'), 'direct /studio did not render the Canvas and ink controls')
    check(pageErrors.length === 0, `direct /studio raised page errors: ${pageErrors.join(' | ')}`)
  } catch (error) {
    check(false, `direct /studio browser check failed: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    await browser?.close()
  }
}

for (const item of checks) {
  if (!item.ok) console.log(`  ✗ ${item.message}`)
}
if (problems.length > 0) {
  console.error(`audit:live: FAILED (${problems.length} problem${problems.length === 1 ? '' : 's'})`)
  process.exit(1)
}

console.log(
  `audit:live: OK — app root, CSS/JS, deep-route assets, CSP beacon origins, Studio${withBrowser ? ' UI' : ' controls'}, handoff and ${record.name} all match`,
)
