#!/usr/bin/env bun
/**
 * Live handoff browser smoke test.
 *
 * Loads every environment in site.publish.json and verifies:
 *   - HTTP 200 with the published security headers and framing policy;
 *   - the inline stylesheet, body styling and all evidence images render;
 *   - no unexpected scripts, page errors or failed requests;
 *   - every console/CSP error is the known Cloudflare Insights beacon block.
 *
 * Cloudflare injects its analytics beacon into HTML at the edge. The published
 * CSP blocks it. That exact block is the only allowed console error; any other
 * CSP violation fails the test.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publish = JSON.parse(readFileSync(join(ROOT, 'site.publish.json'), 'utf8'))
const version = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8')).versionName
if (typeof version !== 'string' || version.trim() === '') throw new Error('version.json has no versionName')
const frameAncestors = publish.security?.frameAncestors
if (typeof frameAncestors !== 'string' || frameAncestors.trim() === '') {
  throw new Error('site.publish.json is missing security.frameAncestors')
}
const environments = Object.entries(publish.environments ?? {})
if (environments.length === 0) throw new Error('site.publish.json has no environments')

function prepareRuntime() {
  const script = join(ROOT, 'scripts', 'prepare-browser-runtime.sh')
  if (!existsSync(script)) throw new Error('scripts/prepare-browser-runtime.sh is missing')
  const output = execFileSync('bash', [script, '--print-env'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  for (const line of output.split('\n')) {
    const match = line.match(/^export ([A-Z_][A-Z0-9_]*)=(.*)$/)
    if (!match) continue
    process.env[match[1]] = match[2].replace(/^'(.*)'$/, '$1')
  }
}

function browserExecutable() {
  if (process.env.CHROME_PATH) {
    if (!existsSync(process.env.CHROME_PATH)) throw new Error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`)
    return process.env.CHROME_PATH
  }
  const bundled = chromium.executablePath()
  if (existsSync(bundled)) return undefined
  const cli = join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'playwright.cmd' : 'playwright')
  if (!existsSync(cli)) throw new Error('Playwright is not installed; run bun install')
  execFileSync(cli, ['install', 'chromium'], { cwd: ROOT, stdio: 'inherit' })
  if (!existsSync(chromium.executablePath())) throw new Error('Playwright Chromium install finished without an executable')
  return undefined
}

function isBeaconUrl(url) {
  return /^https:\/\/static\.cloudflareinsights\.com\//.test(url)
}

function isKnownBeaconError(text) {
  return isBeaconUrl((text.match(/https:\/\/static\.cloudflareinsights\.com\/[^'"\s]+/) ?? [''])[0]) &&
    /content security policy|csp/i.test(text)
}

function failList(title, items) {
  if (items.length === 0) return false
  console.error(`FAIL ${title}`)
  for (const item of items.slice(0, 20)) console.error(`  ✗ ${item}`)
  if (items.length > 20) console.error(`  … and ${items.length - 20} more`)
  return true
}

/** Serve a deliberately non-Freebuff parent and prove the target refuses it. */
async function checkBlockedFraming(browser, target) {
  const server = createServer((request, response) => {
    if (request.url !== '/') {
      response.writeHead(404)
      response.end('not found')
      return
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(`<!doctype html><title>framing probe</title><iframe src="${target}/handoff/"></iframe>`)
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const port = server.address().port
  const page = await browser.newPage()
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 30_000 })
    await page.waitForTimeout(800)
  } finally {
    await page.close()
    await new Promise((resolve) => server.close(resolve))
  }
  const targetHost = new URL(target).host
  const blocked = errors.some((text) => /frame-ancestors/i.test(text) && text.includes(targetHost))
  if (!blocked) {
    throw new Error(`negative framing probe did not block ${targetHost}: ${errors.join(' | ') || 'no console error'}`)
  }
  console.log(`ok   framing: non-Freebuff ancestor blocked from embedding ${targetHost}`)
}

let browser
let failed = false
try {
  prepareRuntime()
  const executablePath = browserExecutable()
  browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })

  for (const [environment, base] of environments) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    const consoleErrors = []
    const pageErrors = []
    const failedRequests = []
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => pageErrors.push(error.message))
    page.on('requestfailed', (request) => {
      failedRequests.push(`${request.url()} (${request.failure()?.errorText ?? 'failed'})`)
    })

    const response = await page.goto(`${base}/handoff/`, { waitUntil: 'load', timeout: 45_000 })
    await page.waitForTimeout(1_200)
    const problems = []
    if (!response) {
      problems.push('navigation returned no response')
    } else if (response.status() !== 200) {
      problems.push(`HTTP ${response.status()}`)
    } else {
      const headers = await response.allHeaders()
      const csp = headers['content-security-policy'] ?? ''
      const frame = /(?:^|;)\s*frame-ancestors\s+([^;]+)/i.exec(csp)?.[1]?.trim().replace(/\s+/g, ' ') ?? ''
      if (!csp) problems.push('content-security-policy header is missing')
      if (frame !== frameAncestors) problems.push(`frame-ancestors ${frame || '(missing)'}, expected ${frameAncestors}`)
      if ((headers['x-content-type-options'] ?? '').toLowerCase() !== 'nosniff') problems.push('x-content-type-options is not nosniff')
      if (!headers['strict-transport-security']) problems.push('strict-transport-security header is missing')
      if (!headers['cache-control']?.includes('max-age=0') || !headers['cache-control']?.includes('must-revalidate')) {
        problems.push(`cache-control is ${headers['cache-control'] ?? '(missing)'}`)
      }
    }

    const state = await page.evaluate((version) => ({
      title: document.title,
      h1: document.querySelector('h1')?.textContent?.trim() ?? '',
      hasVersion: document.body.innerText.includes(version),
      stylesheets: document.styleSheets.length,
      background: getComputedStyle(document.body).backgroundColor,
      images: [...document.images].map((image) => ({
        src: image.getAttribute('src') ?? '',
        complete: image.complete,
        width: image.naturalWidth,
      })),
      scripts: [...document.scripts].map((script) => script.src || 'inline'),
      links: document.querySelectorAll('a[href]').length,
    }), version)

    if (!state.title.includes('Lumen')) problems.push(`unexpected title: ${state.title}`)
    if (!state.h1) problems.push('page has no heading')
    if (!state.hasVersion) problems.push(`page does not show version ${version}`)
    if (state.stylesheets < 1) problems.push('inline stylesheet did not load')
    if (['transparent', 'rgba(0, 0, 0, 0)'].includes(state.background)) problems.push('body background is unstyled')
    if (state.images.length < 1) problems.push('page has no images')
    const brokenImages = state.images.filter((image) => !image.complete || image.width === 0)
    for (const image of brokenImages) problems.push(`image did not render: ${image.src}`)
    const unexpectedScripts = state.scripts.filter((src) => src !== 'inline' && !isBeaconUrl(src))
    for (const src of unexpectedScripts) problems.push(`unexpected script: ${src}`)
    if (state.scripts.includes('inline')) problems.push('unexpected inline script')

    const unexpectedConsole = consoleErrors.filter((text) => !isKnownBeaconError(text))
    const unexpectedRequests = failedRequests.filter((text) => !isBeaconUrl(text.split(' ')[0]))
    for (const error of pageErrors) problems.push(`pageerror: ${error}`)
    for (const error of unexpectedConsole) problems.push(`console: ${error}`)
    for (const request of unexpectedRequests) problems.push(`request failed: ${request}`)

    if (problems.length > 0) {
      failed = true
      failList(environment, problems)
    } else {
      console.log(
        `ok   ${environment}: 200, frame-ancestors enforced, ${state.images.length}/${state.images.length} images, ${state.stylesheets} stylesheet, ${state.links} links; only the known Cloudflare beacon block`,
      )
    }
    await page.close()
  }

  const framingTarget = environments.find(([name]) => name === 'production')?.[1] ?? environments[0][1]
  await checkBlockedFraming(browser, framingTarget)
} catch (error) {
  failed = true
  console.error(error instanceof Error ? error.stack ?? error.message : String(error))
} finally {
  await browser?.close()
}

if (failed) {
  console.error('verify:handoff: the live handoff failed its browser smoke test')
  process.exit(1)
}
console.log(`OK: ${environments.length} live handoff environments rendered under the published CSP; non-Freebuff framing blocked`)
