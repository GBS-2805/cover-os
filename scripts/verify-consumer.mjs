// Product proof at 411 x 960 CSS px.
//
//   bun run verify:consumer
//
// Serves the production client and proves the shipped path: Home first, a
// three-tap Looks apply with a visible saved/undo state, the four consumer
// customization sections, and a full-viewport readable Studio with 44 px
// targets. Writes artifacts/evidence/product-*.png plus a compact JSON report.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist', 'client')
const OUT = join(ROOT, 'artifacts', 'evidence')
const LOG = join(OUT, 'product-verification.log')
const REPORT = join(OUT, 'product-verification.json')
const WIDTH = 411
const HEIGHT = 960
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
}

mkdirSync(OUT, { recursive: true })
writeFileSync(LOG, '')
for (const file of readdirSync(OUT)) {
  if (file.startsWith('product-')) writeFileSync(join(OUT, file), '')
}
const steps = []
const errors = []
let checks = 0
const record = (line = '') => {
  console.log(line)
  writeFileSync(LOG, `${line}\n`, { flag: 'a' })
}
const check = (ok, message) => {
  if (!ok) throw new Error(`CHECK FAILED: ${message}`)
  checks += 1
  record(`PASS ${message}`)
}
const log = (step, detail = '') => {
  steps.push({ step, detail })
  record(detail ? `${step} ${detail}` : step)
}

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

const targetAudit = (root) =>
  ({
    root,
    minHeight: 44,
    minWidth: 44,
  })

let server
let browser
try {
  const local = await startStaticServer()
  server = local.server
  const base = `http://127.0.0.1:${local.port}`
  record(`Bundle: ${base}`)
  record(`Viewport: ${WIDTH}x${HEIGHT} (deviceScaleFactor 1)`)

  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

  const waitHome = async () => {
    await page.waitForSelector('.home-screen', { timeout: 15000 })
    await page.waitForSelector('.boot', { state: 'detached', timeout: 8000 })
    await page.waitForTimeout(160)
  }

  const homeAudit = () =>
    page.evaluate(() => {
      const os = document.querySelector('.os')
      const labels = Array.from(document.querySelectorAll('.home-screen .app-label')).map((el) => ({
        text: el.textContent?.trim() ?? '',
        size: Number.parseFloat(getComputedStyle(el).fontSize),
        fit: Number.parseFloat(getComputedStyle(el).getPropertyValue('--label-fit')) || 1,
      }))
      const grid = document.querySelector('.home-screen .home-grid-page')
      const gridStyle = grid ? getComputedStyle(grid) : null
      return {
        surface: os?.getAttribute('data-surface') ?? '',
        widget: document.querySelector('.home-screen .home-widget')?.getAttribute('data-widget') ?? '',
        widgetText: document.querySelector('.home-screen .home-widget')?.textContent?.trim() ?? '',
        labels,
        gridAutoRows: gridStyle?.gridAutoRows ?? '',
        gridAlign: gridStyle?.alignContent ?? '',
        gridHeight: gridStyle?.height ?? '',
        studio: document.querySelectorAll('.studio-app').length,
        lock: document.querySelectorAll('.lock-screen').length,
        customize: document.querySelectorAll('.customize-hub').length,
      }
    })

  const interactiveAudit = (selector) =>
    page.evaluate((rootSelector) => {
      const root = document.querySelector(rootSelector)
      if (!root) return { root: rootSelector, missing: true, offenders: [] }
      const candidates = Array.from(root.querySelectorAll('button, input, select, label.studio-pack-import'))
      const offenders = candidates
        .filter((el) => !el.closest('.studio-preview-os'))
        .filter((el) => {
          const style = getComputedStyle(el)
          return style.display !== 'none' && style.visibility !== 'hidden'
        })
        .map((el) => {
          const rect = el.getBoundingClientRect()
          return {
            tag: el.tagName.toLowerCase(),
            label: el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 40) || '',
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          }
        })
        .filter((item) => item.width < 44 || item.height < 44)
      return { root: rootSelector, missing: false, offenders }
    }, selector)

  const textAudit = (selector) =>
    page.evaluate((rootSelector) => {
      const root = document.querySelector(rootSelector)
      if (!root) return { root: rootSelector, missing: true }
      const pick = (selector) => root.querySelector(selector)
      const size = (el) => (el ? Number.parseFloat(getComputedStyle(el).fontSize) : 0)
      return {
        root: rootSelector,
        missing: false,
        body: size(pick('.studio-inspector-detail')),
        kicker: size(pick('.studio-kicker')),
        fieldLabel: size(pick('.studio-field-label')),
      }
    }, selector)

  // 1. Native HOME shape reaches Home, with no lock screen and no Studio.
  const nativePath = '/?app=1&native=1&surface=main&os=1&home=1'
  await page.goto(`${base}${nativePath}`, { waitUntil: 'networkidle' })
  await waitHome()
  const nativeHome = await homeAudit()
  check(nativeHome.surface === 'main', `native HOME keeps the inner surface: ${nativeHome.surface}`)
  check(nativeHome.widget === 'today', `native HOME shows the content-first Today widget: ${nativeHome.widget}`)
  check(nativeHome.lock === 0, 'native HOME does not stop on the lock screen')
  check(nativeHome.studio === 0, 'native HOME does not render Studio')
  check(!nativeHome.widgetText.includes('Android battery service'), 'the battery debug copy is gone from Home')
  const java = readFileSync(join(ROOT, 'android', 'app', 'src', 'main', 'java', 'os', 'lumen', 'cover', 'MainActivity.java'), 'utf8')
  check(java.includes('&os=1&home=1'), 'the Android HOME URL explicitly opens the OS Home path')
  await page.screenshot({ path: join(OUT, 'product-01-home.png'), animations: 'disabled' })
  log('home', 'native URL, Today widget, no lock, no Studio')

  // The default web boot is Home too; ?lock=1 is the only opt-in lock demo path.
  await page.goto(`${base}/?app=1`, { waitUntil: 'networkidle' })
  await waitHome()
  check((await page.locator('.home-screen').count()) === 1, 'a plain boot lands on Home')
  check((await page.locator('.studio-app').count()) === 0, 'Studio is not the front door')
  const home = await homeAudit()
  const smallLabels = home.labels.filter((label) => label.size < 12)
  check(smallLabels.length === 0, `Home app labels stay at 12 CSS px or larger: ${JSON.stringify(smallLabels.slice(0, 3))}`)
  const squashedLabels = home.labels.filter((label) => label.fit < 0.9)
  check(squashedLabels.length === 0, `Home labels never shrink below 90% (old 62% path): ${JSON.stringify(squashedLabels.slice(0, 3))}`)
  check(!home.gridAutoRows.includes('1fr') && home.gridAlign === 'start', `Home rows are content-sized and start-aligned: ${home.gridAutoRows}/${home.gridAlign}`)
  check(home.labels.length > 0, 'Home has app labels to measure')
  await page.screenshot({ path: join(OUT, 'product-02-home-default.png'), animations: 'disabled' })
  log('default boot', 'plain /?app=1 reaches Home')

  // The consumer flow is the inner screen: a full-height 411 x 914 Home, not
  // the short cover panel letterboxed inside a tall gallery.
  await page.goto(`${base}/?app=1&surface=main`, { waitUntil: 'networkidle' })
  await waitHome()

  // 2. Customize: four consumer sections, legible at 411, 44 px targets.
  await page.locator('[data-customize-open]').click()
  await page.waitForSelector('.customize-hub', { timeout: 5000 })
  await page.waitForTimeout(120)
  check((await page.locator('.customize-hub').count()) === 1, 'Home exposes Customize')
  const sections = await page.locator('.customize-hub [data-customize-section]').evaluateAll((els) => els.map((el) => el.getAttribute('data-customize-section')))
  check(sections.join(',') === 'look,wallpaper,layout,text-size', `consumer Customize is exactly Look/Wallpaper/Layout/Text size: ${sections.join(',')}`)
  const customizeText = await page.locator('.customize-hub').evaluate((root) => {
    const probe = (selector) => Number.parseFloat(getComputedStyle(root.querySelector(selector)).fontSize)
    return {
      body: probe('.consumer-intro'),
      label: probe('.consumer-kicker'),
      targets: Array.from(root.querySelectorAll('button, input, select')).map((el) => {
        const rect = el.getBoundingClientRect()
        return { width: Math.round(rect.width), height: Math.round(rect.height), label: el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 30) || '' }
      }),
    }
  })
  check(customizeText.body >= 16, `consumer body copy is 16 CSS px or larger: ${customizeText.body}`)
  check(customizeText.label >= 12, `consumer labels are 12 CSS px or larger: ${customizeText.label}`)
  const smallCustomizeTargets = customizeText.targets.filter((item) => item.width < 44 || item.height < 44)
  check(smallCustomizeTargets.length === 0, `consumer controls are 44 x 44 CSS px: ${JSON.stringify(smallCustomizeTargets)}`)
  check(!(await page.locator('.customize-hub').innerText()).includes('Open OS'), 'Customize never says Open OS')
  await page.screenshot({ path: join(OUT, 'product-03-customize.png'), animations: 'disabled' })
  log('customize', `${sections.join('/')} at real CSS sizes`)

  // 3. Three taps from Home: Customize -> Browse looks -> Use this look.
  let taps = 1
  await page.locator('[data-open-looks]').click()
  taps += 1
  await page.waitForSelector('.looks-gallery', { timeout: 5000 })
  check((await page.locator('.look-entry').count()) === 8, `Looks uses the eight complete presets: ${await page.locator('.look-entry').count()}`)
  check((await page.locator('[data-look-entry="marble"]').count()) === 1, 'Blue Marble is in the gallery')
  check((await page.locator('[data-look-entry="terracotta"]').count()) === 1, 'Terracotta is in the gallery')
  check((await page.locator('[data-look-entry="terracotta"]').innerText()).includes('serif'), 'new Looks describe their type treatment')
  check((await page.locator('.look-entry').first().innerText()).length > 0, 'each Look has a name and description')
  await page.screenshot({ path: join(OUT, 'product-04-looks.png'), animations: 'disabled' })
  await page.locator('[data-look-entry="marble"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(180)
  await page.screenshot({ path: join(OUT, 'product-07-look-marble.png'), animations: 'disabled' })
  await page.locator('[data-look-entry="terracotta"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(180)
  await page.screenshot({ path: join(OUT, 'product-08-look-terracotta.png'), animations: 'disabled' })
  const accentBefore = await page.evaluate(() => getComputedStyle(document.querySelector('.os')).getPropertyValue('--accent').trim())
  await page.locator('[data-look-apply="abyss"]').click()
  taps += 1
  await page.waitForSelector('.saved-bar', { timeout: 5000 })
  await page.waitForSelector('.home-screen', { timeout: 5000 })
  check(taps <= 3, `applying a Look is three taps or fewer from Home: ${taps}`)
  check((await page.locator('.saved-bar').innerText()).includes('Saved Abyss Pixel'), 'applying a Look returns Home with a visible Saved state')
  check(await page.locator('.saved-bar .saved-undo').isVisible(), 'the Saved state carries a visible Undo affordance')
  const accentAfter = await page.evaluate(() => getComputedStyle(document.querySelector('.os')).getPropertyValue('--accent').trim())
  check(accentAfter.toLowerCase() === '#78b7ff', `the applied Look repaints Home: ${accentBefore} -> ${accentAfter}`)
  // Let the apply transition settle before the evidence frame.
  await page.waitForTimeout(700)
  await page.screenshot({ path: join(OUT, 'product-05-saved.png'), animations: 'disabled' })
  await page.locator('.saved-bar .saved-undo').click()
  await page.waitForSelector('.saved-bar', { state: 'detached', timeout: 5000 })
  const accentUndone = await page.evaluate(() => getComputedStyle(document.querySelector('.os')).getPropertyValue('--accent').trim())
  check(accentUndone.toLowerCase() === accentBefore.toLowerCase(), `Undo returns Home to the prior look: ${accentUndone}`)
  log('looks', `eight presets, ${taps} taps, saved + undo verified`)

  // 4. Advanced Studio is full viewport, legible, and target-safe.
  await page.locator('[data-customize-open]').click()
  await page.waitForSelector('.customize-hub', { timeout: 5000 })
  await page.locator('[data-open-advanced]').click()
  await page.waitForSelector('.studio-page .studio-app', { timeout: 8000 })
  await page.waitForTimeout(300)
  const studioBox = await page.locator('.studio-page').boundingBox()
  check(Boolean(studioBox && Math.round(studioBox.width) === WIDTH && Math.round(studioBox.height) === HEIGHT), `Studio owns the 411 x 960 viewport: ${JSON.stringify(studioBox)}`)
  check((await page.locator('.device-screen .studio-app').count()) === 0, 'Studio is not rendered inside the scaled phone')
  check((await page.locator('[data-scope="app"]').count()) === 0 && (await page.locator('[data-studio-app-select]').count()) === 0, 'the App scope and app picker are gone from consumer-facing Studio')
  check((await page.locator('[data-studio-done]').getAttribute('aria-label')) === 'Back to Home', 'Studio returns to Home with a plain Done action')
  const studioText = await textAudit('.studio-page .studio-inspector')
  check(studioText.body >= 16, `Studio body text is 16 CSS px or larger: ${studioText.body}`)
  check(studioText.kicker >= 12 && studioText.fieldLabel >= 12, `Studio labels are 12 CSS px or larger: ${studioText.kicker}/${studioText.fieldLabel}`)
  const studioTargets = await interactiveAudit('.studio-page')
  check(studioTargets.offenders.length === 0, `all visible Studio controls are 44 x 44 CSS px: ${JSON.stringify(studioTargets.offenders.slice(0, 6))}`)
  const studioBody = await page.locator('.studio-page').innerText()
  for (const jargon of ['Open OS', 'Region map', 'Live artboard', 'INHERITS', 'OWN DOCUMENT']) {
    check(!studioBody.includes(jargon), `Studio copy does not expose "${jargon}"`)
  }
  await page.screenshot({ path: join(OUT, 'product-06-studio.png'), animations: 'disabled' })
  await page.locator('[data-studio-done]').click()
  await page.waitForSelector('.home-screen', { timeout: 5000 })
  check((await page.locator('.studio-page').count()) === 0, 'Done leaves Studio and returns to Home')
  log('studio', 'full viewport, 16/12 CSS type, 44 px controls, plain copy')

  check(errors.length === 0, `no browser console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
  const screenshots = readdirSync(OUT).filter((file) => file.startsWith('product-') && file.endsWith('.png')).sort()
  const report = {
    ok: true,
    startedAt: new Date().toISOString(),
    viewport: { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 },
    checks,
    screenshots,
    steps,
    errors,
  }
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`)
  record(`RESULT ${JSON.stringify(report)}`)
  console.log(`\nOK: ${checks} checks passed; ${screenshots.length} screenshots written to ${OUT}`)
} catch (error) {
  const cause = error instanceof Error ? error.message : String(error)
  const message = error instanceof Error ? error.stack || error.message : String(error)
  record(`FAILED after ${checks} checks: ${cause}`)
  writeFileSync(REPORT, `${JSON.stringify({ ok: false, error: message, checks, steps, errors }, null, 2)}\n`)
  process.exitCode = 1
} finally {
  await browser?.close().catch(() => {})
  if (server) await new Promise((done) => server.close(done))
}
