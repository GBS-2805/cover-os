// Browser proof for the built cover-screen bundle.
//
//   bun run verify:browser
//
// Serves dist/client itself, drives the exact 948x1048 FlexWindow viewport and
// writes artifacts/evidence/*.png, browser-verification.log and
// browser-verification.json. Set CHROME_PATH to reuse an existing Chrome or
// Chromium build instead of installing Playwright's browser.
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

import { runTouchSuite } from './verify-touch.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist', 'client')
const OUT = join(ROOT, 'artifacts', 'evidence')
const LOG = join(OUT, 'browser-verification.log')
const REPORT = join(OUT, 'browser-verification.json')
const WIDTH = 948
const HEIGHT = 1048
const SHOTS = [
  '00-editorial-home',
  '00-editorial-lock',
  '01-lock',
  '02-home',
  '03-drawer',
  '04-home-widget',
  '05-lock-widgets',
  '06-settings-default',
  '07-settings-custom',
  '08-home-custom',
  '09-persisted-lock',
  '10-persisted-home',
  '11-camera-denied',
  '12-camera-demo',
  '13-camera-saved',
  '14-layout-editor',
  '15-layout-catalog',
  '16-layout-stack',
  '17-home-reordered',
  '18-layout-persisted',
  '19-main-lock',
  '20-main-home',
  '21-cover-autocategories',
  '22-cover-category-jump',
  '23-cover-search',
  '24-cover-search-launch',
  '25-cover-home-search',
  '26-cover-home-small',
  '27-cover-edited-drawer',
  '28-cover-persisted',
  '29-cover-restored',
  '30-main-drawer',
  '31-main-search',
  '32-main-grid-large',
  '33-main-grid-persisted',
  '34-cover-touch',
  '35-inner-touch',
  '36-main-extreme',
  '37-notif-grouped',
  '38-media-panel',
  '39-cover-shade-media',
  '40-cover-settings-surface',
  '41-inner-shade-media',
  '42-inner-settings-surface',
  '42-studio-lint',
  '43-studio-pack',
  '44-studio-shell',
  '45-studio-compare',
  '46-studio-region-map',
  '47-studio-assets',
  '48-default-lock',
  '50-studio-shell-initial',
  '51-studio-compare',
  '52-studio-region-map',
  '53-studio-assets',
  '54-cover-live-tick',
  '55-cover-shader',
  '56-cover-shader-fallback',
  '57-surface-switch',
  '58-cover-switch',
  '59-cover-fill-motion',
  '60-cover-face-390',
  '61-cover-face-390-gradient',
  '62-cover-type-art',
  '63-main-type-art',
  '64-cover-type-art-390',
  '65-studio-limits-390',
  '66-cover-face-limits-390',
]
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

mkdirSync(OUT, { recursive: true })
writeFileSync(LOG, '')
for (const name of SHOTS) rmSync(join(OUT, `${name}.png`), { force: true })
rmSync(REPORT, { force: true })

const steps = []
const errors = []
let checkCount = 0
const record = (line = '') => {
  const clean = String(line).trimEnd()
  console.log(clean)
  appendFileSync(LOG, `${clean}\n`)
}
const check = (ok, message) => {
  if (!ok) throw new Error(`CHECK FAILED: ${message}`)
  checkCount += 1
  record(`PASS ${message}`)
}
const log = (step, detail = '') => {
  steps.push({ step, detail })
  record(detail ? `${step} ${detail}` : step)
}

async function settingsPage(target, label) {
  const root = target.locator('.settings-app')
  if ((await root.count()) === 0) throw new Error(`Settings is not open before opening ${label}`)
  if ((await root.getAttribute('data-settings-page')) !== 'overview') {
    const all = target.locator('.settings-all')
    if ((await all.count()) > 0) await all.click()
    else await target.locator('.app-head button[aria-label="Back"]').click()
    await target.waitForTimeout(180)
  }
  await target.getByRole('button', { name: `Open ${label} settings` }).click()
  await target.waitForTimeout(250)
}

async function leaveSettings(target) {
  const root = target.locator('.settings-app')
  if ((await root.count()) === 0) return
  if ((await target.locator('.settings-all').count()) > 0) {
    await target.locator('.settings-all').click()
    await target.waitForTimeout(160)
  }
  await target.locator('.app-head button[aria-label="Back"]').click()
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

function ensureBrowser() {
  if (process.env.CHROME_PATH) {
    if (!existsSync(process.env.CHROME_PATH)) {
      throw new Error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`)
    }
    record(`Browser: CHROME_PATH ${process.env.CHROME_PATH}`)
    return process.env.CHROME_PATH
  }

  const bundled = chromium.executablePath()
  if (existsSync(bundled)) {
    record('Browser: Playwright-managed Chromium')
    return undefined
  }

  const cli = join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'playwright.cmd' : 'playwright')
  record('Browser: installing Playwright Chromium (first run only)')
  if (existsSync(cli)) {
    execFileSync(cli, ['install', 'chromium'], { cwd: ROOT, stdio: 'inherit' })
  } else {
    const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
    execFileSync(npx, ['--yes', 'playwright', 'install', 'chromium'], { cwd: ROOT, stdio: 'inherit' })
  }
  if (!existsSync(chromium.executablePath())) {
    throw new Error('Playwright Chromium install finished without an executable')
  }
  return undefined
}

// Run scripts/prepare-browser-runtime.sh and adopt its exports for the browser
// child process. A missing runtime is recorded, not hidden: the launch then
// fails and the fault harness rejects the case as invalid.
function prepareBrowserRuntime() {
  const script = join(ROOT, 'scripts', 'prepare-browser-runtime.sh')
  if (!existsSync(script)) {
    record('Browser runtime: scripts/prepare-browser-runtime.sh is missing; using the ambient environment')
    return
  }
  try {
    const output = execFileSync('bash', [script, '--print-env'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let applied = 0
    for (const line of output.split('\n')) {
      const match = line.match(/^export ([A-Z_][A-Z0-9_]*)=(.*)$/)
      if (!match) continue
      process.env[match[1]] = match[2].replace(/^'(.*)'$/, '$1')
      applied += 1
    }
    record(`Browser runtime: prepared by scripts/prepare-browser-runtime.sh (${applied} variables)`)
  } catch (error) {
    const detail = String(error?.stderr || error?.message || error).trim().split('\n')[0]
    record(`Browser runtime: not prepared — ${detail}`)
  }
}

/* Fixed post-navigation delays were standing in for "wait until the entrance
   animations have finished". Wait for that condition instead: it resolves as soon
   as no finite CSS animation is still running, and keeps the old delay as the
   ceiling, so a busy machine can never make it slower than the fixed wait was.
   Infinite animations (pulse, shimmer, spinners) are ignored so they cannot hold
   it open. Two frames are yielded first so a mount animation that starts after
   hydration is observed rather than missed. */
const settleAnimations = (target, cap) =>
  target.evaluate(async (limit) => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
    await frame()
    await frame()
    const finite = () =>
      document.getAnimations().filter((animation) => {
        if (animation.playState !== 'running') return false
        const timing = animation.effect?.getTiming?.()
        return !timing || timing.iterations !== Infinity
      })
    const running = finite()
    if (!running.length) return null
    await Promise.race([
      Promise.all(running.map((animation) => animation.finished.catch(() => {}))),
      new Promise((resolve) => setTimeout(resolve, limit)),
    ])
    return null
  }, cap)

let server
let browser
try {
  if (!existsSync(join(DIST, 'index.html'))) {
    throw new Error('dist/client/index.html is missing; run bun run build first')
  }

  record('Lumen OS cover-screen browser verification')
  record(`Started: ${new Date().toISOString()}`)
  record(`Viewport: ${WIDTH}x${HEIGHT} (deviceScaleFactor 1, ?app=1)`)

  const local = await startStaticServer()
  server = local.server
  const origin = `http://127.0.0.1:${local.port}`
  // The legacy suite exercises the explicit fallback. The default editorial
  // contract gets its own fresh page below, so a legacy regression and a
  // default-Home regression fail separately.
  const base = `${origin}/?app=1&legacy=1&lock=1`
  const osEntry = `${base}&os=1`
  const editorialBase = `${origin}/?app=1&surface=main`
  record(`Bundle: ${base}`)
  record(`Editorial default: ${editorialBase}`)

  // The gate owns its runtime: point Chromium's loader and fontconfig at the
  // extracted libraries and fonts instead of assuming the caller exported them.
  prepareBrowserRuntime()
  const executablePath = ensureBrowser()
  browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  })
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

  const shot = async (name) => {
    await page.screenshot({ path: join(OUT, `${name}.png`), animations: 'disabled' })
    log('shot', name)
  }
  const state = () => page.evaluate(() => {
    const os = document.querySelector('.os')
    const settings = JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}')
    return {
      viewport: [innerWidth, innerHeight],
      screen: document.querySelector('.screen')?.className ?? null,
      stage: document.querySelector('.stage')?.className ?? null,
      theme: os?.getAttribute('data-theme'),
      corner: os?.getAttribute('data-corner'),
      font: os?.getAttribute('data-font'),
      accent: os?.style.getPropertyValue('--accent'),
      bare: document.documentElement.classList.contains('is-app'),
      grid: document.querySelector('.home-grid')?.className ?? null,
      labels: document.querySelectorAll('.app-label').length,
      settings,
    }
  })
  const readOrder = (selector) => page.evaluate(
    (query) => Array.from(document.querySelectorAll(query)).map((el) => el.getAttribute('data-widget')),
    selector,
  )
  const readCategories = (target = page) => target.evaluate(() =>
    Array.from(document.querySelectorAll('.drawer-group')).map((group) => {
      const heading = group.querySelector('h2')
      return {
        key: group.getAttribute('data-category'),
        label: heading?.querySelector('span')?.textContent?.trim() ?? '',
        count: Number(heading?.querySelector('.drawer-count')?.textContent ?? 0),
        apps: Array.from(group.querySelectorAll('.drawer-app')).map((el) => el.getAttribute('aria-label') ?? ''),
      }
    }),
  )

  /* Default product path: no opt-in revamp flag, no legacy flag. */
  const editorialPage = await context.newPage()
  await editorialPage.goto(editorialBase, { waitUntil: 'networkidle' })
  await editorialPage.waitForSelector('[data-editorial-home]', { timeout: 15000 })
  await settleAnimations(editorialPage, 500)
  const editorial = await editorialPage.evaluate(() => ({
    title: document.querySelector('.ed-clock')?.textContent?.trim() ?? '',
    hero: document.querySelector('.ed-brief-main')?.textContent?.trim() ?? '',
    apps: document.querySelectorAll('.ed-app-tile').length,
    dock: document.querySelectorAll('.ed-dock-app').length,
    paper: getComputedStyle(document.querySelector('[data-editorial-home]')).backgroundColor,
    legacyHome: document.querySelectorAll('.home-screen').length,
  }))
  check(Boolean(editorial.title), 'default route renders the editorial clock')
  check(editorial.hero.length > 0, `default hero has an authored centre: ${editorial.hero}`)
  check(editorial.apps >= 8 && editorial.dock >= 3, `editorial app field and dock render: ${editorial.apps}/${editorial.dock}`)
  check(editorial.paper === 'rgb(242, 239, 230)', `default Home is handoff paper: ${editorial.paper}`)
  check(editorial.legacyHome === 0, 'default route does not fall through to the legacy Home')
  await editorialPage.screenshot({ path: join(OUT, '00-editorial-home.png'), animations: 'disabled' })
  log('editorial', 'default Home rendered without a flag')

  await editorialPage.goto(`${origin}/?app=1&lock=1&surface=main`, { waitUntil: 'networkidle' })
  await editorialPage.waitForSelector('[data-lock-layout="folio"]', { timeout: 15000 })
  await settleAnimations(editorialPage, 300)
  const editorialLock = await editorialPage.evaluate(() => ({
    ledger: document.querySelectorAll('.ed-lock-ledger-row').length,
    masthead: Boolean(document.querySelector('.ed-lock .ed-masthead')),
    legacyLock: document.querySelectorAll('.lock-screen:not(.ed-lock)').length,
  }))
  check(editorialLock.ledger === 3, `editorial lock carries the three-row ledger: ${editorialLock.ledger}`)
  check(editorialLock.masthead, 'editorial lock shares the masthead')
  check(editorialLock.legacyLock === 0, 'editorial lock is not the legacy lock')
  await editorialPage.screenshot({ path: join(OUT, '00-editorial-lock.png'), animations: 'disabled' })
  log('editorial lock', JSON.stringify(editorialLock))

  await editorialPage.goto(`${base}&surface=cover`, { waitUntil: 'networkidle' })
  await editorialPage.waitForSelector('.lock-screen', { timeout: 15000 })
  const fallback = await editorialPage.evaluate(() => ({
    legacy: document.querySelectorAll('.lock-screen').length,
    editorial: document.querySelectorAll('.ed-lock').length,
  }))
  check(fallback.legacy === 1 && fallback.editorial === 0, 'legacy fallback remains reachable only through ?legacy=1')

  /* The cover face's live tick. The harness used to stop at the lock screen here, so the reading-change
     check lived outside the gates; two reads a tick apart are the whole proof. */
  await editorialPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await editorialPage.waitForSelector('[data-cover-block="p3"]', { state: 'attached', timeout: 15000 })
  const readSteps = () => editorialPage.evaluate(() => document.querySelector('[data-cover-block="p3"]')?.textContent?.trim() ?? '')
  await editorialPage.waitForTimeout(300)
  const stepsBefore = await readSteps()
  await editorialPage.waitForTimeout(1500)
  const stepsAfter = await readSteps()
  check(/^[1-9]\d{0,2},\d{3}$/.test(stepsBefore), `the starter’s step block paints a live count, not its authored 0: ${stepsBefore}`)
  check(
    /^[1-9]\d{0,2},\d{3}$/.test(stepsAfter) && stepsAfter !== stepsBefore,
    `the step reading changes a tick later: ${stepsBefore} -> ${stepsAfter}`,
  )
  await editorialPage.screenshot({ path: join(OUT, '54-cover-live-tick.png'), animations: 'disabled' })
  log('cover live', `${stepsBefore} -> ${stepsAfter}`)

  /* The dot clock's half of the tick. Its matrix paints dots rather than letters, so the block carries
     its reading on `data-cover-reading`. A frozen clock at 09:41 proves it shows the wall time (the
     authored text is 8:38), and stepping past the minute proves the tick repaints it. The clock is
     installed after load so the app boots on real timers. */
  /* Its own context, because `clock.install` patches `Date` for every page in a context: sharing one
     froze the boot overlay's animations on the pages checked after this. It also has to be installed
     before the page loads, since an interval created on the real clock keeps running on it. */
  const clockContext = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
  const clockPage = await clockContext.newPage()
  await clockPage.clock.install({ time: new Date(2026, 10, 28, 9, 41, 20) })
  await clockPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await clockPage.waitForSelector('[data-cover-block="p7"]', { state: 'attached', timeout: 15000 })
  const readClock = () => clockPage.evaluate(() => document.querySelector('[data-cover-block="p7"]')?.getAttribute('data-cover-reading') ?? '')
  const runClockUntil = async (want) => {
    for (let step = 0; step < 40; step += 1) {
      if ((await readClock()) === want) return true
      await clockPage.clock.runFor(500)
    }
    return (await readClock()) === want
  }
  const clockBefore = (await runClockUntil('9:41')) ? '9:41' : await readClock()
  await clockPage.clock.runFor(61_000)
  const clockAfter = (await runClockUntil('9:42')) ? '9:42' : await readClock()
  check(clockBefore === '9:41', `the dot clock carries a live reading, not its authored text: ${clockBefore}`)
  check(clockAfter === '9:42', `and moves when the minute does: ${clockBefore} -> ${clockAfter}`)
  log('cover clock', `${clockBefore} -> ${clockAfter}`)
  await clockContext.close()

  /* The raster node's proof, on a noise face seeded into the cover store: the shader runs, its frame counter
     and checksum advance together, a dropped context is restored rather than left blank, and reduced motion
     draws one frame and stops. Each context is its own because the seed is an init script, and it only fills
     an empty store so a page that navigates within the context keeps what its own editors wrote. */
  const seedNoiseFace = async (target) => {
    await target.addInitScript(() => {
      const doc = {
        v: 2,
        bg: '#121212',
        theme: 'ink',
        blocks: [],
        dock: [],
        bgFill: { kind: 'noise', grain: 64 },
      }
      if (!localStorage.getItem('lumen.cover.v1'))
        localStorage.setItem(
          'lumen.cover.v1',
          JSON.stringify({ v: 1, kind: 'cover', surface: 'cover', updatedAt: '2026-11-30T00:00:00.000Z', doc }),
        )
    })
  }
  const readShader = (target) => target.evaluate(() => {
    const host = document.querySelector('[data-shader="noise"]')
    if (!host) return null
    return {
      state: host.getAttribute('data-shader-state'),
      frame: host.getAttribute('data-shader-frame') ?? '',
      ms: Number(host.getAttribute('data-shader-ms') ?? 0),
      seed: host.getAttribute('data-shader-seed'),
      grain: host.getAttribute('data-shader-grain'),
      error: host.getAttribute('data-shader-error'),
    }
  })
  const frameParts = (value) => {
    const [count, hash = ''] = value.split(':')
    return { count: Number(count), hash }
  }
  const shaderContext = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
  await seedNoiseFace(shaderContext)
  const shaderPage = await shaderContext.newPage()
  await shaderPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await shaderPage.waitForSelector('[data-shader="noise"]', { state: 'attached', timeout: 15000 })
  await shaderPage
    .waitForFunction(
      () => ['running', 'still', 'fallback', 'failed'].includes(document.querySelector('[data-shader="noise"]')?.getAttribute('data-shader-state')),
      undefined,
      { timeout: 10000 },
    )
    .catch(() => {})
  const shaderFirst = await readShader(shaderPage)
  check(
    shaderFirst?.state === 'running',
    `the noise face runs its shader (${shaderFirst?.state}${shaderFirst?.error ? `: ${shaderFirst.error}` : ''})`,
  )
  check(
    shaderFirst?.seed === '0' && shaderFirst?.grain === '64',
    `the shader carries the still's seed and grain: seed ${shaderFirst?.seed}, grain ${shaderFirst?.grain}`,
  )
  const shaderEarly = frameParts(shaderFirst?.frame ?? '')
  check(shaderEarly.count >= 1 && /^[0-9a-f]{8}$/.test(shaderEarly.hash), `the shader writes a frame counter and checksum: ${shaderFirst?.frame}`)
  await shaderPage.waitForTimeout(700)
  const shaderLater = await readShader(shaderPage)
  const shaderLate = frameParts(shaderLater?.frame ?? '')
  check(
    shaderLate.count > shaderEarly.count,
    `the frame counter advances between two reads: ${shaderEarly.count} -> ${shaderLate.count}`,
  )
  check(
    shaderLate.hash !== shaderEarly.hash,
    `the checksum moves with the frame: ${shaderEarly.hash} -> ${shaderLate.hash}`,
  )
  check(
    Number.isFinite(shaderFirst?.ms) && Number(shaderFirst.ms) > 0,
    `a frame time is recorded (headless, not the phone): ${shaderFirst?.ms}ms`,
  )
  await shaderPage.screenshot({ path: join(OUT, '55-cover-shader.png'), animations: 'disabled' })
  log('shader', `${shaderFirst?.frame} -> ${shaderLater?.frame} at ${shaderFirst?.ms}ms`)

  /* A dropped context is a state, not a failure: lose it, read the state, restore it, and require a new frame. */
  await shaderPage.evaluate(() => {
    const canvas = document.querySelector('[data-shader-canvas]')
    const gl = canvas.getContext('webgl2')
    window.__lumenShaderLose = gl.getExtension('WEBGL_lose_context')
    window.__lumenShaderLose.loseContext()
  })
  await shaderPage
    .waitForFunction(
      () => document.querySelector('[data-shader="noise"]')?.getAttribute('data-shader-state') === 'lost',
      undefined,
      { timeout: 5000 },
    )
    .catch(() => {})
  const shaderLost = await readShader(shaderPage)
  check(shaderLost?.state === 'lost', `a dropped context reads as a state, not a blank face: ${shaderLost?.state}`)
  await shaderPage.evaluate(() => window.__lumenShaderLose.restoreContext())
  await shaderPage
    .waitForFunction(
      () => document.querySelector('[data-shader="noise"]')?.getAttribute('data-shader-state') === 'running',
      undefined,
      { timeout: 8000 },
    )
    .catch(() => {})
  const shaderRestored = await readShader(shaderPage)
  const shaderRestoredFrame = frameParts(shaderRestored?.frame ?? '')
  check(shaderRestored?.state === 'running', `the restored context resumes the loop: ${shaderRestored?.state}`)
  check(
    shaderRestoredFrame.count > shaderLate.count,
    `and draws a new frame after the restore: ${shaderLate.count} -> ${shaderRestoredFrame.count}`,
  )
  await shaderContext.close()

  /* Reduced motion: one frame, then stop. The counter and hash both have to hold still. */
  const stillContext = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  })
  await seedNoiseFace(stillContext)
  const stillPage = await stillContext.newPage()
  await stillPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await stillPage.waitForSelector('[data-shader="noise"]', { state: 'attached', timeout: 15000 })
  await stillPage
    .waitForFunction(
      () => ['still', 'fallback', 'failed'].includes(document.querySelector('[data-shader="noise"]')?.getAttribute('data-shader-state')),
      undefined,
      { timeout: 10000 },
    )
    .catch(() => {})
  const stillFirst = await readShader(stillPage)
  await stillPage.waitForTimeout(700)
  const stillSecond = await readShader(stillPage)
  check(stillFirst?.state === 'still', `reduced motion stops the loop after one frame: ${stillFirst?.state}`)
  check(
    stillFirst?.frame === stillSecond?.frame && frameParts(stillFirst?.frame ?? '').count === 1,
    `and that frame does not advance: ${stillFirst?.frame} -> ${stillSecond?.frame}`,
  )
  await stillContext.close()

  /* No WebGL2 at all: the canvas factory is forced to fail before the page loads, and the seeded still has to
     be what paints. A still that is asserted only in the state attribute is not proof the face is not blank. */
  const noGlContext = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
  await noGlContext.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (String(type).startsWith('webgl')) return null
      return original.call(this, type, ...rest)
    }
    const doc = { v: 2, bg: '#121212', theme: 'ink', blocks: [], dock: [], bgFill: { kind: 'noise', grain: 64 } }
    localStorage.setItem(
      'lumen.cover.v1',
      JSON.stringify({ v: 1, kind: 'cover', surface: 'cover', updatedAt: '2026-11-30T00:00:00.000Z', doc }),
    )
  })
  const noGlPage = await noGlContext.newPage()
  await noGlPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await noGlPage.waitForSelector('[data-shader="noise"]', { state: 'attached', timeout: 15000 })
  await noGlPage
    .waitForFunction(
      () => document.querySelector('[data-shader="noise"]')?.getAttribute('data-shader-state') === 'fallback',
      undefined,
      { timeout: 10000 },
    )
    .catch(() => {})
  const noGl = await noGlPage.evaluate(() => {
    const host = document.querySelector('[data-shader="noise"]')
    return {
      state: host?.getAttribute('data-shader-state'),
      frame: host?.getAttribute('data-shader-frame'),
      still: getComputedStyle(host).backgroundImage,
    }
  })
  check(noGl.state === 'fallback', `without WebGL2 the node reads as a fallback, not a failure: ${noGl.state}`)
  check(
    noGl.still.includes('data:image/svg+xml') && noGl.still.includes('feTurbulence'),
    `and the seeded still is what paints: ${noGl.still.slice(0, 44)}…`,
  )
  check(!noGl.frame, `no frame is drawn or claimed when there is no context: ${noGl.frame}`)
  await noGlPage.screenshot({ path: join(OUT, '56-cover-shader-fallback.png'), animations: 'disabled' })
  log('shader fallback', `${noGl.state}, still=${noGl.still.slice(0, 40)}`)
  await noGlContext.close()

  /* One Studio, two screens. The switch has to reach main's editor and come back, and each side has to keep
     reading its own document: a fill that appears on main, or a background that appears on the cover, is the
     mirroring the OS forbids. */
  const switchContext = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
  await seedNoiseFace(switchContext)
  const switchPage = await switchContext.newPage()
  const storedDocs = () =>
    switchPage.evaluate(() => {
      const read = (key) => {
        try {
          return JSON.parse(localStorage.getItem(key) ?? 'null')
        } catch {
          return null
        }
      }
      return { cover: read('lumen.cover.v1')?.doc ?? null, main: read('lumen.background.main.v1')?.doc ?? null }
    })
  const params = () => new URL(switchPage.url()).searchParams
  await switchPage.goto(`${origin}/?app=1&surface=cover&edit=1`, { waitUntil: 'networkidle' })
  await switchPage.waitForSelector('[data-cover-topbar]', { state: 'attached', timeout: 15000 })
  await switchPage.screenshot({ path: join(OUT, '58-cover-switch.png'), animations: 'disabled' })
  /* The Face tab's own fill row: the same motion and speed the capability table binds, reachable without
     leaving the cover. Tapping Pulse has to write the fill the raster paints. */
  await switchPage.click('[data-cover-tab="face"]')
  await switchPage.waitForSelector('[data-cover-bg-fill-motion]', { state: 'attached', timeout: 15000 })
  await switchPage.click('[data-cover-bg-fill-motion="pulse"]')
  await switchPage.waitForTimeout(200)
  const fillMotion = await switchPage.evaluate(() => {
    const pressed = document.querySelector('[data-cover-bg-fill-motion="pulse"]')?.getAttribute('aria-pressed')
    const doc = (() => {
      try {
        return JSON.parse(localStorage.getItem('lumen.cover.v1') ?? 'null')?.doc ?? null
      } catch {
        return null
      }
    })()
    return { pressed, fill: doc?.bgFill ?? null }
  })
  check(
    fillMotion.pressed === 'true' && fillMotion.fill?.motion === 'pulse' && fillMotion.fill?.kind === 'noise',
    `the Face tab's motion row writes the cover's own fill: ${JSON.stringify(fillMotion.fill)}`,
  )
  await switchPage.screenshot({ path: join(OUT, '59-cover-fill-motion.png'), animations: 'disabled' })

  /* P8: the face's own type art — the same three arts main's theme offers. The seeded face is empty on
     purpose (the shader needs the fill, not pieces), so a word is added through the Add tab before the art
     has anything to paint. Tapping Outline then has to reach that word, not only the chip. */
  await switchPage.click('[data-cover-add]')
  await switchPage.waitForSelector('[data-cover-piece="text"]', { state: 'attached', timeout: 15000 })
  await switchPage.click('[data-cover-piece="text"]')
  await switchPage.click('[data-cover-tab="face"]')
  await switchPage.waitForSelector('[data-cover-type-art-option="outline"]', { state: 'attached', timeout: 15000 })
  await switchPage.click('[data-cover-type-art-option="outline"]')
  await switchPage.waitForTimeout(200)
  const coverArt = await switchPage.evaluate(() => {
    const stored = (() => {
      try {
        return JSON.parse(localStorage.getItem('lumen.cover.v1') ?? 'null')?.doc ?? null
      } catch {
        return null
      }
    })()
    const painted = [...document.querySelectorAll('[data-cover-face] [data-render-text-art]')]
    const style = painted[0] ? getComputedStyle(painted[0]) : null
    return {
      pressed: document.querySelector('[data-cover-type-art-option="outline"]')?.getAttribute('aria-pressed'),
      art: stored?.textArt ?? null,
      words: painted.length,
      outlined: painted.filter((node) => node.getAttribute('data-render-text-art') === 'outline').length,
      fill: style?.webkitTextFillColor ?? null,
      stroke: style?.webkitTextStrokeWidth ?? null,
    }
  })
  check(
    coverArt.pressed === 'true' &&
      coverArt.art === 'outline' &&
      coverArt.words > 0 &&
      coverArt.outlined === coverArt.words &&
      coverArt.stroke !== '0px' &&
      /rgba\(0, 0, 0, 0\)|transparent/.test(coverArt.fill ?? ''),
    `the Face tab's Type row paints the cover's own words: ${JSON.stringify(coverArt)}`,
  )
  await switchPage.screenshot({ path: join(OUT, '62-cover-type-art.png'), animations: 'disabled' })

  /* P8: the three type rows the registry binds to a selected piece. The Edit tab's own fields write the piece,
     and the document has to carry exactly what the sheet said — the element the rows address is that piece. */
  await switchPage.click('[data-cover-tab="edit"]')
  await switchPage.waitForSelector('[data-cover-prop="weight"]', { state: 'attached', timeout: 15000 })
  for (const [key, value] of [
    ['weight', '800'],
    ['tracking', '0.04'],
    ['lineHeight', '1.3'],
  ]) {
    await switchPage.fill(`[data-cover-prop="${key}"]`, value)
    await switchPage.waitForTimeout(120)
  }
  const coverType = await switchPage.evaluate(() => {
    try {
      const doc = JSON.parse(localStorage.getItem('lumen.cover.v1') ?? 'null')?.doc ?? null
      const block = [...(doc?.blocks ?? [])].reverse().find((entry) => entry.type === 'text') ?? null
      return block?.props ?? null
    } catch {
      return null
    }
  })
  check(
    coverType?.weight === 800 && coverType?.tracking === 0.04 && coverType?.lineHeight === 1.3,
    `the selected piece's weight, tracking and leading are written by its sheet: ${JSON.stringify(coverType)}`,
  )
  await switchPage.screenshot({ path: join(OUT, '63-cover-type-metrics.png'), animations: 'disabled' })
  /* Leave the sheet where this check found it: the Face tab, whose rows the next check drives. */
  await switchPage.click('[data-cover-tab="face"]')
  await switchPage.waitForSelector('[data-cover-target-floor]', { state: 'attached', timeout: 15000 })

  /* P9: the face's own tap floor. The Face tab's input writes the cover document, and the face reports the audit
     it measured at that floor — the same row main's theme carries, on the face's own document. */
  const readFaceFloor = () =>
    switchPage.evaluate(() => {
      const face = document.querySelector('[data-cover-face]')
      let doc = null
      try {
        doc = JSON.parse(localStorage.getItem('lumen.cover.v1') ?? 'null')?.doc?.targets ?? null
      } catch {
        doc = null
      }
      return {
        floor: face?.getAttribute('data-target-floor') ?? null,
        count: Number(face?.getAttribute('data-target-count') ?? 0),
        smallest: Number(face?.getAttribute('data-target-smallest') ?? 0),
        below: Number(face?.getAttribute('data-target-below') ?? 0),
        doc,
      }
    })
  /* The cover's home face is where the dock's buttons live, so its audit is the cover's own verdict: at the
     shipped 44 every target it draws clears the floor. Raising the floor has to show the same controls failing. */
  const coverHomePage = await switchPage.context().newPage()
  const readHomeFace = async () => {
    await coverHomePage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
    await coverHomePage.waitForSelector('[data-cover-face]', { timeout: 15000 })
    await coverHomePage.waitForTimeout(400)
    return coverHomePage.evaluate(() => {
      const face = document.querySelector('[data-cover-face]')
      return {
        floor: face?.getAttribute('data-target-floor') ?? null,
        count: Number(face?.getAttribute('data-target-count') ?? 0),
        smallest: Number(face?.getAttribute('data-target-smallest') ?? 0),
        below: Number(face?.getAttribute('data-target-below') ?? 0),
        dockButtons: document.querySelectorAll('[data-cover-face] button').length,
        frames: {
          budget: Number(face?.getAttribute('data-frame-budget') ?? 0),
          worst: Number(face?.getAttribute('data-frame-worst') ?? 0),
          samples: Number(face?.getAttribute('data-frame-samples') ?? 0),
          over: face?.getAttribute('data-frame-over') === 'true',
        },
        effects: {
          budget: Number(face?.getAttribute('data-effect-budget') ?? 0),
          running: Number(face?.getAttribute('data-effect-running') ?? 0),
          over: face?.getAttribute('data-effect-over') === 'true',
        },
      }
    })
  }
  const homeFaceShipped = await readHomeFace()
  check(
    homeFaceShipped.floor === '44' &&
      homeFaceShipped.count > 0 &&
      homeFaceShipped.count === homeFaceShipped.dockButtons &&
      homeFaceShipped.smallest >= 44 &&
      homeFaceShipped.below === 0,
    `no control on the cover's home face is under the shipped 44: ${JSON.stringify(homeFaceShipped)}`,
  )
  await coverHomePage.close()

  const faceFloorBefore = await readFaceFloor()
  await switchPage.locator('[data-cover-target-floor]').fill('52')
  await switchPage.waitForTimeout(360)
  const faceFloorAfter = await readFaceFloor()
  check(
    faceFloorBefore.floor === '44' && faceFloorAfter.floor === '52' && faceFloorAfter.doc === 52,
    `the Face tab's tap floor writes the face's document and its floor: ${JSON.stringify({ before: faceFloorBefore, after: faceFloorAfter })}`,
  )
  const raisedHomePage = await switchPage.context().newPage()
  await raisedHomePage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await raisedHomePage.waitForSelector('[data-cover-face]', { timeout: 15000 })
  await raisedHomePage.waitForTimeout(400)
  const homeFaceRaised = await raisedHomePage.evaluate(() => {
    const face = document.querySelector('[data-cover-face]')
    return {
      floor: face?.getAttribute('data-target-floor') ?? null,
      count: Number(face?.getAttribute('data-target-count') ?? 0),
      below: Number(face?.getAttribute('data-target-below') ?? 0),
    }
  })
  await raisedHomePage.close()
  check(
    homeFaceRaised.floor === '52' && homeFaceRaised.below === homeFaceRaised.count,
    `at a 52 floor the cover's own 44 px dock button is reported below it: ${JSON.stringify(homeFaceRaised)}`,
  )
  await switchPage.locator('[data-cover-target-floor]').fill('44')
  await switchPage.waitForTimeout(260)
  const faceFloorReset = await readFaceFloor()
  check(faceFloorReset.floor === '44' && faceFloorReset.doc === null, `the Face tab puts the shipped 44 back: ${JSON.stringify(faceFloorReset)}`)
  check(
    homeFaceShipped.frames.budget === 16 &&
      homeFaceShipped.frames.samples > 0 &&
      homeFaceShipped.frames.over === (homeFaceShipped.frames.worst > 16),
    `the cover's face times its own frames against the shipped 16: ${JSON.stringify(homeFaceShipped.frames)}`,
  )
  check(
    homeFaceShipped.effects.budget === 2 &&
      homeFaceShipped.effects.over === (homeFaceShipped.effects.running > 2),
    `the cover's face counts the effects it runs against the shipped 2: ${JSON.stringify(homeFaceShipped.effects)}`,
  )

  /* P9: the face's frame budget. The Face tab writes 32 ms into the cover's document, and the face on its home
     screen has to be measuring against that number. */
  await switchPage.locator('[data-cover-frame-budget]').fill('32')
  await switchPage.waitForTimeout(360)
  const coverBudgetDoc = await switchPage.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('lumen.cover.v1') ?? 'null')?.doc?.frameBudget ?? null
    } catch {
      return null
    }
  })
  const budgetPage = await switchPage.context().newPage()
  await budgetPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await budgetPage.waitForSelector('[data-cover-face]', { timeout: 15000 })
  await budgetPage.waitForTimeout(600)
  const homeFaceBudget = await budgetPage.evaluate(() => {
    const face = document.querySelector('[data-cover-face]')
    return {
      budget: Number(face?.getAttribute('data-frame-budget') ?? 0),
      worst: Number(face?.getAttribute('data-frame-worst') ?? 0),
      samples: Number(face?.getAttribute('data-frame-samples') ?? 0),
      over: face?.getAttribute('data-frame-over') === 'true',
    }
  })
  await budgetPage.close()
  check(
    coverBudgetDoc === 32 &&
      homeFaceBudget.budget === 32 &&
      homeFaceBudget.samples > 0 &&
      homeFaceBudget.over === (homeFaceBudget.worst > 32),
    `the Face tab's Frame budget reaches the face's own measurement: ${JSON.stringify({ doc: coverBudgetDoc, face: homeFaceBudget })}`,
  )
  await switchPage.locator('[data-cover-frame-budget]').fill('16')
  await switchPage.waitForTimeout(260)

  /* P9: the face's effect budget. The Face tab writes 5, and the face on its home screen has to be counting its
     animations against that cap; the shipped 2 comes back by clearing the field. */
  await switchPage.locator('[data-cover-effect-budget]').fill('5')
  await switchPage.waitForTimeout(360)
  const coverEffectDoc = await switchPage.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('lumen.cover.v1') ?? 'null')?.doc?.effects ?? null
    } catch {
      return null
    }
  })
  const effectPage = await switchPage.context().newPage()
  await effectPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await effectPage.waitForSelector('[data-cover-face]', { timeout: 15000 })
  await effectPage.waitForTimeout(600)
  const homeFaceEffect = await effectPage.evaluate(() => {
    const face = document.querySelector('[data-cover-face]')
    return {
      budget: Number(face?.getAttribute('data-effect-budget') ?? 0),
      running: Number(face?.getAttribute('data-effect-running') ?? 0),
      over: face?.getAttribute('data-effect-over') === 'true',
    }
  })
  await effectPage.close()
  check(
    coverEffectDoc === 5 && homeFaceEffect.budget === 5 && homeFaceEffect.over === (homeFaceEffect.running > 5),
    `the Face tab's Effect budget reaches the face's own count: ${JSON.stringify({ doc: coverEffectDoc, face: homeFaceEffect })}`,
  )
  await switchPage.locator('[data-cover-effect-budget]').fill('2')
  await switchPage.waitForTimeout(300)
  const coverEffectReset = await switchPage.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('lumen.cover.v1') ?? 'null')?.doc?.effects ?? null
    } catch {
      return null
    }
  })
  check(coverEffectReset === null, `the Face tab puts the shipped 2 back: ${JSON.stringify(coverEffectReset)}`)

  /* The same Face tab on a 390 x 844 phone. The fill block is the tallest thing in the sheet, so whether it
     fits in one view of the sheet's body is measured, not assumed. */
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  await seedNoiseFace(phoneContext)
  const phonePage = await phoneContext.newPage()
  await phonePage.goto(`${origin}/?app=1&surface=cover&edit=1`, { waitUntil: 'networkidle' })
  await phonePage.waitForSelector('[data-cover-topbar]', { state: 'attached', timeout: 15000 })
  await phonePage.click('[data-cover-tab="face"]')
  await phonePage.waitForSelector('[data-cover-bg-fills]', { state: 'attached', timeout: 15000 })
  const fillFit = await phonePage.evaluate(async () => {
    const body = document.querySelector('[data-cover-sheet-body]')
    const fills = document.querySelector('[data-cover-bg-fills]')
    fills.scrollIntoView({ block: 'start' })
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const box = body.getBoundingClientRect()
    const top = fills.getBoundingClientRect()
    const last = document.querySelector('[data-cover-bg-fill-motion="swirl"]').getBoundingClientRect()
    return {
      bodyHeight: Math.round(box.height),
      fillHeight: Math.round(last.bottom - top.top),
      chipsVisible: top.top >= box.top - 1,
      lastRowVisible: last.bottom <= box.bottom + 1,
      slack: Math.round(box.bottom - last.bottom),
      scrolls: body.scrollHeight > body.clientHeight + 1,
    }
  })
  check(
    fillFit.chipsVisible && fillFit.lastRowVisible,
    `on a 390 x 844 phone the whole fill block fits one view of the sheet: ${JSON.stringify(fillFit)}`,
  )
  await phonePage.screenshot({ path: join(OUT, '60-cover-face-390.png'), animations: 'disabled' })
  /* The heaviest fill: a gradient shows With and Angle, and a motion adds the speed row. That is every row the
     block can hold, so it is the one that decides whether a phone has to scroll inside it. */
  await phonePage.click('[data-cover-bg-fill="gradient"]')
  await phonePage.click('[data-cover-bg-fill-motion="drift"]')
  await phonePage.waitForSelector('[data-cover-bg-fill-speed]', { state: 'attached', timeout: 15000 })
  const heaviestFit = await phonePage.evaluate(async () => {
    const body = document.querySelector('[data-cover-sheet-body]')
    const fills = document.querySelector('[data-cover-bg-fills]')
    fills.scrollIntoView({ block: 'start' })
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const box = body.getBoundingClientRect()
    const top = fills.getBoundingClientRect()
    const last = document.querySelector('[data-cover-bg-fill-speed]').getBoundingClientRect()
    return {
      bodyHeight: Math.round(box.height),
      fillHeight: Math.round(last.bottom - top.top),
      chipsVisible: top.top >= box.top - 1,
      lastRowVisible: last.bottom <= box.bottom + 1,
      slack: Math.round(box.bottom - last.bottom),
    }
  })
  await phonePage.screenshot({ path: join(OUT, '61-cover-face-390-gradient.png'), animations: 'disabled' })
  check(
    heaviestFit.chipsVisible && heaviestFit.lastRowVisible && heaviestFit.slack >= 0,
    `a gradient with a motion, the tallest fill block, fits one view at 390: ${JSON.stringify(heaviestFit)}`,
  )
  log('face 390', JSON.stringify({ noise: fillFit, gradient: heaviestFit }))
  /* P8 at 390: the outline has to stay an edge on caption-sized words, not fade into the noise behind it. One
     text piece is added, the Type row takes Outline, and the painted word's own stroke is measured. */
  await phonePage.click('[data-cover-add]')
  await phonePage.waitForSelector('[data-cover-piece="text"]', { state: 'attached', timeout: 15000 })
  await phonePage.click('[data-cover-piece="text"]')
  await phonePage.click('[data-cover-tab="face"]')
  await phonePage.waitForSelector('[data-cover-type-art-option="outline"]', { state: 'attached', timeout: 15000 })
  await phonePage.click('[data-cover-type-art-option="outline"]')
  await phonePage.waitForTimeout(150)
  const smallOutline = await phonePage.evaluate(() => {
    const word = document.querySelector('[data-cover-face] [data-render-text-art="outline"]')
    const style = word ? getComputedStyle(word) : null
    return {
      found: Boolean(word),
      size: style ? Math.round(parseFloat(style.fontSize)) : null,
      stroke: style?.webkitTextStrokeWidth ?? null,
      fill: style?.webkitTextFillColor ?? null,
    }
  })
  check(
    smallOutline.found && parseFloat(smallOutline.stroke ?? '0') >= 1.4,
    `an outlined word at 390 keeps an edge you can see: ${JSON.stringify(smallOutline)}`,
  )
  await phonePage.screenshot({ path: join(OUT, '64-cover-type-art-390.png'), animations: 'disabled' })
  /* P9 at 390: the Face tab's three limit rows, where the sheet is narrow. The same assertion Studio's pair
     gets: each row inside the sheet, its label clear of the typed value, and no line of help text to push
     the row open — plus the typed field's own width, which the sheet's 50 px fields lose to the spinner
     first, and the body's horizontal scroll, which says a row no longer fits. */
  const narrowFace = await phonePage.evaluate(() => {
    const panel = document.querySelector('[data-cover-sheet-body]')
    const box = panel?.getBoundingClientRect() ?? { left: 0, right: window.innerWidth }
    const rows = ['[data-cover-target-floor]', '[data-cover-frame-budget]', '[data-cover-effect-budget]'].map((selector) => {
      const input = document.querySelector(selector)
      const row = input?.closest('label')
      const label = row?.querySelector('span')
      const rowBox = row?.getBoundingClientRect()
      const inputBox = input?.getBoundingClientRect()
      const labelBox = label?.getBoundingClientRect()
      const line = label ? parseFloat(getComputedStyle(label).lineHeight || '16') : 16
      return {
        token: selector.replace(/[\[\]]/g, '').replace('data-cover-', ''),
        inside: Boolean(rowBox) && rowBox.left >= box.left - 1 && rowBox.right <= box.right + 1,
        clear: labelBox && inputBox ? Math.round(inputBox.left - labelBox.right) : null,
        height: rowBox ? Math.round(rowBox.height) : 0,
        lines: labelBox ? Math.round(labelBox.height / line) : 0,
        field: inputBox ? Math.round(inputBox.width) : 0,
        tap: inputBox ? Math.round(inputBox.height) : 0,
      }
    })
    const scroller = panel ? { scroll: panel.scrollWidth, client: panel.clientWidth } : null
    document.querySelector('[data-cover-effect-budget]')?.scrollIntoView({ block: 'center' })
    return { rows, scroller }
  })
  await phonePage.waitForTimeout(300)
  await phonePage.screenshot({ path: join(OUT, '66-cover-face-limits-390.png'), animations: 'disabled' })
  check(
    narrowFace.rows.length === 3 &&
      narrowFace.rows.every((row) => row.inside && (row.clear ?? 0) > 40 && row.lines === 1 && row.height > 0 && row.height <= 64 && row.field >= 32 && row.tap >= 44) &&
      Boolean(narrowFace.scroller) &&
      narrowFace.scroller.scroll <= narrowFace.scroller.client + 1,
    `the three limit rows fit a 390 face sheet with no crowding: ${JSON.stringify(narrowFace)}`,
  )
  /* P9: the cap is a threshold, not a label. The face still carries the Gradient fill above, so one chip press is
     one effect; with the cap at 0 that is more effects than the face allows. `over` has to read true while the
     motion runs and stop reading it when the motion is turned off, both from the face's own root. */
  const readPhoneEffects = () =>
    phonePage.evaluate(() => {
      const face = document.querySelector('[data-cover-face]')
      return {
        budget: Number(face?.getAttribute('data-effect-budget') ?? -1),
        running: Number(face?.getAttribute('data-effect-running') ?? -1),
        over: face?.getAttribute('data-effect-over') === 'true',
        animations: face ? face.getAnimations({ subtree: true }).length : -1,
      }
    })
  await phonePage.click('[data-cover-bg-fill-motion="none"]')
  await phonePage.locator('[data-cover-effect-budget]').fill('0')
  await phonePage.waitForTimeout(300)
  const effectsIdle = await readPhoneEffects()
  await phonePage.click('[data-cover-bg-fill-motion="pulse"]')
  await phonePage.waitForTimeout(400)
  const effectsOver = await readPhoneEffects()
  await phonePage.click('[data-cover-bg-fill-motion="none"]')
  await phonePage.waitForTimeout(400)
  const effectsCalm = await readPhoneEffects()
  check(
    effectsIdle.budget === 0 &&
      effectsIdle.running === 0 &&
      effectsIdle.over === false &&
      effectsOver.running > 0 &&
      effectsOver.animations > 0 &&
      effectsOver.over === true &&
      effectsCalm.running === 0 &&
      effectsCalm.over === false,
    `the effects cap reads over only while more effects run than it allows: ${JSON.stringify({ idle: effectsIdle, over: effectsOver, calm: effectsCalm })}`,
  )
  await phonePage.locator('[data-cover-effect-budget]').fill('2')
  await phonePage.waitForTimeout(200)
  /* P9: the count is the running animations, so it has to fall when one ends by itself — no tap, no mutation,
     no resize. The sheet's own motions loop forever, so a finite 250 ms animation is the only case that proves
     it; the probe is added to and removed from the face, never the product's own markup. */
  const finite = await phonePage.evaluate(async () => {
    const face = document.querySelector('[data-cover-face]')
    const style = document.createElement('style')
    style.textContent = '@keyframes check-finite{from{opacity:1}to{opacity:0}}'
    document.head.appendChild(style)
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;top:0;left:0;width:4px;height:4px;animation:check-finite 250ms linear 1'
    face.appendChild(probe)
    const read = () => Number(face.getAttribute('data-effect-running') ?? -1)
    await new Promise((resolve) => setTimeout(resolve, 120))
    const during = read()
    await new Promise((resolve) => setTimeout(resolve, 900))
    const after = read()
    probe.remove()
    style.remove()
    return { during, after }
  })
  check(
    finite.during === 1 && finite.after === 0,
    `the effect count falls when a finite animation ends on its own: ${JSON.stringify(finite)}`,
  )
  await phoneContext.close()

  /* P8, main side: main's own control, not a seeded field. Studio opens from the masthead, the Type mode holds
     the Display art choice, and pressing Gradient has to write the theme document and repaint the editorial
     hero once Studio closes. */
  const artContext = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 })
  const artPage = await artContext.newPage()
  /* The theme system opens from Settings' Appearance page; the masthead's Studio is the edition browser, not the
     Type mode below. The shell is the legacy one so its Settings app is the door. */
  await artPage.goto(`${origin}/?app=1&legacy=1&lock=1`, { waitUntil: 'networkidle' })
  const unlock = artPage.locator('.unlock-pill')
  if (await unlock.count()) await unlock.click()
  await artPage.waitForSelector('.home-screen', { timeout: 15000 })
  await artPage.locator('.home-settings').click()
  await artPage.waitForSelector('.settings-app', { timeout: 15000 })
  await settingsPage(artPage, 'Appearance')
  await artPage.click('[data-open-studio]')
  await artPage.waitForSelector('[data-studio-mode-tab="type"]', { state: 'attached', timeout: 20000 })
  /* Main's own scope, so the write lands on the document the editorial hero reads. */
  await artPage.click('[data-studio-scope] [data-scope="main"]')
  await artPage.click('[data-studio-mode-tab="type"]')
  await artPage.waitForSelector('[data-studio-token="type.art"] [role="radio"]', { state: 'attached', timeout: 15000 })
  await artPage.locator('[data-studio-token="type.art"]').getByRole('radio', { name: 'Gradient' }).click()
  await artPage.waitForTimeout(300)
  const studioArt = await artPage.evaluate(() => {
    const read = (key) => {
      try {
        return JSON.parse(localStorage.getItem(key) ?? 'null')
      } catch {
        return null
      }
    }
    /* Studio writes the scope it was opened on, so every theme key is read rather than one guessed key. */
    let art = null
    let key = null
    for (const name of Object.keys(localStorage)) {
      if (!name.startsWith('lumen.theme') || !name.endsWith('.v1')) continue
      const raw = read(name)
      const doc = raw?.doc ?? raw
      if (doc?.type?.art) {
        art = doc.type.art
        key = name
      }
    }
    const checked = [...document.querySelectorAll('[data-studio-token="type.art"] [role="radio"]')].find(
      (node) => node.getAttribute('aria-checked') === 'true',
    )
    const preview = document.querySelector('[data-studio-mode] [data-type-art]')
    return {
      art,
      key,
      pressed: checked?.textContent?.trim() ?? null,
      preview: preview?.getAttribute('data-type-art') ?? null,
    }
  })
  check(
    studioArt.pressed === 'Gradient' &&
      studioArt.art === 'gradient' &&
      typeof studioArt.key === 'string' &&
      studioArt.preview === 'gradient',
    `Studio's Display art choice writes the theme document and repaints its preview: ${JSON.stringify(studioArt)}`,
  )
  /* P9: the same document's other half — the tap-target floor. Form mode's Tap floor control writes it; the
     write is proven at 48 and then put back to the shipped 44, which is the floor the shell is checked against
     below. */
  await artPage.click('[data-studio-mode-tab="form"]')
  await artPage.waitForSelector('[data-studio-token="a11y.targets"] input[type="range"]', { state: 'attached', timeout: 15000 })
  const setStudioFloor = async (value) => {
    await artPage.locator('[data-studio-token="a11y.targets"] input[type="range"]').evaluate((el, next) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, String(next))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
    await artPage.waitForTimeout(320)
    return artPage.evaluate(() => {
      const read = (key) => {
        try {
          return JSON.parse(localStorage.getItem(key) ?? 'null')
        } catch {
          return null
        }
      }
      let floor = null
      let key = null
      for (const name of Object.keys(localStorage)) {
        if (!name.startsWith('lumen.theme') || !name.endsWith('.v1')) continue
        const raw = read(name)
        const doc = raw?.doc ?? raw
        if (doc?.a11y?.targets) {
          floor = doc.a11y.targets
          key = name
        }
      }
      return {
        floor,
        key,
        label: document.querySelector('[data-studio-token="a11y.targets"] output')?.textContent?.trim() ?? null,
      }
    })
  }
  const studioFloorRaised = await setStudioFloor(48)
  check(
    studioFloorRaised.floor === 48 && typeof studioFloorRaised.key === 'string' && studioFloorRaised.label === '48px',
    `Studio's Tap floor writes the theme document and says so: ${JSON.stringify(studioFloorRaised)}`,
  )
  const studioFloorBack = await setStudioFloor(44)
  check(studioFloorBack.floor === 44 && studioFloorBack.label === '44px', `the same control puts the shipped 44 back: ${JSON.stringify(studioFloorBack)}`)

  /* P9: the frame budget. Studio writes 4 ms into main's document and the editorial shell has to measure its own
     frames against that number once Studio closes. */
  const setStudioFrameBudget = async (value) => {
    await artPage.locator('[data-studio-token="performance.frameBudget"] input[type="range"]').evaluate((el, next) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, String(next))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
    await artPage.waitForTimeout(300)
    return artPage.evaluate(() => {
      const read = (key) => {
        try {
          return JSON.parse(localStorage.getItem(key) ?? 'null')
        } catch {
          return null
        }
      }
      const raw = read('lumen.theme.main.v1')
      const doc = raw?.doc ?? raw
      return {
        doc: doc?.performance?.frameBudget ?? null,
        label: document.querySelector('[data-studio-token="performance.frameBudget"] output')?.textContent?.trim() ?? null,
      }
    })
  }
  const studioBudget = await setStudioFrameBudget(4)
  check(studioBudget.doc === 4 && studioBudget.label === '4ms', `Studio's Frame budget writes the theme document and says so: ${JSON.stringify(studioBudget)}`)
  /* P9: the cap on effects the shell runs at once. Studio writes 6 into main's document and its own shell has to
     be counting against that cap. */
  const setStudioEffects = async (value) => {
    await artPage.locator('[data-studio-token="performance.effects"] input[type="range"]').evaluate((el, next) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, String(next))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
    await artPage.waitForTimeout(300)
    return artPage.evaluate(() => {
      const read = (key) => {
        try {
          return JSON.parse(localStorage.getItem(key) ?? 'null')
        } catch {
          return null
        }
      }
      const raw = read('lumen.theme.main.v1')
      const doc = raw?.doc ?? raw
      return {
        doc: doc?.performance?.effects ?? null,
        label: document.querySelector('[data-studio-token="performance.effects"] output')?.textContent?.trim() ?? null,
      }
    })
  }
  const studioEffects = await setStudioEffects(6)
  check(
    studioEffects.doc === 6 && studioEffects.label === '6',
    `Studio's Effect budget writes the theme document and says so: ${JSON.stringify(studioEffects)}`,
  )
  await artPage.click('[data-studio-done]')
  await artPage.goto(`${origin}/?app=1&surface=main`, { waitUntil: 'networkidle' })
  await artPage.waitForSelector('.ed-clock', { state: 'attached', timeout: 20000 })
  await artPage.waitForTimeout(150)
  await artPage.waitForSelector('.ed-clock', { state: 'attached', timeout: 15000 })
  const mainArt = await artPage.evaluate(() => {
    const shell = document.querySelector('[data-type-art]')
    const hero = document.querySelector('.ed-clock')
    const style = hero ? getComputedStyle(hero) : null
    const audited = document.querySelector('.os[data-target-audit]')
    return {
      attribute: shell?.getAttribute('data-type-art') ?? null,
      hero: hero?.textContent?.slice(0, 12) ?? null,
      clip: style?.webkitBackgroundClip ?? null,
      fill: style?.webkitTextFillColor ?? null,
      targets: {
        floor: audited?.getAttribute('data-target-floor') ?? null,
        scale: Number(audited?.getAttribute('data-target-scale') ?? 1),
        count: Number(audited?.getAttribute('data-target-count') ?? 0),
        smallest: Number(audited?.getAttribute('data-target-smallest') ?? 0),
        below: Number(audited?.getAttribute('data-target-below') ?? 0),
      },
      frames: {
        budget: Number(audited?.getAttribute('data-frame-budget') ?? 0),
        worst: Number(audited?.getAttribute('data-frame-worst') ?? 0),
        samples: Number(audited?.getAttribute('data-frame-samples') ?? 0),
        over: audited?.getAttribute('data-frame-over') === 'true',
      },
      effects: {
        budget: Number(audited?.getAttribute('data-effect-budget') ?? 0),
        running: Number(audited?.getAttribute('data-effect-running') ?? 0),
        over: audited?.getAttribute('data-effect-over') === 'true',
      },
    }
  })
  check(
    mainArt.attribute === 'gradient' &&
      mainArt.hero !== null &&
      mainArt.clip === 'text' &&
      /rgba\(0, 0, 0, 0\)|transparent/.test(mainArt.fill ?? ''),
    `main's editorial hero wears the theme's art: ${JSON.stringify(mainArt)}`,
  )
  check(
    mainArt.targets.floor === '44' &&
      mainArt.targets.scale > 0.99 &&
      mainArt.targets.count >= 20 &&
      mainArt.targets.smallest >= 44 &&
      mainArt.targets.below === 0,
    `no control on the editorial shell is under the shipped 44 at 948: ${JSON.stringify(mainArt.targets)}`,
  )
  check(
    mainArt.frames.budget === 4 &&
      mainArt.frames.samples >= 10 &&
      mainArt.frames.worst > 0 &&
      mainArt.frames.over === (mainArt.frames.worst > 4),
    `the editorial shell times its own frames against the budget Studio wrote: ${JSON.stringify(mainArt.frames)}`,
  )
  check(
    mainArt.effects.budget === 6 && mainArt.effects.over === (mainArt.effects.running > 6),
    `the editorial shell counts its effects against the cap Studio wrote: ${JSON.stringify(mainArt.effects)}`,
  )

  /* P9 at a phone-width preview. The frame draws the 948 px canvas at ~0.41, and the audit divides that out, so the
     same targets have to read 44 rather than 18 — and both surfaces still have to show nothing under the floor. */
  const smallContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  const smallPage = await smallContext.newPage()
  const readSmallAudit = (rootSelector) =>
    smallPage.evaluate((selector) => {
      const root = document.querySelector(selector)
      const box = root?.getBoundingClientRect()
      return {
        scale: Number(root?.getAttribute('data-target-scale') ?? 1),
        floor: root?.getAttribute('data-target-floor') ?? null,
        count: Number(root?.getAttribute('data-target-count') ?? 0),
        smallest: Number(root?.getAttribute('data-target-smallest') ?? 0),
        below: Number(root?.getAttribute('data-target-below') ?? 0),
        drawnWidth: box ? Math.round(box.width) : 0,
      }
    }, rootSelector)
  await smallPage.goto(`${origin}/?app=1&surface=main`, { waitUntil: 'networkidle' })
  await smallPage.waitForSelector('.os[data-target-audit]', { timeout: 20000 })
  await smallPage.waitForTimeout(700)
  const smallMain = await readSmallAudit('.os[data-target-audit]')
  await smallPage.goto(`${origin}/?app=1&surface=cover`, { waitUntil: 'networkidle' })
  await smallPage.waitForSelector('[data-cover-face][data-target-audit]', { timeout: 20000 })
  await smallPage.waitForTimeout(700)
  const smallCover = await readSmallAudit('[data-cover-face][data-target-audit]')
  /* P9 at 390: the two limit rows Studio gained, measured where the sheet is narrow rather than assumed to fit. */
  await smallPage.goto(`${origin}/?app=1&legacy=1&lock=1`, { waitUntil: 'networkidle' })
  const smallUnlock = smallPage.locator('.unlock-pill')
  if (await smallUnlock.count()) await smallUnlock.click()
  await smallPage.waitForSelector('.home-screen', { timeout: 15000 })
  await smallPage.locator('.home-settings').click()
  await smallPage.waitForSelector('.settings-app', { timeout: 15000 })
  await settingsPage(smallPage, 'Appearance')
  await smallPage.locator('[data-open-studio]').click()
  await smallPage.waitForSelector('[data-studio-mode-tab="form"]', { timeout: 20000 })
  await smallPage.locator('[data-studio-mode-tab="form"]').click()
  await smallPage.waitForTimeout(400)
  const narrowForm = await smallPage.evaluate(() => {
    const sheet = document.querySelector('.studio-sheet') ?? document.querySelector('.studio-app')
    const box = sheet.getBoundingClientRect()
    const fields = [...document.querySelectorAll('.studio-app .studio-field')].filter((field) =>
      ['performance.frameBudget', 'performance.effects', 'a11y.targets'].includes(field.getAttribute('data-studio-token') ?? ''),
    )
    fields[0]?.scrollIntoView({ block: 'center' })
    const kicker = [...document.querySelectorAll('.studio-app .studio-kicker')].find((node) => node.textContent === 'Limits')
    const kickerBox = kicker?.getBoundingClientRect()
    const line = kicker ? parseFloat(getComputedStyle(kicker).lineHeight || '12') : 12
    return {
      rows: fields.map((field) => {
        const rect = field.getBoundingClientRect()
        const label = field.querySelector('.studio-field-label')?.getBoundingClientRect()
        const value = field.querySelector('.studio-field-value')?.getBoundingClientRect()
        return {
          token: field.getAttribute('data-studio-token'),
          inside: rect.left >= box.left - 1 && rect.right <= box.right + 1,
          clear: label && value ? Math.round(value.left - label.right) : null,
          hint: Boolean(field.querySelector('.studio-hint')),
        }
      }),
      kickerLines: kickerBox ? Math.round(kickerBox.height / line) : 0,
    }
  })
  await smallPage.screenshot({ path: join(OUT, '65-studio-limits-390.png'), animations: 'disabled' })
  check(
    narrowForm.rows.length === 3 &&
      narrowForm.rows.every((row) => row.inside && row.hint === false && (row.clear ?? 0) > 40) &&
      narrowForm.kickerLines === 1,
    `the three limit rows fit a 390 sheet with no crowding: ${JSON.stringify(narrowForm)}`,
  )
  await smallContext.close()
  check(
    smallMain.scale > 0.3 && smallMain.scale < 0.6 && smallMain.drawnWidth < 420,
    `the 390 preview really draws the canvas scaled: ${JSON.stringify({ scale: smallMain.scale, width: smallMain.drawnWidth })}`,
  )
  check(
    smallMain.floor === '44' && smallMain.count >= 20 && smallMain.smallest >= 44 && smallMain.below === 0,
    `no control on the editorial shell is under the shipped 44 at 390, in device px: ${JSON.stringify(smallMain)}`,
  )
  check(
    smallCover.scale > 0.3 && smallCover.scale < 0.6 && smallCover.count > 0 && smallCover.smallest >= 44 && smallCover.below === 0,
    `no control on the cover's face is under the shipped 44 at 390, in device px: ${JSON.stringify(smallCover)}`,
  )
  await artPage.screenshot({ path: join(OUT, '63-main-type-art.png'), animations: 'disabled' })
  log('type art', JSON.stringify({ cover: coverArt, main: mainArt }))
  await artContext.close()

  const beforeSwitch = await storedDocs()
  check(
    beforeSwitch.cover?.bgFill?.kind === 'noise' && (await switchPage.locator('[data-cover-switch="main"]').isEnabled()),
    `the cover studios opens on its own document (fill ${beforeSwitch.cover?.bgFill?.kind}) with the Main side live`,
  )
  await switchPage.click('[data-cover-switch="main"]')
  await switchPage.waitForSelector('[data-customize-hub]', { state: 'attached', timeout: 15000 })
  check(
    params().get('surface') === 'main' && params().get('customize') === '1',
    `Main opens the main screen's own editor: ${params().toString()}`,
  )
  await switchPage.click('[data-background-mode="drift"]')
  await switchPage.waitForTimeout(150)
  check(
    await switchPage.evaluate(() => document.querySelector('[data-background-mode="drift"]')?.getAttribute('aria-pressed') === 'true'),
    "and drift lands in main's background document",
  )
  await switchPage.click('[data-customize-hub] [data-cover-switch="cover"]')
  await switchPage.waitForSelector('[data-cover-topbar]', { state: 'attached', timeout: 15000 })
  const backOnCover = await switchPage.evaluate(() => ({
    state: document.querySelector('[data-shader="noise"]')?.getAttribute('data-shader-state') ?? null,
    fill: document.querySelector('[data-cover-bg-fill], [data-shader="noise"]') ? 'painted' : 'missing',
  }))
  const afterCover = await storedDocs()
  check(
    params().get('surface') === 'cover' && params().get('edit') === '1' && backOnCover.fill === 'painted',
    `Cover comes back to the studio with its face painted: ${backOnCover.fill}`,
  )
  check(
    JSON.stringify(afterCover.cover?.bgFill) === JSON.stringify(beforeSwitch.cover?.bgFill) &&
      afterCover.cover?.bgFill?.kind === 'noise',
    `and the cover's fill is byte-identical to what it had: ${JSON.stringify(afterCover.cover?.bgFill)}`,
  )
  check(afterCover.main?.mode === 'drift', `with main's background still drift, never written by the cover: ${afterCover.main?.mode}`)
  await switchPage.click('[data-cover-switch="main"]')
  await switchPage.waitForSelector('[data-customize-hub]', { state: 'attached', timeout: 15000 })
  const returnToMain = await switchPage.evaluate(() => ({
    pressed: document.querySelector('[data-background-mode="drift"]')?.getAttribute('aria-pressed'),
    speed: document.querySelector('[data-background-speed]')?.value ?? null,
  }))
  check(
    returnToMain.pressed === 'true',
    `and returning to Main finds it as it was left, speed ${returnToMain.speed}`,
  )
  await switchPage.screenshot({ path: join(OUT, '57-surface-switch.png'), animations: 'disabled' })
  log('surface switch', JSON.stringify({ fill: afterCover.cover?.bgFill, main: afterCover.main?.mode }))
  await switchContext.close()

  /* Every place a cover face is mounted inside a clipping box, because the bug was never really about
     800 px: a frame that squares itself around a face that stays round cuts the face. The invariants —
     a framed desk preview rounds the frame and keeps the face inside it; the 948 px canvas draws one
     radius for frame and OS; a full-bleed app squares both; the Studio's preview box carries the face's
     own corner rather than a second radius. All of it is read from computed styles, not pixels. */
  const cornerPage = await context.newPage()
  const cornersAt = async (url, width, height) => {
    await cornerPage.setViewportSize({ width, height })
    await cornerPage.goto(`${origin}${url}`, { waitUntil: 'networkidle' })
    await cornerPage.waitForSelector('.cover-face', { state: 'attached', timeout: 15000 })
    await cornerPage.waitForTimeout(250)
    return cornerPage.evaluate(() => {
      const radius = (selector) => Number.parseFloat(getComputedStyle(document.querySelector(selector)).borderTopLeftRadius)
      /* The face is drawn at 948 x 1048 inside a scaled box, so its computed radius is a device-pixel value
         and the rendered width is what scales it. */
      const face = document.querySelector('.cover-face').getBoundingClientRect()
      return { screen: radius('.device-screen'), os: radius('.os'), face: radius('.cover-face'), scale: face.width / 948 }
    })
  }
  const desk = await cornersAt('/?surface=cover', 800, 900)
  const deskFace = desk.face * desk.scale
  check(desk.screen > 1 && desk.face > 1, `a desk preview at 800 px keeps both corners round: frame ${desk.screen}px, face ${desk.face}px`)
  check(
    deskFace <= desk.screen + 0.5,
    `and the face's painted corner (${deskFace.toFixed(1)}px) does not exceed the frame's (${desk.screen.toFixed(1)}px), so it cannot be cut`,
  )
  const canvas = await cornersAt('/?surface=cover', WIDTH, HEIGHT)
  const canvasOs = canvas.os * canvas.scale
  const canvasFace = canvas.face * canvas.scale
  check(
    canvas.screen > 1 && canvas.face > 1,
    `the 948 px canvas keeps both corners round: frame ${canvas.screen.toFixed(1)}px, face ${canvas.face.toFixed(1)}px`,
  )
  check(
    Math.abs(canvas.screen - canvasOs) <= 1 && canvasFace <= canvas.screen + 0.5,
    `frame and OS draw one radius there (${canvas.screen.toFixed(1)} vs ${canvasOs.toFixed(1)} px), with the face (${canvasFace.toFixed(1)}px) inside it`,
  )
  const app = await cornersAt('/?app=1&surface=cover', 800, 900)
  check(app.screen === 0 && app.face === 0, `a full-bleed app at 800 px squares both: frame ${app.screen}px, face ${app.face}px`)
  await cornerPage.setViewportSize({ width: 800, height: 900 })
  await cornerPage.goto(`${origin}/?app=1&surface=cover&edit=1`, { waitUntil: 'networkidle' })
  await cornerPage.waitForSelector('[data-cover-preview]', { state: 'attached', timeout: 15000 })
  await cornerPage.waitForTimeout(400)
  const studio = await cornerPage.evaluate(() => {
    const radius = (el) => Number.parseFloat(getComputedStyle(el).borderTopLeftRadius)
    const preview = document.querySelector('[data-cover-preview]')
    const faceEl = document.querySelector('.cover-face')
    const face = faceEl.getBoundingClientRect()
    return { preview: radius(preview), face: radius(faceEl) * (face.width / 948), width: face.width }
  })
  check(
    studio.preview > 1 && studio.face > 1,
    `the studio preview rounds the face it holds: preview ${studio.preview.toFixed(1)}px, face ${studio.face.toFixed(1)}px at ${studio.width.toFixed(0)} px wide`,
  )
  check(
    studio.face <= studio.preview + 0.5 && studio.preview <= studio.face + 1,
    `and that corner is the face's own, not a second radius: preview ${studio.preview.toFixed(1)}px vs face ${studio.face.toFixed(1)}px`,
  )
  log(
    'cover corners',
    `desk ${desk.screen.toFixed(1)}/${deskFace.toFixed(1)}; canvas ${canvas.screen.toFixed(1)}/${canvasFace.toFixed(1)}; app ${app.screen}/${app.face}; studio ${studio.preview.toFixed(1)}/${studio.face.toFixed(1)}`,
  )
  await cornerPage.close()
  await editorialPage.close()

  /* Those pages may have left this tab in the background, where animations are throttled. */
  await page.bringToFront()

  await page.goto(osEntry, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)

  let current = await state()
  check(current.bare, 'bare ?app=1 mode')
  check(current.viewport[0] === WIDTH && current.viewport[1] === HEIGHT, 'exact 948x1048 viewport')
  check(current.screen.includes('lock-screen'), 'lock screen renders')
  const lockMotion = await page.evaluate(() => {
    const el = document.querySelector('.lock-screen')
    return el ? { name: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration } : null
  })
  check(lockMotion?.name === 'lockIn' && lockMotion?.duration === '0.35s', `lock transition consumes the long motion token: ${JSON.stringify(lockMotion)}`)
  await shot('01-lock')
  log('lock', JSON.stringify(current.viewport))

  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 700)
  current = await state()
  check(current.screen.includes('home-screen'), 'home after unlock')
  const motionTokens = await page.evaluate(() => {
    const os = getComputedStyle(document.querySelector('.os'))
    const track = getComputedStyle(document.querySelector('.pager-track'))
    return {
      short: os.getPropertyValue('--motion-duration-short').trim(),
      medium: os.getPropertyValue('--motion-duration-medium').trim(),
      long: os.getPropertyValue('--motion-duration-long').trim(),
      ease: os.getPropertyValue('--motion-ease-standard').trim(),
      decelerate: os.getPropertyValue('--motion-ease-decelerate').trim(),
      rest: os.getPropertyValue('--state-rest').trim(),
      hover: os.getPropertyValue('--state-hover').trim(),
      focus: os.getPropertyValue('--state-focus').trim(),
      pressed: os.getPropertyValue('--state-pressed').trim(),
      dragged: os.getPropertyValue('--state-dragged').trim(),
      trackDuration: track.transitionDuration,
      trackEase: track.transitionTimingFunction,
    }
  })
  check(motionTokens.short === '175ms' && motionTokens.medium === '250ms' && motionTokens.long === '350ms', `Material 2 duration scale is live on the shell: ${JSON.stringify(motionTokens)}`)
  check(motionTokens.ease === 'cubic-bezier(0.4, 0, 0.2, 1)' && motionTokens.decelerate === 'cubic-bezier(0, 0, 0.2, 1)', `Material 2 easing curves reach the shell: ${JSON.stringify(motionTokens)}`)
  check(
    motionTokens.rest === '0' &&
      motionTokens.hover === '0.08' &&
      motionTokens.focus === '0.1' &&
      motionTokens.pressed === '0.1' &&
      motionTokens.dragged === '0.16',
    `state-layer alphas are the M3 values: ${JSON.stringify(motionTokens)}`,
  )
  check(motionTokens.trackDuration === '0.25s' && motionTokens.trackEase === motionTokens.ease, `page change consumes the token duration and curve: ${JSON.stringify(motionTokens)}`)

  /* Keyboard reachability: Tab must land on a real control, and that focused
     control must paint the 10% focus layer via :focus-visible. */
  const focusable = '.app-launch, .dock-app, .shortcut, .q-tile, .settings-row.is-button'
  const tabTrace = []
  let keyboardFocus = false
  for (let i = 0; i < 40 && !keyboardFocus; i += 1) {
    await page.keyboard.press('Tab')
    const probe = await page.evaluate((selector) => {
      const el = document.activeElement
      return {
        tag: el?.tagName ?? null,
        className: typeof el?.className === 'string' ? el.className.slice(0, 48) : null,
        match: Boolean(el && el.matches && el.matches(selector)),
      }
    }, focusable)
    tabTrace.push(probe)
    keyboardFocus = probe.match
  }
  await page.waitForTimeout(260)
  const focusLayer = await page.evaluate((selector) => {
    const el = document.activeElement
    if (!el || !el.matches || !el.matches(selector)) return null
    return { className: el.className, opacity: getComputedStyle(el, '::after').opacity }
  }, focusable)
  check(
    keyboardFocus && focusLayer !== null && Math.abs(parseFloat(focusLayer.opacity) - 0.1) < 0.005,
    `keyboard focus reaches a control and paints the 10% focus layer: ${JSON.stringify(focusLayer)} after ${JSON.stringify(tabTrace.slice(0, 14))}`,
  )
  await shot('02-home')
  log('home', current.screen)

  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen', { timeout: 8000 })
  await page.waitForTimeout(500)
  const cards = await page.locator('.suggest-card').count()
  const drawerText = await page.locator('.drawer-suggest').innerText()
  check(cards > 0, 'suggestions present in drawer')
  await shot('03-drawer')
  log('drawer', `suggestions=${cards} ${JSON.stringify(drawerText)}`)

  await page.keyboard.press('Escape')
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 400)
  const homeWidgets = await page.locator('.home-widget-stack .home-widget').evaluateAll((els) => els.map((el) => el.getAttribute('data-widget')))
  check(JSON.stringify(homeWidgets) === JSON.stringify(['today']), `Home opens with one content-first widget, not a carousel of debug cards: ${JSON.stringify(homeWidgets)}`)
  check((await page.locator('.home-widget-stack .pager-dots span').count()) === 1, 'the single Home widget has one page indicator')
  await shot('04-home-widget')
  log('carousel', `home content widget ${JSON.stringify(homeWidgets)}`)

  const holdTarget = page.locator('.home-apps .app-launch').first()
  const holdBox = await holdTarget.boundingBox()
  check(Boolean(holdBox), 'home app tile available for long press')
  await page.mouse.move(holdBox.x + holdBox.width / 2, holdBox.y + holdBox.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
  await page.waitForTimeout(300)
  check(await page.locator('.home-screen.is-editing .edit-banner').count() === 1, 'long press enters edit mode')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  check(await page.locator('.home-screen.is-editing').count() === 0, 'Escape leaves edit mode')

  await page.keyboard.press('l')
  await page.waitForSelector('.lock-screen')
  await page.waitForTimeout(600)
  const lockPager = page.locator('.lock-pager').first()
  const lockBox = await lockPager.boundingBox()
  check(Boolean(lockBox), 'lock pager present')
  await page.mouse.move(lockBox.x + lockBox.width * 0.85, lockBox.y + lockBox.height * 0.22)
  await page.mouse.down()
  for (let i = 1; i <= 8; i += 1) {
    await page.mouse.move(lockBox.x + lockBox.width * (0.85 - (0.7 * i) / 8), lockBox.y + lockBox.height * 0.22)
  }
  await page.mouse.up()
  await page.waitForTimeout(800)
  const lockPage2 = await page.locator('.lock-pager .pager-page[aria-hidden="false"] .lock-widget-page').count()
  check(lockPage2 === 1, 'lock widget page 2 visible after swipe')
  await shot('05-lock-widgets')
  log('carousel', 'lock widgets page 2 visible')

  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 400)
  check(await page.locator('.home-settings').count() === 1, 'home exposes the launcher settings entry')
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  const appOpenMotion = await page.evaluate(() => {
    const el = document.querySelector('.app-host')
    return el ? { name: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration } : null
  })
  check(appOpenMotion?.name === 'appIn' && appOpenMotion?.duration === '0.175s', `app open consumes the short motion token: ${JSON.stringify(appOpenMotion)}`)
  const customizeRows = await page.locator('#settings-surface .settings-row').count()
  check(customizeRows >= 4, `settings opens on launcher customization shortcuts: ${customizeRows}`)
  await leaveSettings(page)
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 400)
  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.locator('.drawer-app[aria-label="Settings"]').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await page.waitForTimeout(500)
  const settingsNavigation = await page.evaluate(() => {
    const root = document.querySelector('.settings-app')
    const section = root?.querySelector('#settings-surface')
    return root && section
      ? {
          page: root.getAttribute('data-settings-page'),
          links: root.querySelectorAll('button[aria-label^="Open "]').length,
          width: section.clientWidth,
          scrollWidth: section.scrollWidth,
          jump: root.querySelectorAll('.settings-jump').length,
        }
      : null
  })
  check(settingsNavigation?.page === 'overview' && (settingsNavigation.links ?? 0) >= 9, `settings opens on a categorized directory: ${JSON.stringify(settingsNavigation)}`)
  check(settingsNavigation !== null && settingsNavigation.scrollWidth <= settingsNavigation.width + 1, `settings categories fit without clipping: ${JSON.stringify(settingsNavigation)}`)
  check(settingsNavigation?.jump === 0, 'settings directory replaces the long jump bar')
  check((await page.locator('.brightness-veil').count()) === 0, 'the shell never adds a black brightness veil over the UI')
  await settingsPage(page, 'Diagnostics and platform')
  const browserDiagnostics = await page.locator('#settings-widget-diagnostics').innerText()
  check(
    browserDiagnostics.includes('Browser preview — no native host') &&
      browserDiagnostics.includes('Inner screen') &&
      browserDiagnostics.includes('Cover screen'),
    `browser fallback exposes both surfaces with honest placeholders: ${JSON.stringify(browserDiagnostics.slice(0, 140))}`,
  )
  check(!/undefined|NaN/.test(browserDiagnostics), 'browser diagnostics never invent native values')
  check((await page.locator('#settings-platform').count()) === 1, 'settings exposes the in-app platform check')
  const platformJson = await page.locator('[data-platform-report]').textContent()
  const platformReport = JSON.parse(platformJson || '{}')
  check(Object.keys(platformReport.features || {}).length === 12, `platform report covers all features: ${Object.keys(platformReport.features || {}).length}`)
  check(
    Object.values(platformReport.features || {}).every((entry) => typeof entry.supported === 'boolean'),
    'platform report records a boolean for every feature',
  )
  check(Boolean(platformReport.device) && Boolean(platformReport.webview) && Boolean(platformReport.capturedAt), 'platform report names the engine and capture time')
  check((await page.locator('[data-platform-feature]').count()) === 12, 'platform check renders one row per feature')
  await shot('06-settings-default')

  await settingsPage(page, 'Appearance')
  await page.locator('button[aria-label="Apply Mint Terminal theme"]').click()
  await page.waitForTimeout(300)
  const presetState = await page.evaluate(() => ({
    preset: document.querySelector('.os')?.getAttribute('data-theme-preset'),
    icons: document.querySelector('.os')?.getAttribute('data-icon-style'),
    wall: document.querySelector('.os > .wallpaper')?.className ?? '',
    accent: getComputedStyle(document.querySelector('.os')).getPropertyValue('--accent').trim(),
  }))
  check(presetState.preset === 'terminal', 'theme preset updates the live launcher')
  check(presetState.icons === 'pixel', 'preset applies icon treatment')
  check(presetState.wall.includes('wall-grid'), 'preset applies its wallpaper')
  check(presetState.accent.toLowerCase() === '#62f3c3', 'preset applies its accent')

  await page.locator('[aria-label="Theme"] button').filter({ hasText: 'Light' }).click()
  await page.locator('input[type="color"]').evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, '#22d3ee')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.locator('[aria-label="Grid columns"] button').filter({ hasText: '2 up' }).click()
  await page.locator('[aria-label="Corner shape"] button').filter({ hasText: 'Sharp' }).click()
  await page.locator('[aria-label="Typeface"] button').filter({ hasText: 'Mono' }).click()
  await page.locator('button.wall-option').filter({ hasText: 'Rings' }).first().click()
  await settingsPage(page, 'Home and cover')
  await page.locator('button[role="switch"][aria-label="App labels"]').click()
  const homeSection = page.locator('.ui-section').filter({ has: page.locator('h3', { hasText: 'Home screen' }) })
  const widgetBlock = homeSection
    .locator('.settings-block')
    .filter({ has: page.locator('p.settings-label', { hasText: 'Home widgets' }) })
  log('custom-widgets', 'add Weather')
  await widgetBlock.locator('button.chip').filter({ hasText: 'Weather' }).first().click()
  log('custom-widgets', 'remove Today')
  await widgetBlock.locator('button.chip').filter({ hasText: 'Today' }).first().click()
  log('custom-widgets', 'add Now playing')
  await widgetBlock.locator('button.chip').filter({ hasText: 'Now playing' }).first().click()
  log('custom-widgets', 'add Calendar')
  await widgetBlock.locator('button.chip').filter({ hasText: 'Calendar' }).first().click()
  log('custom-widgets', 'add Activity')
  await widgetBlock.locator('button.chip').filter({ hasText: 'Activity' }).first().click()
  await page.waitForTimeout(700)
  const custom = await state()
  const themeDebug = await page.evaluate(() => {
    const os = document.querySelector('.os')
    const parse = (key) => {
      try {
        return JSON.parse(localStorage.getItem(key) || 'null')
      } catch {
        return null
      }
    }
    const doc = window.__lumenTheme?.get?.()
    return {
      inline: os?.style.getPropertyValue('--accent'),
      computed: getComputedStyle(os).getPropertyValue('--accent'),
      settings: (parse('lumen.settings.v1') || {}).accent,
      cover: (parse('lumen.theme.cover.v1') || {}).color?.accent,
      global: (parse('lumen.theme.v1') || {}).color?.accent,
      doc: doc?.color?.accent,
      bridge: typeof window.__lumenTheme,
    }
  })
  log('theme-debug', JSON.stringify(themeDebug))
  check(custom.theme === 'light', 'theme changed to light')
  check(custom.accent.toLowerCase() === '#22d3ee', `custom accent applied: ${JSON.stringify(themeDebug)}`)
  check(custom.settings.gridCols === 2, 'grid changed to 2 columns')
  check(custom.settings.corner === 'square', 'corner changed to sharp')
  check(custom.settings.font === 'mono', 'typeface changed to mono')
  check(custom.settings.appLabels === false, 'app labels turned off')
  check(custom.settings.wallpaper === 'rings', 'wallpaper changed')
  check(custom.settings.homeWidgets.includes('fitness'), 'home widget selection persisted')

  /* Customization · a picked image and the live preview are the same state. */
  await settingsPage(page, 'Appearance')
  const picked = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nQAAAABJRU5ErkJggg==',
    'base64',
  )
  await page.locator('input[type="file"][accept*="image"]').setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: picked })
  await page.waitForTimeout(1000)
  const pickedWall = await state()
  check(pickedWall.settings.wallpaper === 'custom' && pickedWall.settings.customWallpaper?.startsWith('data:image/'), 'a user-picked image becomes the wallpaper')
  check((await page.locator('.os > .wallpaper img').count()) === 1, 'the picked image is rendered behind the launcher')
  await page.locator('button.wall-option').filter({ hasText: 'Rings' }).first().click()
  await page.waitForTimeout(250)

  await page.locator('[aria-label="App icon shape"] button').filter({ hasText: 'Circle' }).click()
  await page.waitForTimeout(250)
  const shapeState = await page.evaluate(() => {
    const preview = document.querySelector('[data-theme-preview]')
    return {
      attr: document.querySelector('.os')?.getAttribute('data-icon-shape'),
      previewShape: preview?.getAttribute('data-preview-icon-shape'),
    }
  })
  check(shapeState.attr === 'circle', 'app icon shape applies to the live shell')
  check(shapeState.previewShape === 'circle', 'live preview follows the icon shape')

  await page.locator('[aria-label="Grid columns"] button').filter({ hasText: '4 up' }).click()
  await page.waitForTimeout(250)
  const densityPreview = await page.evaluate(() => ({
    cols: document.querySelector('[data-theme-preview]')?.getAttribute('data-preview-cols'),
    previewAccent: document.querySelector('[data-theme-preview]')?.getAttribute('data-preview-accent'),
    previewWall: document.querySelector('[data-theme-preview] .wallpaper')?.className ?? '',
    previewWidgets: document.querySelector('[data-theme-preview]')?.getAttribute('data-preview-widgets'),
    gridCols: JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}').gridCols,
  }))
  check(densityPreview.cols === '4' && densityPreview.gridCols === 4, 'live preview follows the home grid density')
  check(densityPreview.previewAccent.toLowerCase() === '#22d3ee', 'live preview follows the accent')
  check(densityPreview.previewWall.includes('rings'), 'live preview follows the wallpaper')
  check(Boolean(densityPreview.previewWidgets), 'live preview names the cover widget stack')
  await page.locator('[aria-label="Grid columns"] button').filter({ hasText: '2 up' }).click()
  await page.waitForTimeout(250)

  // Theme JSON: export, change the accent, import the same document back.
  await page.getByRole('button', { name: 'Export JSON' }).click()
  await page.waitForTimeout(250)
  const exportedTheme = await page.locator('[data-theme-export]').inputValue()
  check(exportedTheme.includes('"format": "lumen-theme"') && exportedTheme.includes('"iconShape": "circle"'), 'theme export contains the rendered customization')
  await page.locator('input[type="color"]').evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, '#ff0000')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.waitForTimeout(250)
  check((await state()).accent.toLowerCase() === '#ff0000', 'accent changes before the import')
  await page.locator('input[aria-label="Import theme file"]').setInputFiles({
    name: 'lumen-theme.json',
    mimeType: 'application/json',
    buffer: Buffer.from(exportedTheme),
  })
  await page.waitForTimeout(500)
  const imported = await state()
  check(imported.accent.toLowerCase() === '#22d3ee' && imported.settings.iconShape === 'circle', 'theme import restores the exact appearance state')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  await page.waitForTimeout(250)
  const reexportedTheme = await page.locator('[data-theme-export]').inputValue()
  check(reexportedTheme === exportedTheme, 'theme export/import round-trips byte-identically')

  // Folders: create one from the settings picker and prove it persists as a tile id.
  await settingsPage(page, 'Home and cover')
  const folderBlock = homeSection
    .locator('.settings-block')
    .filter({ has: page.locator('input[aria-label="Folder name"]') })
  await folderBlock.locator('input[aria-label="Folder name"]').fill('Daily')
  await folderBlock.locator('button.chip').filter({ hasText: 'Notes' }).click()
  await folderBlock.locator('button.chip').filter({ hasText: 'Clock' }).click()
  await folderBlock.getByRole('button', { name: 'Add folder to cover' }).click()
  await page.waitForTimeout(400)
  const withFolder = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1')))
  check(withFolder.folders?.length === 1, 'folder created from the settings picker')
  check(withFolder.folders?.[0]?.name === 'Daily', 'folder keeps the name given to it')
  check(
    withFolder.home.filter((id) => String(id).startsWith('folder:')).length === 1,
    'folder tile added to the home list',
  )

  // Quick settings: add a tile, move it, and confirm the stored order.
  await settingsPage(page, 'Notifications and quick')
  const quickSection = page.locator('.ui-section').filter({ has: page.locator('h3', { hasText: 'Quick settings' }) })
  await quickSection.locator('button.chip').filter({ hasText: 'Lock screen' }).click()
  await page.waitForTimeout(250)
  await quickSection.locator('button[aria-label="Move Lock screen up"]').click()
  await page.waitForTimeout(250)
  const withTiles = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1')))
  check(withTiles.quickTiles.includes('lock'), 'quick settings tile added')
  check(
    withTiles.quickTiles.indexOf('lock') === withTiles.quickTiles.length - 2,
    `quick settings tile moved up one slot: ${withTiles.quickTiles.join(',')}`,
  )
  await page.locator('.settings-scroll').evaluate((el) => { el.scrollTop = 0 })
  await page.waitForTimeout(300)
  await shot('07-settings-custom')
  log('custom', JSON.stringify({
    theme: custom.theme,
    accent: custom.accent,
    grid: custom.settings.gridCols,
    corner: custom.corner,
    font: custom.font,
    wallpaper: custom.settings.wallpaper,
    homeWidgets: custom.settings.homeWidgets,
  }))

  await leaveSettings(page)
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 600)
  const liveCircle = await page.evaluate(() => {
    const icon = document.querySelector('.home-apps .app-icon')
    return icon
      ? { radius: getComputedStyle(icon).borderRadius, width: icon.getBoundingClientRect().width }
      : null
  })
  check(
    Boolean(liveCircle) &&
      (liveCircle.radius === '50%' || Math.abs(parseFloat(liveCircle.radius) - liveCircle.width / 2) <= 1),
    `circle icons render a round silhouette on home: ${JSON.stringify(liveCircle)}`,
  )
  current = await state()
  check(current.grid.includes('cols-2'), 'home uses 2-column grid')
  check(current.labels === 0, 'home labels hidden')
  check((await page.locator('.folder-launch').count()) === 1, 'cover renders the folder tile')
  await page.locator('.folder-launch').first().click()
  await page.waitForSelector('.sheet[role="dialog"]', { timeout: 4000 })
  const folderAppsShown = await page.locator('.folder-sheet-grid .drawer-app').count()
  check(folderAppsShown === 2, `folder sheet lists both apps: ${folderAppsShown}`)
  await page.locator('.sheet-head button[aria-label="Close"]').click()
  await page.waitForTimeout(300)

  // The shade renders exactly the tiles chosen in Settings, in that order.
  await page.keyboard.press('q')
  await page.waitForSelector('.quick-panel', { timeout: 4000 })
  const shadeTiles = await page.locator('.quick-panel .q-tile').count()
  check(
    shadeTiles === withTiles.quickTiles.length,
    `shade renders every chosen tile: ${shadeTiles}/${withTiles.quickTiles.length}`,
  )
  check((await page.locator('.quick-panel .panel-tabs button').count()) === 3, 'quick shade exposes Alerts, Media and Quick tabs')
  check((await page.locator('.quick-panel .q-media-open').count()) === 1, 'quick shade keeps media in one compact entry, not a takeover')

  // In-place controls: no control opens a Settings surface in the demo path.
  const dndTile = page.locator('.quick-panel .q-tile').filter({ hasText: 'Do not disturb' }).first()
  const dndBefore = await dndTile.getAttribute('aria-pressed')
  await dndTile.click()
  await page.waitForTimeout(250)
  check((await dndTile.getAttribute('aria-pressed')) !== dndBefore, 'DND toggles in place')
  const torchTile = page.locator('.quick-panel .q-tile').filter({ hasText: 'Flashlight' }).first()
  const torchBefore = await torchTile.getAttribute('aria-pressed')
  await torchTile.click()
  await page.waitForTimeout(250)
  check((await torchTile.getAttribute('aria-pressed')) !== torchBefore, 'flashlight toggles in place')
  const volumeSlider = page.locator('.quick-panel input[aria-label="Media volume"]')
  await volumeSlider.fill('31')
  await page.waitForTimeout(200)
  check((await volumeSlider.inputValue()) === '31', 'media volume slider changes in place')
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
  await page.keyboard.press('q')
  await page.waitForTimeout(300)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('lumen:hardware-volume', { detail: { direction: 1 } })))
  await page.waitForSelector('.quick-panel', { timeout: 2000 })
  check(true, 'foreground volume key opens Lumen quick surface')
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null))
  await page.keyboard.press('q')
  await page.waitForTimeout(300)
  check(current.theme === 'light' && current.corner === 'square' && current.font === 'mono', 'home reflects custom theme')
  const clipped = await page.evaluate(() => {
    const currentPage = document.querySelector('.home-apps .pager-page[aria-hidden="false"]')
    const pageBox = currentPage?.querySelector('.home-grid-page')?.getBoundingClientRect()
    if (!pageBox || !currentPage) return ['missing grid page']
    return Array.from(currentPage.querySelectorAll('.app-icon')).flatMap((el) => {
      const rect = el.getBoundingClientRect()
      const outside = rect.top < pageBox.top - 1 || rect.bottom > pageBox.bottom + 1 || rect.left < pageBox.left - 1 || rect.right > pageBox.right + 1
      const notSquare = Math.abs(rect.width - rect.height) > 1 || rect.width < 100
      return outside || notSquare ? [`${Math.round(rect.width)}x${Math.round(rect.height)}`] : []
    })
  })
  check(clipped.length === 0, `2-column app icons are square and inside the grid: ${JSON.stringify(clipped)}`)
  await shot('08-home-custom')
  log('home-custom', JSON.stringify({ grid: current.grid, labels: current.labels, theme: current.theme, icons: 'square, unclipped' }))

  /* ---------------------------------------------------------------- */
  /*  Priority 1: every home-gear customization edits the live UI      */
  /* ---------------------------------------------------------------- */

  const editableBefore = await page.evaluate(() => ({
    spacing: getComputedStyle(document.querySelector('.home-grid-page')).rowGap,
    dock: Array.from(document.querySelectorAll('.dock .dock-app')).map((el) => el.getAttribute('aria-label')),
    pages: Array.from(document.querySelectorAll('.home-apps .pager-page')).map((page) =>
      Array.from(page.querySelectorAll('.app-launch')).map((el) => el.getAttribute('aria-label')),
    ),
  }))
  check(editableBefore.pages.length >= 2, `home exposes multiple pages to reorder: ${editableBefore.pages.length}`)
  check(editableBefore.dock.length >= 5, `dock renders its apps before reordering: ${JSON.stringify(editableBefore.dock)}`)

  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await page.waitForTimeout(400)
  await settingsPage(page, 'Home and cover')

  // Layout · spacing: a real slider that drives the grid's row gap.
  const spacingInput = page.locator('input[aria-label="Grid spacing"]')
  check((await spacingInput.count()) === 1, 'settings exposes grid spacing')
  await spacingInput.fill('22')
  await page.waitForTimeout(300)
  check(
    (await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1')).gridGap)) === 22,
    'grid spacing saves the chosen value',
  )

  // Layout · dock order: reorder the saved dock array itself.
  await page.locator('button[aria-label="Move Messages later in the dock"]').click()
  await page.waitForTimeout(300)
  const dockStored = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1')).dock)
  check(
    JSON.stringify(dockStored) === JSON.stringify(['music', 'camera', 'messages', 'settings']),
    `dock reorder is saved in order: ${JSON.stringify(dockStored)}`,
  )

  // Layout · page order: moving page 2 up rewrites the page chunks.
  check((await page.locator('button[aria-label="Move page 2 up"]').count()) === 1, 'settings exposes page order controls')
  await page.locator('button[aria-label="Move page 2 up"]').click()
  await page.waitForTimeout(300)
  check(
    (await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1')).home.length)) > 0,
    'page order control rewrites the saved home order',
  )

  // Accessibility · contrast.
  await settingsPage(page, 'Access and security')
  await page.locator('[aria-label="Contrast"] button').filter({ hasText: 'High' }).click()
  await page.waitForTimeout(300)
  check((await page.locator('.os').getAttribute('data-contrast')) === 'high', 'contrast mode updates the live shell')
  await leaveSettings(page)
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 300)
  const highShadow = await page.evaluate(() =>
    getComputedStyle(document.querySelector('.home-apps .app-icon')).boxShadow,
  )
  check(highShadow.includes('3px'), `high contrast hardens icon outlines: ${highShadow.slice(0, 70)}`)

  // Appearance · icon pack.
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(page, 'Appearance')
  await page.locator('[aria-label="Icon pack"] button').filter({ hasText: 'Soft' }).click()
  await page.waitForTimeout(300)
  check((await page.locator('.os').getAttribute('data-icon-style')) === 'soft', 'icon pack swaps the live icon treatment')

  // Gestures · swipe up/down remap the home surface.
  await settingsPage(page, 'Home and cover')
  await page.locator('[aria-label="Swipe up"] button').filter({ hasText: 'Quick' }).click()
  await page.locator('[aria-label="Swipe down"] button').filter({ hasText: 'Alerts' }).click()
  await page.waitForTimeout(300)
  check((await page.locator('.os').getAttribute('data-gesture-up')) === 'quick', 'swipe up gesture applies live')
  check((await page.locator('.os').getAttribute('data-gesture-down')) === 'notifications', 'swipe down gesture applies live')

  // Notifications · grouping by app.
  await settingsPage(page, 'Notifications and quick')
  const groupToggle = page.locator('button[role="switch"][aria-label="Group notifications by app"]')
  check((await groupToggle.getAttribute('aria-checked')) === 'false', 'grouping starts off')
  await groupToggle.click()
  await page.waitForTimeout(300)
  check((await groupToggle.getAttribute('aria-checked')) === 'true', 'grouping toggle turns on')

  // Lock screen · a different drawn clock face, seconds off, AOD off.
  await settingsPage(page, 'Lock screen')
  await page.locator('.clock-option').filter({ hasText: 'Analog' }).click()
  const secondsToggle = page.locator('button[role="switch"][aria-label="Show seconds"]')
  if ((await secondsToggle.getAttribute('aria-checked')) === 'true') await secondsToggle.click()
  const aodToggle = page.locator('button[role="switch"][aria-label="Always-on display"]')
  if ((await aodToggle.getAttribute('aria-checked')) === 'true') await aodToggle.click()
  await page.waitForTimeout(300)

  await leaveSettings(page)
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 600)
  const editableAfter = await page.evaluate(() => ({
    spacing: getComputedStyle(document.querySelector('.home-grid-page')).rowGap,
    contrast: document.querySelector('.os')?.getAttribute('data-contrast'),
    iconStyle: document.querySelector('.os')?.getAttribute('data-icon-style'),
    dock: Array.from(document.querySelectorAll('.dock .dock-app')).map((el) => el.getAttribute('aria-label')),
    pages: Array.from(document.querySelectorAll('.home-apps .pager-page')).map((page) =>
      Array.from(page.querySelectorAll('.app-launch')).map((el) => el.getAttribute('aria-label')),
    ),
  }))
  check(editableAfter.spacing === '22px', `grid spacing changes the rendered row gap: ${editableAfter.spacing}`)
  check(editableAfter.contrast === 'high', 'home renders the chosen contrast mode')
  check(editableAfter.iconStyle === 'soft', 'home renders the chosen icon pack')
  check(
    JSON.stringify(editableAfter.dock.slice(1, 5)) === JSON.stringify(['Music', 'Camera', 'Messages', 'Settings']),
    `home dock reflects the saved order: ${JSON.stringify(editableAfter.dock)}`,
  )
  check(
    JSON.stringify(editableAfter.pages.flat()) ===
      JSON.stringify([...editableBefore.pages[1], ...editableBefore.pages[0]]),
    `home pages swapped as whole chunks: ${JSON.stringify(editableAfter.pages)}`,
  )

  // Gesture remap: swipe up now opens quick settings, swipe down notifications.
  // Pointer events (not a mouse drag) so no compatibility click lands on the
  // panel scrim that the swipe itself just mounted.
  const performSwipe = (direction) => page.evaluate((dir) => {
    const el = document.querySelector('.home-screen')
    if (!el) throw new Error('home screen missing')
    const rect = el.getBoundingClientRect()
    const x = rect.left + rect.width * 0.5
    const from = rect.top + rect.height * (dir === 'up' ? 0.72 : 0.28)
    const to = rect.top + rect.height * (dir === 'up' ? 0.2 : 0.8)
    const fire = (type, y) => el.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 42,
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
    }))
    fire('pointerdown', from)
    for (let i = 1; i <= 10; i += 1) fire('pointermove', from + ((to - from) * i) / 10)
    fire('pointerup', to)
  }, direction)
  check(Boolean(await page.locator('.home-screen').boundingBox()), 'home screen available for gesture proof')
  await performSwipe('up')
  await page.waitForSelector('.quick-panel', { timeout: 4000 })
  check(true, 'swipe up follows the chosen Quick settings gesture')
  await page.keyboard.press('q')
  await page.waitForSelector('.quick-panel', { state: 'detached', timeout: 4000 })

  await performSwipe('down')
  await page.waitForSelector('.notif-panel', { timeout: 4000 })
  const groupedView = await page.evaluate(() => ({
    view: document.querySelector('.notif-list')?.getAttribute('data-notif-view'),
    groups: document.querySelectorAll('.notif-group').length,
    messages: document.querySelectorAll('.notif-group[data-notif-group="messages"] .notif-card').length,
  }))
  check(groupedView.view === 'grouped' && groupedView.groups >= 2, `shade groups notifications by app: ${JSON.stringify(groupedView)}`)
  check(groupedView.messages >= 2, `messages group keeps every card: ${groupedView.messages}`)
  check((await page.locator('.notif-panel .q-media').count()) === 0, 'notifications never host the media player')
  check((await page.locator('.notif-panel .panel-tabs button').count()) === 3, 'notification panel keeps all three shade destinations')
  await shot('37-notif-grouped')
  log('notif-grouped', JSON.stringify(groupedView))

  // Media is a peer destination, not a block that can displace notifications.
  await page.locator('.notif-panel .panel-tabs button').filter({ hasText: 'Media' }).click()
  await page.waitForSelector('.media-panel', { timeout: 4000 })
  check((await page.locator('.media-panel .notif-list').count()) === 0, 'media panel renders separately from notifications')
  check((await page.locator('.media-panel [data-media-sources] .media-source').count()) >= 1, 'media panel lists the active source')
  check((await page.locator('.media-panel [data-media-outputs] .media-output').count()) >= 1, 'media panel lists real audio outputs')
  check((await page.locator('.media-panel .media-manage').count()) === 1, 'media panel exposes Bluetooth and device output settings')
  await shot('38-media-panel')
  log('media-panel', 'source, output and Bluetooth route entry verified')
  await page.locator('.media-panel .panel-tabs button').filter({ hasText: 'Alerts' }).click()
  await page.waitForSelector('.notif-panel', { timeout: 4000 })
  check((await page.locator('.notif-panel .notif-list').count()) === 1, 'notifications are reachable again from the media panel')
  await page.keyboard.press('n')
  await page.waitForTimeout(400)

  // Restart proves every one of those edits survives.
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  const persistedEdit = await page.evaluate(() => ({
    settings: JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}'),
    contrast: document.querySelector('.os')?.getAttribute('data-contrast'),
    clockFace: document.querySelector('.lock-clock')?.getAttribute('data-clock-face'),
    gestureUp: document.querySelector('.os')?.getAttribute('data-gesture-up'),
    gestureDown: document.querySelector('.os')?.getAttribute('data-gesture-down'),
  }))
  check(persistedEdit.settings.gridGap === 22, 'grid spacing survives a reload')
  check(persistedEdit.contrast === 'high', 'contrast survives a reload')
  check(persistedEdit.settings.iconStyle === 'soft', 'icon pack survives a reload')
  check(persistedEdit.settings.clockFace === 'analog' && persistedEdit.clockFace === 'analog', 'lock clock face renders the saved analog face after reload')
  check(persistedEdit.settings.clockSeconds === false && persistedEdit.settings.aod === false, 'lock options survive a reload')
  check(persistedEdit.gestureUp === 'quick' && persistedEdit.gestureDown === 'notifications', 'gesture remap survives a reload')
  check(persistedEdit.settings.groupNotifications === true, 'notification grouping survives a reload')
  check(
    JSON.stringify(persistedEdit.settings.dock) === JSON.stringify(['music', 'camera', 'messages', 'settings']),
    'dock order survives a reload',
  )

  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 600)
  const restoredEdit = await page.evaluate(() => ({
    spacing: getComputedStyle(document.querySelector('.home-grid-page')).rowGap,
    dock: Array.from(document.querySelectorAll('.dock .dock-app')).map((el) => el.getAttribute('aria-label')),
    pages: Array.from(document.querySelectorAll('.home-apps .pager-page')).map((page) =>
      Array.from(page.querySelectorAll('.app-launch')).map((el) => el.getAttribute('aria-label')),
    ),
  }))
  check(restoredEdit.spacing === '22px', `reloaded home keeps the row gap: ${restoredEdit.spacing}`)
  check(
    JSON.stringify(restoredEdit.dock.slice(1, 5)) === JSON.stringify(['Music', 'Camera', 'Messages', 'Settings']),
    'reloaded home keeps the dock order',
  )
  check(
    JSON.stringify(restoredEdit.pages) === JSON.stringify(editableAfter.pages),
    'reloaded home keeps the page order',
  )
  await page.keyboard.press('n')
  await page.waitForSelector('.notif-panel', { timeout: 4000 })
  check(
    (await page.evaluate(() => document.querySelectorAll('.notif-group').length)) >= 2,
    'reloaded shade still groups notifications',
  )
  await page.keyboard.press('n')
  await page.waitForTimeout(300)

  // Restore the defaults the remaining suites were written against; the edits
  // above are already proven and persisted.
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(page, 'Home and cover')
  await page.locator('input[aria-label="Grid spacing"]').fill('12')
  await settingsPage(page, 'Access and security')
  await page.locator('[aria-label="Contrast"] button').filter({ hasText: 'Standard' }).click()
  await settingsPage(page, 'Home and cover')
  await page.locator('[aria-label="Swipe up"] button').filter({ hasText: 'Drawer' }).click()
  await page.locator('[aria-label="Swipe down"] button').filter({ hasText: 'Quick' }).click()
  await page.waitForTimeout(400)
  await leaveSettings(page)
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 500)
  check(
    (await page.evaluate(() => getComputedStyle(document.querySelector('.home-grid-page')).rowGap)) === '12px' &&
      (await page.locator('.os').getAttribute('data-contrast')) === 'standard' &&
      (await page.locator('.os').getAttribute('data-gesture-up')) === 'drawer' &&
      (await page.locator('.os').getAttribute('data-gesture-down')) === 'quick',
    'editable controls return to the baseline on demand',
  )

  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.locator('.drawer-app[aria-label="Layout"]').click()
  await page.waitForSelector('.layout-app', { timeout: 8000 })
  await page.waitForTimeout(500)

  const baselineWidgets = (await state()).settings.homeWidgets
  check(
    (await page.locator('[data-edit-layout-entry] [data-edit-layout]').count()) === 1,
    'Layout opens as a single edit-layout entry',
  )
  check(
    (await page.locator('.layout-stack, [data-catalog-widget], .layout-move-up, .layout-clock-option').count()) === 0,
    'Layout keeps no parallel widget-stack editor',
  )
  await shot('14-layout-editor')
  log('layout-editor', `entry only, stack ${JSON.stringify(baselineWidgets)}`)

  await page.locator('[data-edit-layout]').click()
  await page.waitForSelector('[data-canvas-editor]', { timeout: 5000 })
  const canvasNodes = await page.locator('[data-canvas-node]').count()
  check(canvasNodes >= 3, `the canvas lists every home layer: ${canvasNodes}`)
  await shot('15-layout-canvas')
  log('layout-canvas', `${canvasNodes} nodes`)

  const nodeRect = () => page.locator('[data-canvas-node]').first().evaluate((el) => `${el.style.left}/${el.style.top}`)
  const beforeDrag = await nodeRect()
  const dragTarget = page.locator('[data-canvas-node]').first()
  const dragBox = await dragTarget.boundingBox()
  await dragTarget.hover()
  await page.mouse.down()
  await page.mouse.move(dragBox.x + 30, dragBox.y + 24, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  check((await page.locator('[data-canvas-save-status]').innerText()).startsWith('Saved'), 'the canvas saves the drag to the layout document')
  const afterDrag = await nodeRect()
  check(afterDrag !== beforeDrag, `the dragged layer moved: ${beforeDrag} -> ${afterDrag}`)
  await shot('16-layout-stack')
  log('layout-canvas-drag', `${beforeDrag} -> ${afterDrag}`)

  await page.locator('.layout-done').click()
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 600)
  const untouchedHome = await readOrder('.home-widget-stack .home-widget')
  check(JSON.stringify(untouchedHome) === JSON.stringify(baselineWidgets), `the cover stack is untouched by the canvas: ${JSON.stringify(untouchedHome)}`)
  current = await state()
  check(JSON.stringify(current.settings.homeWidgets) === JSON.stringify(baselineWidgets), 'the canvas does not rewrite the widget stack')
  await shot('17-home-reordered')
  log('layout-applied', JSON.stringify(untouchedHome))

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  current = await state()
  check(current.theme === 'light' && current.settings.gridCols === 2 && current.settings.accent.toLowerCase() === '#22d3ee', 'settings survive reload')
  check(current.settings.iconShape === 'circle', 'app icon shape survives reload')
  check((await page.locator('.os').getAttribute('data-icon-shape')) === 'circle', 'reloaded shell draws the saved icon shape')
  await shot('09-persisted-lock')
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 600)
  current = await state()
  check(current.grid.includes('cols-2') && current.labels === 0, 'layout survives reload')
  check(current.settings.homeWidgets.includes('fitness'), 'widget selection survives reload')
  check(JSON.stringify(current.settings.homeWidgets) === JSON.stringify(baselineWidgets), 'the canvas leaves the widget stack version untouched')
  const restoredHome = await readOrder('.home-widget-stack .home-widget')
  check(JSON.stringify(restoredHome) === JSON.stringify(baselineWidgets), `cover widgets restored unchanged: ${JSON.stringify(restoredHome)}`)
  await shot('10-persisted-home')
  log('persisted', JSON.stringify({
    theme: current.theme,
    accent: current.accent,
    grid: current.grid,
    labels: current.labels,
    homeWidgets: current.settings.homeWidgets,
    clockFace: current.settings.clockFace,
  }))

  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.locator('.drawer-app[aria-label="Layout"]').click()
  await page.waitForSelector('.layout-app', { timeout: 8000 })
  await page.waitForTimeout(400)
  await page.locator('[data-edit-layout]').click()
  await page.waitForSelector('[data-canvas-editor]', { timeout: 5000 })
  const reopenedRect = await page.locator('[data-canvas-node]').first().evaluate((el) => `${el.style.left}/${el.style.top}`)
  check(reopenedRect === afterDrag, `the dragged layer survives a reload: ${afterDrag} vs ${reopenedRect}`)
  await shot('18-layout-persisted')
  log('layout-persisted', reopenedRect)
  await page.locator('.layout-done').click()
  await page.waitForSelector('.home-screen', { timeout: 8000 })

  /* Folded cover layout presets: proven last so the layout-editor baseline above
     stays deterministic. The reload below is the restart proof for this control. */
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(page, 'Appearance')
  await page.locator('[data-cover-layout="media"]').click()
  await page.waitForTimeout(350)
  const coverPreset = await page.evaluate(() => ({
    widgets: JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}').homeWidgets,
    previewWidgets: document.querySelector('[data-theme-preview]')?.getAttribute('data-preview-widgets'),
  }))
  check(JSON.stringify(coverPreset.widgets) === JSON.stringify(['music', 'battery', 'quick']), 'cover layout preset rewrites the widget stack')
  check(coverPreset.previewWidgets === 'music|battery|quick', 'cover layout preview renders the chosen preset')
  await leaveSettings(page)
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(page, 600)
  const presetHome = await readOrder('.home-widget-stack .home-widget')
  check(JSON.stringify(presetHome) === JSON.stringify(['music', 'battery', 'quick']), `folded cover renders the chosen layout: ${JSON.stringify(presetHome)}`)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 600)
  const presetAfterReload = await readOrder('.home-widget-stack .home-widget')
  check(JSON.stringify(presetAfterReload) === JSON.stringify(['music', 'battery', 'quick']), 'cover layout survives a restart')

  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')),
          enumerateDevices: () => Promise.resolve([]),
        },
      })
    } catch {
      // A real browser without a camera still takes the denied path.
    }
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.locator('.drawer-app[aria-label="Camera"]').click()
  await page.waitForSelector('.camera-app', { timeout: 8000 })
  await page.waitForTimeout(900)
  const deniedText = await page.locator('.camera-wait').innerText()
  check(deniedText.includes('Camera access is blocked'), 'camera denial message shown')
  await shot('11-camera-denied')
  log('camera-denied', JSON.stringify(deniedText))

  await page.locator('.camera-wait button').filter({ hasText: 'Demo viewfinder' }).click()
  await page.waitForSelector('.camera-demo', { timeout: 5000 })
  await page.waitForTimeout(400)
  const overlaps = await page.evaluate(() => {
    const meta = document.querySelector('.camera-demo-meta')?.getBoundingClientRect()
    const hint = document.querySelector('.camera-hint')?.getBoundingClientRect()
    if (!meta || !hint) return true
    return meta.bottom > hint.top && meta.top < hint.bottom && meta.right > hint.left && meta.left < hint.right
  })
  check(!overlaps, 'demo weather meta does not overlap the shutter hint')
  await shot('12-camera-demo')

  const photosBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.photos.v1') || '[]').length)
  await page.locator('button[aria-label="Take photo"]').click()
  await page.waitForTimeout(500)
  const photosAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.photos.v1') || '[]').length)
  const toast = await page.locator('.toast').first().innerText().catch(() => '')
  check(photosAfter === photosBefore + 1, 'demo shutter saved a frame')
  await shot('13-camera-saved')
  log('camera-demo', `photos ${photosBefore} -> ${photosAfter}; toast=${JSON.stringify(toast)}`)

  /* ------------------------------------------------------------------ */
  /*  Inner display: a second surface with its own persisted layout       */
  /* ------------------------------------------------------------------ */

  const mainPage = await context.newPage()
  await mainPage.setViewportSize({ width: 1080, height: 2400 })
  mainPage.on('console', (message) => {
    if (message.type() === 'error') errors.push(`main console: ${message.text()}`)
  })
  mainPage.on('pageerror', (error) => errors.push(`main pageerror: ${error.message}`))
  await mainPage.goto(`${osEntry}&surface=main`, { waitUntil: 'networkidle' })
  await mainPage.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(mainPage, 2200)

  const mainLock = await mainPage.evaluate(() => ({
    surface: document.querySelector('.os')?.getAttribute('data-surface'),
    viewport: [innerWidth, innerHeight],
    clock: Boolean(document.querySelector('.lock-screen .lock-clock')),
    notifs: Boolean(document.querySelector('.lock-notifs')),
    height: document.querySelector('.os')?.getBoundingClientRect().height ?? 0,
  }))
  check(mainLock.surface === 'main', 'main activity renders the main surface')
  check(mainLock.viewport[0] === 1080 && mainLock.viewport[1] === 2400, 'main screen runs at 1080x2400')
  check(mainLock.clock, 'main lock screen renders a clock face')
  check(mainLock.notifs, 'main lock screen renders notification previews')
  check(mainLock.height > 1800, `main canvas fills phone height: ${Math.round(mainLock.height)}px`)
  await mainPage.screenshot({ path: join(OUT, '19-main-lock.png'), animations: 'disabled' })
  log('main-lock', JSON.stringify(mainLock))

  await mainPage.locator('.unlock-pill').click()
  await mainPage.waitForSelector('.home-screen', { timeout: 8000 })
  await settleAnimations(mainPage, 700)
  const mainHomeState = await mainPage.evaluate(() => {
    const os = document.querySelector('.os')
    const pageBox = os?.querySelector('.home-grid-page')?.getBoundingClientRect()
    return {
      screen: os?.querySelector('.screen')?.className ?? null,
      pages: os?.querySelectorAll('.home-grid-page').length ?? 0,
      dots: os?.querySelectorAll('.home-apps .pager-dots span').length ?? 0,
      dock: os?.querySelectorAll('.dock .dock-app').length ?? 0,
      pageHeight: pageBox?.height ?? 0,
      overflow: os ? os.scrollHeight > os.clientHeight + 2 : true,
      mainKey: Boolean(localStorage.getItem('lumen.settings.main.v1')),
      coverKey: Boolean(localStorage.getItem('lumen.settings.v1')),
    }
  })
  check(mainHomeState.screen.includes('home-screen'), 'main home screen renders')
  check(mainHomeState.pages >= 2, `main home grid has multiple pages: ${mainHomeState.pages}`)
  check(mainHomeState.dots === mainHomeState.pages, `main page indicators match pages: ${mainHomeState.dots}/${mainHomeState.pages}`)
  check(mainHomeState.dock >= 4, `main dock renders apps: ${mainHomeState.dock}`)
  check(mainHomeState.pageHeight > 600, `main grid uses the tall canvas: ${Math.round(mainHomeState.pageHeight)}px per page`)
  check(!mainHomeState.overflow, 'main shell does not overflow its canvas')
  check(mainHomeState.coverKey && mainHomeState.mainKey, 'both surfaces keep separate settings keys')
  await mainPage.screenshot({ path: join(OUT, '20-main-home.png'), animations: 'disabled' })
  log('main-home', JSON.stringify(mainHomeState))

  // The inner surface must fill the window Android actually gives it, not a
  // fixed 1080:2400 ratio. A shorter window has to reflow instead of letterbox.
  const responsivePage = await context.newPage()
  await responsivePage.setViewportSize({ width: 1080, height: 2000 })
  await responsivePage.goto(`${osEntry}&surface=main`, { waitUntil: 'networkidle' })
  await responsivePage.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(responsivePage, 1900)
  const responsiveLock = await responsivePage.evaluate(() => {
    const os = document.querySelector('.os')
    return {
      displayed: os?.getBoundingClientRect().height ?? 0,
      design: os ? os.getBoundingClientRect().height / Number(os.style.transform.match(/scale\(([^)]+)\)/)?.[1] ?? 1) : 0,
      mode: os?.getAttribute('data-responsive'),
      clock: Boolean(document.querySelector('.lock-clock')),
      overflow: os ? os.scrollWidth > os.clientWidth + 2 : true,
    }
  })
  check(responsiveLock.mode === 'fill', 'inner screen declares a responsive fill mode')
  check(Math.abs(responsiveLock.displayed - 2000) < 3, `inner screen fills a 2000 px window: ${Math.round(responsiveLock.displayed)}px`)
  check(responsiveLock.design < mainLock.height - 100, `inner layout height follows the window: ${Math.round(responsiveLock.design)} < ${Math.round(mainLock.height)}`)
  check(responsiveLock.clock, 'responsive inner window keeps the lock clock')
  check(!responsiveLock.overflow, 'responsive inner window does not overflow horizontally')
  await responsivePage.close()

  // Probe both a short and an extreme-tall inner window. The canvas must fill
  // the live window, keep the lock screen usable, and leave the home grid
  // inside its own page rather than clipping content.
  for (const height of [1600, 3200]) {
    const extremePage = await context.newPage()
    await extremePage.setViewportSize({ width: 1080, height })
    await extremePage.goto(`${osEntry}&surface=main`, { waitUntil: 'networkidle' })
    await extremePage.waitForSelector('.lock-screen', { timeout: 15000 })
    await settleAnimations(extremePage, 1900)
    const extremeLock = await extremePage.evaluate(() => {
      const os = document.querySelector('.os')
      const lock = document.querySelector('.lock-screen')
      return {
        displayed: os?.getBoundingClientRect().height ?? 0,
        lockHeight: lock?.getBoundingClientRect().height ?? 0,
        mode: os?.getAttribute('data-responsive'),
        clock: Boolean(document.querySelector('.lock-clock')),
        overflowX: os ? os.scrollWidth > os.clientWidth + 2 : true,
      }
    })
    check(extremeLock.mode === 'fill', `${height}px inner window declares fill mode`)
    check(Math.abs(extremeLock.displayed - height) < 3, `${height}px inner window fills the canvas: ${Math.round(extremeLock.displayed)}px`)
    check(extremeLock.clock && extremeLock.lockHeight > height * 0.8, `${height}px inner lock screen keeps its clock and height: ${Math.round(extremeLock.lockHeight)}px`)
    check(!extremeLock.overflowX, `${height}px inner window does not overflow horizontally`)
    await extremePage.locator('.unlock-pill').click()
    await extremePage.waitForSelector('.home-screen', { timeout: 8000 })
    await settleAnimations(extremePage, 500)
    const extremeHome = await extremePage.evaluate(() => {
      const os = document.querySelector('.os')
      const page = document.querySelector('.home-apps .pager-page[aria-hidden="false"] .home-grid-page')
      return {
        overflow: os ? os.scrollHeight > os.clientHeight + 2 : true,
        pageHeight: page?.getBoundingClientRect().height ?? 0,
        pages: document.querySelectorAll('.home-grid-page').length,
        dock: document.querySelectorAll('.dock .dock-app').length,
      }
    })
    check(!extremeHome.overflow, `${height}px inner home stays inside the canvas`)
    check(extremeHome.pageHeight > 300 && extremeHome.pages >= 2 && extremeHome.dock >= 4, `${height}px inner grid and dock remain usable: ${JSON.stringify(extremeHome)}`)
    if (height === 3200) await extremePage.screenshot({ path: join(OUT, '36-main-extreme.png'), animations: 'disabled' })
    await extremePage.close()
    log('inner-extreme', `${height}px lock=${Math.round(extremeLock.lockHeight)} homePage=${Math.round(extremeHome.pageHeight)}`)
  }

  await mainPage.locator('button[aria-label="All apps"]').click()
  await mainPage.waitForSelector('.drawer-screen')
  await mainPage.locator('.drawer-app[aria-label="Settings"]').click()
  await mainPage.waitForSelector('.settings-app', { timeout: 8000 })
  await mainPage.waitForTimeout(500)
  const mainHeader = await mainPage.locator('.app-head').innerText()
  check(mainHeader.includes('Inner screen'), `settings say which screen they edit: ${JSON.stringify(mainHeader)}`)
  await settingsPage(mainPage, 'Home and cover')

  const mainHomeSection = mainPage.locator('.ui-section').filter({ has: mainPage.locator('h3', { hasText: 'Home screen' }) })
  const mainFolderBlock = mainHomeSection
    .locator('.settings-block')
    .filter({ has: mainPage.locator('input[aria-label="Folder name"]') })
  await mainFolderBlock.locator('input[aria-label="Folder name"]').fill('InnerOnly')
  await mainFolderBlock.locator('button.chip').filter({ hasText: 'Notes' }).click()
  await mainFolderBlock.locator('button.chip').filter({ hasText: 'Clock' }).click()
  await mainFolderBlock.getByRole('button', { name: 'Add folder to cover' }).click()
  await mainPage.waitForTimeout(400)

  await mainHomeSection.locator('button.chip').filter({ hasText: 'World clock' }).click()
  await mainPage.waitForTimeout(300)

  const mainHiddenBlock = mainHomeSection.locator('.settings-block').filter({ hasText: 'Hidden apps' })
  await mainHiddenBlock.locator('button.chip').filter({ hasText: 'Notes' }).click()
  await mainPage.waitForTimeout(400)

  const mainAppsBlock = mainHomeSection.locator('.settings-block').filter({ hasText: 'Apps on the inner screen' })
  for (const name of ['Weather', 'Calendar', 'Photos', 'Music', 'Camera', 'Calculator']) {
    await mainAppsBlock.locator('button.chip').filter({ hasText: name }).click()
  }
  await mainPage.waitForTimeout(300)

  const surfaceKeys = await mainPage.evaluate(() => ({
    main: JSON.parse(localStorage.getItem('lumen.settings.main.v1') || '{}'),
    cover: JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}'),
  }))
  check(surfaceKeys.main.folders?.length === 1, 'folder saved on the main surface')
  check(surfaceKeys.main.folders[0].name === 'InnerOnly', 'main folder keeps its name')
  check(
    surfaceKeys.cover.folders?.length === 1 && surfaceKeys.cover.folders[0].name === 'Daily',
    `main folder does not appear on the cover: ${JSON.stringify(surfaceKeys.cover.folders?.map((f) => f.name))}`,
  )
  check(surfaceKeys.main.homeWidgets.includes('world'), 'widget saved on the main surface')
  check(!surfaceKeys.cover.homeWidgets.includes('world'), 'main widget is absent from the cover stack')
  check(!surfaceKeys.main.homeWidgets.includes('fitness'), 'cover-only widget is absent from the main stack')
  check(surfaceKeys.main.hidden.includes('notes'), 'hidden app saved on the main surface')
  check(!surfaceKeys.cover.hidden.includes('notes'), 'hiding an app on main does not hide it on the cover')

  await leaveSettings(mainPage)
  await mainPage.waitForSelector('.home-screen')
  await settleAnimations(mainPage, 500)
  check((await mainPage.locator('.folder-launch').count()) === 1, 'main cover grid renders the main folder tile')

  await mainPage.locator('button[aria-label="All apps"]').click()
  await mainPage.waitForSelector('.drawer-screen')
  const mainDrawerNotes = await mainPage.locator('.drawer-app[aria-label="Notes"]').count()
  check(mainDrawerNotes === 0, 'main drawer respects hidden apps')
  await mainPage.locator('.drawer-app[aria-label="Clock"]').first().click()
  await mainPage.waitForSelector('.app-host', { timeout: 8000 })
  const launched = await mainPage.evaluate(() => document.querySelector('.app-host')?.className ?? '')
  check(launched.includes('app-clock'), `main drawer launches apps: ${launched}`)
  await mainPage.keyboard.press('Escape')
  await mainPage.waitForSelector('.home-screen')

  await mainPage.keyboard.press('l')
  await mainPage.waitForSelector('.lock-screen')
  check((await mainPage.locator('.lock-screen .lock-clock').count()) === 1, 'main lock screen opens again from the keyboard')

  await page.goto(osEntry, { waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2000)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 500)
  check((await page.locator('.folder-launch').count()) === 1, 'cover still renders its own folder after the main edit')
  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  check(
    (await page.locator('.drawer-app[aria-label="Notes"]').count()) > 0,
    'cover drawer still shows the app hidden on main',
  )
  const coverKeys = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}'))
  check(coverKeys.folders?.[0]?.name === 'Daily', 'cover folder name unchanged by the main edit')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.home-screen')

  /* ------------------------------------------------------------------ */
  /*  Smart drawer: categories, search, hidden apps, surface density     */
  /* ------------------------------------------------------------------ */

  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.waitForTimeout(500)
  let coverCategories = await readCategories(page)
  const coverCategoryTotal = coverCategories.reduce((sum, group) => sum + group.count, 0)
  const coverTileCount = await page.locator('.drawer-app').count()
  check(coverCategories.length === 8, `drawer auto-builds 8 categories: ${coverCategories.map((g) => g.key).join(',')}`)
  check(
    coverCategoryTotal === coverTileCount && coverTileCount === 15,
    `category counts cover every app exactly once: ${coverCategoryTotal}/${coverTileCount}`,
  )
  const essentialGroup = coverCategories.find((group) => group.key === 'Essentials')
  const toolGroup = coverCategories.find((group) => group.key === 'Tools')
  check(
    Boolean(essentialGroup) && essentialGroup.count === 3 && ['Clock', 'Weather', 'Calendar'].every((name) => essentialGroup.apps.includes(name)),
    `Essentials contains Clock, Weather and Calendar: ${JSON.stringify(essentialGroup)}`,
  )
  check(
    Boolean(toolGroup) && toolGroup.count === 3 && ['Notes', 'Calculator', 'Wallet'].every((name) => toolGroup.apps.includes(name)),
    `Tools contains Notes, Calculator and Wallet: ${JSON.stringify(toolGroup)}`,
  )
  check(
    (await page.locator('.drawer-jump').count()) === coverCategories.length,
    'every category has a jump chip with its count',
  )
  await shot('21-cover-autocategories')

  await page.locator('.drawer-jump').filter({ hasText: 'Tools' }).click()
  await page.waitForTimeout(700)
  const jumpedToTools = await page.evaluate(() => {
    const scroll = document.querySelector('.drawer-scroll')
    const section = document.querySelector('[data-category="Tools"]')
    if (!scroll || !section) return { ok: false, top: -1, scrollTop: -1 }
    const view = scroll.getBoundingClientRect()
    const box = section.getBoundingClientRect()
    return { ok: box.top >= view.top - 4 && box.top < view.top + 220, top: box.top - view.top, scrollTop: scroll.scrollTop }
  })
  check(jumpedToTools.ok, `category jump brings Tools into view: ${JSON.stringify(jumpedToTools)}`)
  await shot('22-cover-category-jump')

  const coverSearch = page.locator('.drawer-search input')
  await coverSearch.fill('calc')
  await page.waitForTimeout(300)
  const calcResults = await page.locator('.drawer-result-name').allInnerTexts()
  check(calcResults.includes('Calculator'), `drawer search finds a partial app name: ${JSON.stringify(calcResults)}`)
  await shot('23-cover-search')
  await coverSearch.press('Enter')
  await page.waitForSelector('.app-calculator', { timeout: 8000 })
  check((await page.locator('.app-host').getAttribute('class'))?.includes('app-calculator'), 'Enter launches the first search result')
  await shot('24-cover-search-launch')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.home-screen')

  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.home-screen')
  await page
    .waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'All apps', null, { timeout: 2500 })
    .catch(() => {})
  const drawerReturnFocus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  check(drawerReturnFocus === 'All apps', `closing the drawer restores focus: ${JSON.stringify(drawerReturnFocus)}`)

  await page.locator('button[aria-label="Search apps and settings"]').click()
  await page.waitForSelector('.drawer-screen')
  await page
    .waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Search apps and settings', null, { timeout: 2500 })
    .catch(() => {})
  const searchFocus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  check(searchFocus === 'Search apps and settings', `home search opens with the field focused: ${JSON.stringify(searchFocus)}`)
  const homeSearch = page.locator('.drawer-search input')
  await homeSearch.fill('wifi')
  await page.waitForTimeout(300)
  const wifiResults = await page.locator('.drawer-result-name').allInnerTexts()
  check(wifiResults.includes('Quick settings & connectivity'), `search matches launcher settings: ${JSON.stringify(wifiResults)}`)
  await shot('25-cover-home-search')
  await homeSearch.press('Enter')
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await page.waitForTimeout(700)
  const settingsJump = await page.evaluate(() => {
    const scroll = document.querySelector('.settings-scroll')
    const target = document.querySelector('#settings-quick')
    const box = target?.getBoundingClientRect()
    return {
      ok: Boolean(scroll && box && box.top >= 0 && box.top < innerHeight * 0.6 && scroll.scrollTop > 0),
      top: box?.top ?? -1,
      scrollTop: scroll?.scrollTop ?? -1,
    }
  })
  check(settingsJump.ok, `settings search opens its destination: ${JSON.stringify(settingsJump)}`)
  await leaveSettings(page)
  await page.waitForSelector('.home-screen')

  /* Rename and disable a category, shrink icons, and hide an app in one pass. */
  await page.locator('button[aria-label="All apps"]').click()
  await page.locator('.drawer-app[aria-label="Settings"]').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await page.waitForTimeout(400)
  await settingsPage(page, 'Home and cover')
  await page.locator('[aria-label="Icon size"] button').filter({ hasText: 'S' }).click()
  const categoryBlock = page.locator('.settings-block').filter({ hasText: 'Drawer categories' })
  await categoryBlock.locator('input[aria-label="Rename Essentials category"]').fill('Basics')
  await page.waitForTimeout(300)
  await page.locator('button[aria-label="Disable People category"]').click()
  const coverHiddenBlock = page.locator('.settings-block').filter({ hasText: 'Hidden apps' })
  await coverHiddenBlock.locator('button.chip').filter({ hasText: 'Wallet' }).click()
  await page.waitForTimeout(400)
  const editedCover = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}'))
  check(editedCover.iconSize === 'small', `cover icon size saved independently: ${editedCover.iconSize}`)
  check(editedCover.categoryNames?.Essentials === 'Basics', 'category rename saved')
  check(editedCover.disabledCategories?.includes('People'), 'category disable saved')
  check(editedCover.hidden?.includes('wallet'), 'app hidden on the cover')
  await leaveSettings(page)
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 500)
  const coverDensity = await page.evaluate(() => {
    const os = document.querySelector('.os')
    return {
      iconSize: os?.getAttribute('data-icon-size'),
      grid: document.querySelector('.home-grid')?.className ?? '',
      labels: document.querySelectorAll('.home-apps .app-label').length,
      overflow: os ? os.scrollHeight > os.clientHeight + 2 : true,
    }
  })
  check(coverDensity.iconSize === 'small' && coverDensity.grid.includes('cols-2') && coverDensity.labels === 0, `cover density is independent: ${JSON.stringify(coverDensity)}`)
  check(!coverDensity.overflow, 'cover layout still fits after shrinking icons')
  await shot('26-cover-home-small')

  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.waitForTimeout(300)
  coverCategories = await readCategories(page)
  const renamedGroup = coverCategories.find((group) => group.key === 'Essentials')
  const otherGroup = coverCategories.find((group) => group.key === 'Other')
  check(renamedGroup?.label === 'Basics' && renamedGroup.apps.includes('Clock'), `renamed category appears in the drawer: ${JSON.stringify(renamedGroup)}`)
  check(!coverCategories.some((group) => group.key === 'People'), 'disabled category is removed from the drawer')
  check(otherGroup?.apps.includes('Messages'), 'disabled category apps stay reachable in Other')
  check((await page.locator('.drawer-app[aria-label="Wallet"]').count()) === 0, 'hidden app is absent from the drawer')
  await shot('27-cover-edited-drawer')
  const coverDrawerSearch = page.locator('.drawer-search input')
  await coverDrawerSearch.fill('wallet')
  await page.waitForTimeout(300)
  const walletSearchNames = await page.locator('.drawer-result-name').allInnerTexts()
  check(!walletSearchNames.includes('Wallet'), 'hidden app is absent from search results')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.home-screen')

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await settleAnimations(page, 500)
  const restoredCoverDensity = await page.evaluate(() => ({
    iconSize: document.querySelector('.os')?.getAttribute('data-icon-size'),
    grid: document.querySelector('.home-grid')?.className ?? '',
    labels: document.querySelectorAll('.home-apps .app-label').length,
  }))
  check(restoredCoverDensity.iconSize === 'small' && restoredCoverDensity.grid.includes('cols-2') && restoredCoverDensity.labels === 0, 'cover density survives a restart')
  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.waitForTimeout(300)
  coverCategories = await readCategories(page)
  check(coverCategories.find((group) => group.key === 'Essentials')?.label === 'Basics', 'renamed category survives a restart')
  check(!coverCategories.some((group) => group.key === 'People'), 'disabled category stays disabled after restart')
  check(coverCategories.find((group) => group.key === 'Other')?.apps.includes('Messages'), 'Other still holds the disabled group after restart')
  check((await page.locator('.drawer-app[aria-label="Wallet"]').count()) === 0, 'hidden app stays hidden after restart')
  await shot('28-cover-persisted')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.home-screen')

  /* Restore the hidden app and prove it returns after another restart. */
  await page.locator('button[aria-label="All apps"]').click()
  await page.locator('.drawer-app[aria-label="Settings"]').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(page, 'Home and cover')
  const restoreHiddenBlock = page.locator('.settings-block').filter({ hasText: 'Hidden apps' })
  await restoreHiddenBlock.locator('button.chip').filter({ hasText: 'Wallet' }).click()
  await leaveSettings(page)
  await page.waitForSelector('.home-screen')
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('button[aria-label="All apps"]').click()
  await page.waitForSelector('.drawer-screen')
  await page.waitForTimeout(300)
  check((await page.locator('.drawer-app[aria-label="Wallet"]').count()) === 1, 'restored app returns after restart')
  await shot('29-cover-restored')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.home-screen')

  /* Inner screen: its own categories, search, grid density and icon size. */
  await mainPage.locator('.unlock-pill').click()
  await mainPage.waitForSelector('.home-screen')
  await mainPage.locator('button[aria-label="All apps"]').click()
  await mainPage.waitForSelector('.drawer-screen')
  await mainPage.waitForTimeout(500)
  let mainCategories = await readCategories(mainPage)
  const mainTools = mainCategories.find((group) => group.key === 'Tools')
  const mainCategoryTotal = mainCategories.reduce((sum, group) => sum + group.count, 0)
  const mainTileCount = await mainPage.locator('.drawer-app').count()
  check(mainCategories.length === 8, `inner drawer auto-builds categories: ${mainCategories.map((g) => g.key).join(',')}`)
  check(
    Boolean(mainTools) && !mainTools.apps.includes('Notes') && mainTools.apps.includes('Calculator'),
    `inner categories honor the hidden set: ${JSON.stringify(mainTools)}`,
  )
  check(mainCategoryTotal === mainTileCount && mainTileCount === 14, `inner category counts cover all visible apps: ${mainCategoryTotal}/${mainTileCount}`)
  await mainPage.screenshot({ path: join(OUT, '30-main-drawer.png'), animations: 'disabled' })
  log('shot', '30-main-drawer')
  await mainPage.keyboard.press('Escape')
  await mainPage.waitForSelector('.home-screen')
  await mainPage.locator('button[aria-label="All apps"]').click()
  await mainPage.waitForSelector('.drawer-screen')
  const mainSearch = mainPage.locator('.drawer-search input')
  await mainSearch.fill('notes')
  await mainPage.waitForTimeout(300)
  const mainNoteHits = await mainPage.locator('.drawer-result-name').allInnerTexts()
  check(!mainNoteHits.includes('Notes'), 'inner search hides the hidden app')
  await mainSearch.fill('clock')
  await mainPage.waitForTimeout(300)
  const mainClockHits = await mainPage.locator('.drawer-result-name').allInnerTexts()
  check(mainClockHits.includes('Clock'), `inner search finds a prefix: ${JSON.stringify(mainClockHits)}`)
  await mainPage.screenshot({ path: join(OUT, '31-main-search.png'), animations: 'disabled' })
  log('shot', '31-main-search')
  await mainSearch.press('Enter')
  await mainPage.waitForSelector('.app-clock', { timeout: 8000 })
  check((await mainPage.locator('.app-host').getAttribute('class'))?.includes('app-clock'), 'inner Enter launches the search result')
  await mainPage.keyboard.press('Escape')
  await mainPage.waitForSelector('.home-screen')

  await mainPage.locator('button[aria-label="All apps"]').click()
  await mainPage.waitForSelector('.drawer-screen')
  await mainPage.locator('.drawer-app[aria-label="Settings"]').click()
  await mainPage.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(mainPage, 'Appearance')
  await mainPage.locator('[aria-label="Grid columns"] button').filter({ hasText: '4 up' }).click()
  await mainPage.waitForTimeout(300)
  await settingsPage(mainPage, 'Home and cover')
  const mainLabels = mainPage.locator('button[role="switch"][aria-label="App labels"]')
  if ((await mainLabels.getAttribute('aria-checked')) === 'false') await mainLabels.click()
  await mainPage.locator('[aria-label="Icon size"] button').filter({ hasText: 'L' }).click()
  await mainPage.waitForTimeout(500)
  await leaveSettings(mainPage)
  await mainPage.waitForSelector('.home-screen')
  await settleAnimations(mainPage, 500)
  const mainDensity = await mainPage.evaluate(() => {
    const os = document.querySelector('.os')
    const currentPage = document.querySelector('.home-apps .pager-page[aria-hidden="false"]')
    const pageBox = currentPage?.querySelector('.home-grid-page')?.getBoundingClientRect()
    const icons = currentPage ? Array.from(currentPage.querySelectorAll('.app-icon')) : []
    const clipped = icons.filter((el) => {
      const rect = el.getBoundingClientRect()
      return !pageBox || rect.top < pageBox.top - 1 || rect.bottom > pageBox.bottom + 1 || rect.left < pageBox.left - 1 || rect.right > pageBox.right + 1
    }).length
    return {
      iconSize: os?.getAttribute('data-icon-size'),
      grid: document.querySelector('.home-grid')?.className ?? '',
      labels: document.querySelectorAll('.home-apps .app-label').length,
      icons: icons.length,
      overflow: os ? os.scrollHeight > os.clientHeight + 2 : true,
      clipped,
    }
  })
  check(mainDensity.iconSize === 'large' && mainDensity.grid.includes('cols-4'), `inner grid density and icon size changed: ${JSON.stringify(mainDensity)}`)
  check(mainDensity.icons > 0 && mainDensity.labels > 0, `inner large grid renders labeled apps: ${JSON.stringify(mainDensity)}`)
  check(!mainDensity.overflow && mainDensity.clipped === 0, `inner large icons fit the tall canvas: ${JSON.stringify(mainDensity)}`)
  await mainPage.screenshot({ path: join(OUT, '32-main-grid-large.png'), animations: 'disabled' })
  log('shot', '32-main-grid-large')

  await mainPage.reload({ waitUntil: 'networkidle' })
  await mainPage.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(mainPage, 2200)
  await mainPage.locator('.unlock-pill').click()
  await mainPage.waitForSelector('.home-screen')
  await settleAnimations(mainPage, 500)
  const mainPersisted = await mainPage.evaluate(() => ({
    iconSize: document.querySelector('.os')?.getAttribute('data-icon-size'),
    grid: document.querySelector('.home-grid')?.className ?? '',
    labels: document.querySelectorAll('.home-apps .app-label').length,
    folders: document.querySelectorAll('.folder-launch').length,
  }))
  check(mainPersisted.iconSize === 'large' && mainPersisted.grid.includes('cols-4') && mainPersisted.labels > 0, 'inner density survives a restart')
  check(mainPersisted.folders === 1, 'inner folder survives the density restart')
  await mainPage.screenshot({ path: join(OUT, '33-main-grid-persisted.png'), animations: 'disabled' })
  log('shot', '33-main-grid-persisted')

  const coverUnaffected = await page.evaluate(() => ({
    iconSize: document.querySelector('.os')?.getAttribute('data-icon-size'),
    grid: document.querySelector('.home-grid')?.className ?? '',
    labels: document.querySelectorAll('.home-apps .app-label').length,
  }))
  check(
    coverUnaffected.iconSize === 'small' && coverUnaffected.grid.includes('cols-2') && coverUnaffected.labels === 0,
    `inner density changes do not touch the cover: ${JSON.stringify(coverUnaffected)}`,
  )

  // Real touch, scaled phone viewports. This runs in the default verify path.
  await runTouchSuite({ browser, base: osEntry, check, log, OUT })

  // Security, privacy and accessibility, driven through the real cover UI.
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app')
  await settingsPage(page, 'Access and security')

  const pinInput = page.locator('#settings-security input[aria-label="App PIN"]')
  await pinInput.fill('2468')
  await page.locator('#settings-security button', { hasText: 'Set PIN' }).click()
  await page.waitForSelector('#settings-security [role="status"]')
  check(
    (await page.locator('#settings-security [role="status"]').innerText()).includes('PIN saved'),
    'app PIN is saved as a salted digest',
  )
  await page.locator('button[aria-label="Lock Camera"]').click()
  check(
    (await page.locator('button[aria-label="Unlock Camera"]').getAttribute('aria-pressed')) === 'true',
    'Camera is marked as a locked app',
  )

  await leaveSettings(page)
  await page.waitForSelector('.home-screen')
  await page.locator('.dock-app[aria-label="Camera"]').click()
  await page.waitForSelector('.pin-gate')
  check((await page.locator('#pin-gate-title').innerText()).includes('Camera'), 'locked app opens the PIN gate')
  await page.screenshot({ path: join(OUT, '34-pin-gate.png'), animations: 'disabled' })
  log('shot', '34-pin-gate')

  await page.locator('.pin-gate-input').fill('0000')
  await page.locator('.pin-submit').click()
  await page.waitForSelector('.pin-error')
  check((await page.locator('.pin-error').innerText()).includes('not correct'), 'wrong PIN is rejected')
  await page.locator('.pin-gate-input').fill('2468')
  await page.locator('.pin-submit').click()
  await page.waitForSelector('.pin-gate', { state: 'detached' })
  check((await page.locator('.app-camera').count()) === 1, 'correct PIN opens the locked app')

  await page.keyboard.press('l')
  await page.waitForSelector('.lock-screen')
  const guardOffTitle = await page.locator('.lock-notif-title').first().innerText()
  check(guardOffTitle !== 'Content hidden', 'privacy guard is off by default')

  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app')
  await settingsPage(page, 'Access and security')
  await page.locator('button[aria-label="Privacy guard"]').click()
  check(
    (await page.locator('button[aria-label="Privacy guard"]').getAttribute('aria-checked')) === 'true',
    'privacy guard can be enabled',
  )
  await page.keyboard.press('l')
  await page.waitForSelector('.lock-screen')
  check(
    (await page.locator('.lock-notif-title').first().innerText()) === 'Content hidden' &&
      (await page.locator('.lock-notif-body').first().innerText()).includes('Unlock to view'),
    'privacy guard hides notification titles and bodies on the lock screen',
  )
  await page.screenshot({ path: join(OUT, '35-private-lock.png'), animations: 'disabled' })
  log('shot', '35-private-lock')

  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app')
  await settingsPage(page, 'Access and security')
  await page.locator('#settings-accessibility [role="group"][aria-label="Text size"] button', { hasText: 'XL' }).click()
  await leaveSettings(page)
  await page.waitForSelector('.home-screen')
  const largeLabel = await page.locator('.home-apps .app-label').first().evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
  check(largeLabel > 20, `accessibility text size scales app labels: ${largeLabel}px`)
  await page.screenshot({ path: join(OUT, '36-accessibility-xl.png'), animations: 'disabled' })
  log('shot', '36-accessibility-xl')

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  const persistedLabel = await page.locator('.home-apps .app-label').first().evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize))
  check(persistedLabel > 20, `text size survives a restart: ${persistedLabel}px`)
  await page.locator('.dock-app[aria-label="Camera"]').click()
  await page.waitForSelector('.pin-gate')
  check(true, 'PIN lock survives a restart')

  // Multitasking: split workspace, persisted divider, pop-up lifecycle,
  // fold drop and the PIN gate on every new launch path.
  await page.locator('.pin-key', { hasText: 'Cancel' }).click()
  await page.locator('.home-recents').click()
  await page.waitForSelector('.recents-screen')
  check(true, 'multitasking overview opens from home')

  await page.locator('[aria-label="Split Notes"]').click()
  await page.locator('[aria-label="Split Music"]').click()
  await page.locator('[aria-label="Open split screen"]').click()
  await page.waitForSelector('.split-screen .split-pane')
  check((await page.locator('.split-pane').count()) === 2, 'split screen shows two panes')
  const splitOrder = await page.locator('.split-pane-name').allInnerTexts()
  check(splitOrder.join('|') === 'Notes|Music', `split starts with Notes and Music: ${splitOrder.join(' + ')}`)

  const divider = page.locator('.split-divider')
  const dividerBox = await divider.boundingBox()
  const splitBodyBox = await page.locator('.split-body').boundingBox()
  const ratioBefore = Number(await divider.getAttribute('aria-valuenow'))
  await page.mouse.move(dividerBox.x + dividerBox.width / 2, dividerBox.y + dividerBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(splitBodyBox.x + splitBodyBox.width * 0.66, dividerBox.y + dividerBox.height / 2, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  const ratioAfter = Number(await divider.getAttribute('aria-valuenow'))
  check(ratioAfter > ratioBefore, `split divider drags to resize the panes: ${ratioBefore}% → ${ratioAfter}%`)
  const savedRatio = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.settings.v1') || '{}').splitRatio)
  check(Math.round(savedRatio * 100) === ratioAfter, `split ratio persists to settings: ${Math.round(savedRatio * 100)}%`)

  await page.locator('.split-swap').click()
  await page.waitForTimeout(200)
  const swappedOrder = await page.locator('.split-pane-name').allInnerTexts()
  check(swappedOrder.join('|') === 'Music|Notes', `split swap reorders the panes: ${swappedOrder.join(' + ')}`)
  await page.locator('[aria-label="Close Music pane"]').click()
  await page.waitForSelector('.app-notes')
  check((await page.locator('.split-screen').count()) === 0, 'closing one split pane returns the other app full screen')

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('.home-recents').click()
  await page.waitForSelector('.recents-screen')
  await page.locator('[aria-label="Resume last split"]').click()
  await page.waitForSelector('.split-screen .split-pane')
  const resumedOrder = await page.locator('.split-pane-name').allInnerTexts()
  const resumedRatio = Number(await page.locator('.split-divider').getAttribute('aria-valuenow'))
  check(resumedOrder.join('|') === 'Music|Notes', `saved split pair restores after reload: ${resumedOrder.join(' + ')}`)
  check(resumedRatio === ratioAfter, `saved split ratio restores after reload: ${resumedRatio}%`)

  await page.locator('[aria-label="Back to multitasking"]').click()
  await page.waitForSelector('.recents-screen')
  await page.locator('[aria-label="Pop-up Music"]').click()
  await page.waitForSelector('.popup-window')
  check(true, 'pop-up window opens for Music')
  const popup = page.locator('.popup-window')
  const popupLeftBefore = await popup.evaluate((el) => Number.parseFloat(el.style.left))
  const popupWidthBefore = await popup.evaluate((el) => Number.parseFloat(el.style.width))
  const popupHead = await page.locator('.popup-head').boundingBox()
  await page.mouse.move(popupHead.x + 80, popupHead.y + 20)
  await page.mouse.down()
  await page.mouse.move(popupHead.x + 160, popupHead.y + 60, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(160)
  const popupLeftAfter = await popup.evaluate((el) => Number.parseFloat(el.style.left))
  check(popupLeftAfter > popupLeftBefore, `pop-up drag moves the window: ${popupLeftBefore} → ${popupLeftAfter}`)

  const resize = page.locator('.popup-resize')
  const resizeBox = await resize.boundingBox()
  await page.mouse.move(resizeBox.x + 10, resizeBox.y + 10)
  await page.mouse.down()
  await page.mouse.move(resizeBox.x + 90, resizeBox.y + 60, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(160)
  const popupWidthAfter = await popup.evaluate((el) => Number.parseFloat(el.style.width))
  check(popupWidthAfter > popupWidthBefore, `pop-up resize changes the window: ${popupWidthBefore} → ${popupWidthAfter}`)
  await page.locator('[aria-label="Minimize Music pop-up"]').click()
  await page.waitForSelector('.popup-bubble')
  check(true, 'pop-up minimizes to a bubble')
  await page.locator('.popup-bubble').click()
  await page.waitForSelector('.popup-window')
  check(true, 'minimized pop-up restores')
  await page.locator('[aria-label="Close Music pop-up"]').click()
  await page.waitForTimeout(160)
  check((await page.locator('.popup-window').count()) === 0, 'pop-up closes')

  await page.locator('.home-recents').click()
  await page.waitForSelector('.recents-screen')
  const draggedLayer = await page.evaluate(async () => {
    const card = document.querySelector('.recent-card[data-app="notes"]')
    if (!card) return null
    card.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: new DataTransfer() }))
    /* Wait for the state layer's transition to land rather than sampling at a fixed 260 ms: on a loaded run the
       layer is still easing there (0.1541), which is a timing artefact, not a different opacity. */
    const deadline = performance.now() + 1000
    let opacity = getComputedStyle(card, '::after').opacity
    while (performance.now() < deadline && Math.abs(parseFloat(opacity) - 0.16) >= 0.005) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      opacity = getComputedStyle(card, '::after').opacity
    }
    const dragging = card.classList.contains('is-dragging')
    card.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: new DataTransfer() }))
    return { dragging, opacity }
  })
  check(
    draggedLayer?.dragging === true && Math.abs(parseFloat(draggedLayer.opacity) - 0.16) < 0.005,
    `dragged recents card paints the 16% state layer: ${JSON.stringify(draggedLayer)}`,
  )
  await page.locator('.fold-toggle').click()
  check((await page.locator('.fold-toggle').getAttribute('aria-pressed')) === 'true', 'fold control switches to the cover target')
  await page.waitForSelector('[data-drop="cover-split"]')
  await page.evaluate(async () => {
    const card = document.querySelector('.recent-card[data-app="notes"]')
    const zone = document.querySelector('[data-drop="cover-split"]')
    const transfer = new DataTransfer()
    card.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: transfer }))
    await new Promise((resolve) => setTimeout(resolve, 160))
    zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, dataTransfer: transfer }))
    zone.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }))
  })
  await page.waitForSelector('.split-screen .split-pane')
  check((await page.locator('.split-screen').getAttribute('data-target')) === 'cover', 'fold drop lands in the cover split target')

  await page.keyboard.press('l')
  await page.waitForSelector('.lock-screen')
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('.home-recents').click()
  await page.waitForSelector('.recents-screen')
  await page.locator('[aria-label="Pop-up Camera"]').click()
  await page.waitForSelector('.pin-gate')
  check((await page.locator('#pin-gate-title').innerText()).includes('Camera'), 'locked app gates a pop-up launch')
  await page.locator('.pin-key', { hasText: 'Cancel' }).click()
  await page.waitForTimeout(120)
  check((await page.locator('.pin-gate').count()) === 0, 'PIN gate cancels a pop-up launch')

  await page.locator('[aria-label="Split Camera"]').click()
  await page.locator('[aria-label="Split Notes"]').click()
  await page.locator('[aria-label="Open split screen"]').click()
  await page.waitForSelector('.pin-gate')
  check((await page.locator('#pin-gate-title').innerText()).includes('Camera'), 'locked app gates a split launch')
  await page.locator('.pin-gate-input').fill('2468')
  await page.locator('.pin-submit').click()
  await page.waitForSelector('.split-screen .split-pane')
  check(true, 'PIN unlock completes the split launch')

  await page.keyboard.press('l')
  await page.waitForSelector('.lock-screen')
  await settleAnimations(page, 2200)
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen')
  await page.locator('.home-recents').click()
  await page.waitForSelector('.recents-screen')
  await page.evaluate(async () => {
    const card = document.querySelector('.recent-card[data-app="camera"]')
    const zone = document.querySelector('[data-drop="popup"]')
    const transfer = new DataTransfer()
    card.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: transfer }))
    await new Promise((resolve) => setTimeout(resolve, 160))
    zone.dispatchEvent(new DragEvent('dragover', { bubbles: true, dataTransfer: transfer }))
    zone.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }))
  })
  await page.waitForSelector('.pin-gate')
  check((await page.locator('#pin-gate-title').innerText()).includes('Camera'), 'locked app gates a drag-to-pop-up launch')

  /* ------------------------------------------------------------------ */
  /*  Both geometries: shade tabs and Settings readability / tap targets  */
  /* ------------------------------------------------------------------ */

  const gestureDown = (target) => target.evaluate(() => {
    const el = document.querySelector('.home-screen')
    if (!el) throw new Error('home screen missing')
    const rect = el.getBoundingClientRect()
    const x = rect.left + rect.width * 0.5
    const from = rect.top + rect.height * 0.28
    const to = rect.top + rect.height * 0.8
    const fire = (type, y) => el.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 43,
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
    }))
    fire('pointerdown', from)
    for (let i = 1; i <= 10; i += 1) fire('pointermove', from + ((to - from) * i) / 10)
    fire('pointerup', to)
  })

  /* One page audit: no horizontal overflow, no clipped text, every visible
     control at least 44 x 44 px, and the scroll container can reach its end. */
  const auditLayout = (target, scope) => target.evaluate((selector) => {
    const root = document.querySelector(selector)
    if (!root) return { missing: true }
    const rootRect = root.getBoundingClientRect()
    const visible = (el) => {
      const rect = el.getBoundingClientRect()
      return rect.width > 0 && rect.height > 0
    }
    const textSelectors = [
      '.settings-row-title', '.settings-row-detail', '.settings-label',
      '.q-tile-name', '.q-tile-sub', '.panel-tabs button', '.panel-tab-count',
      '.media-source strong', '.media-source small', '.media-output strong', '.media-output small',
      '.notif-title', '.notif-body', '.notif-meta', '.foot-action', '.media-kicker',
      '.media-note', '.panel-title', '.panel-eyebrow', '.media-copy h2', '.media-copy p',
    ].join(',')
    const clipped = []
    for (const el of root.querySelectorAll(textSelectors)) {
      if (!visible(el)) continue
      const style = getComputedStyle(el)
      const hidesOverflow = style.overflowX !== 'visible' || style.overflowY !== 'visible'
      if (!hidesOverflow) continue
      if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) {
        clipped.push(`${el.className || el.tagName}:${(el.textContent || '').trim().slice(0, 26)}`)
      }
    }
    const beyond = []
    for (const el of root.querySelectorAll('button, .media-output, .media-source, .q-tile, .notif-card')) {
      if (!visible(el)) continue
      const rect = el.getBoundingClientRect()
      if (rect.right > rootRect.right + 2 || rect.left < rootRect.left - 2) {
        beyond.push(`${el.className || el.tagName}`)
      }
    }
    const small = []
    for (const el of root.querySelectorAll('button, [role="button"], [role="switch"], .media-source, .media-output')) {
      if (!visible(el) || el.disabled) continue
      const rect = el.getBoundingClientRect()
      // The design canvas is transform-scaled, so a 44 design-pixel target
      // measures fractionally under 44 in CSS pixels. Allow that 1px.
      if (rect.height < 43 || rect.width < 43) {
        small.push(`${el.className || el.tagName} ${Math.round(rect.width)}x${Math.round(rect.height)}`)
      }
    }
    const scroller = root.querySelector('.quick-scroll, .media-scroll, .notif-list, .settings-scroll')
    let scrollOk = true
    let scroll = null
    if (scroller) {
      const before = scroller.scrollTop
      scroller.scrollTop = scroller.scrollHeight
      const children = Array.from(scroller.children).filter(visible)
      const last = children[children.length - 1]
      const scrollerRect = scroller.getBoundingClientRect()
      const lastRect = last?.getBoundingClientRect()
      scroll = {
        scrollable: scroller.scrollHeight > scroller.clientHeight + 2,
        moved: scroller.scrollTop > before || scroller.scrollTop > 0,
        lastBottom: lastRect ? Math.round(lastRect.bottom) : null,
        containerBottom: Math.round(scrollerRect.bottom),
      }
      scrollOk = Boolean(lastRect) && lastRect.bottom <= scrollerRect.bottom + 6
      scroller.scrollTop = before
    }
    return {
      missing: false,
      overflowX: root.scrollWidth > root.clientWidth + 2,
      clipped: clipped.slice(0, 6),
      beyond: beyond.slice(0, 6),
      small: small.slice(0, 8),
      scrollOk,
      scroll,
    }
  }, scope)

  const readabilitySummary = (result) => JSON.stringify(result)

  for (const view of [
    { name: 'cover', width: 948, height: 1048, query: '', shotPrefix: '39-cover' },
    { name: 'inner', width: 1080, height: 2400, query: '&surface=main', shotPrefix: '41-inner' },
  ]) {
    const target = await context.newPage()
    await target.setViewportSize({ width: view.width, height: view.height })
    await target.goto(`${osEntry}${view.query}`, { waitUntil: 'networkidle' })
    await target.waitForSelector('.lock-screen', { timeout: 15000 })
    await settleAnimations(target, 1900)
    await target.locator('.unlock-pill').click()
    await target.waitForSelector('.home-screen', { timeout: 8000 })
    await settleAnimations(target, 400)

    await gestureDown(target)
    await target.waitForSelector('.panel', { timeout: 5000 })
    await target.waitForTimeout(400)
    const tabCount = await target.locator('.panel .panel-tabs button').count()
    check(tabCount === 3, `${view.name}: shade exposes all three tabs at ${view.width}x${view.height}`)
    const panelMotion = await target.evaluate(() => {
      const el = document.querySelector('.panel')
      return el ? { name: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration } : null
    })
    check(panelMotion?.name === 'panelIn' && panelMotion?.duration === '0.25s', `${view.name}: panel transition consumes the medium motion token: ${JSON.stringify(panelMotion)}`)

    await target.locator('.panel .panel-tabs button').filter({ hasText: 'Alerts' }).click()
    await target.waitForSelector('.notif-panel', { timeout: 5000 })
    await target.waitForTimeout(350)
    const alertsAudit = await auditLayout(target, '.notif-panel')
    check(!alertsAudit.missing && !alertsAudit.overflowX && alertsAudit.clipped.length === 0 && alertsAudit.beyond.length === 0 && alertsAudit.small.length === 0 && alertsAudit.scrollOk,
      `${view.name}: Alerts tab readable, unclipped, 44px targets, scroll reaches the end: ${readabilitySummary(alertsAudit)}`)

    await target.locator('.panel .panel-tabs button').filter({ hasText: 'Media' }).click()
    await target.waitForSelector('.media-panel', { timeout: 5000 })
    await target.waitForTimeout(350)
    const mediaAudit = await auditLayout(target, '.media-panel')
    check(!mediaAudit.missing && !mediaAudit.overflowX && mediaAudit.clipped.length === 0 && mediaAudit.beyond.length === 0 && mediaAudit.small.length === 0 && mediaAudit.scrollOk,
      `${view.name}: Media tab readable, unclipped, 44px targets, scroll reaches the end: ${readabilitySummary(mediaAudit)}`)
    const mediaParts = await target.evaluate(() => ({
      sources: document.querySelectorAll('.media-panel [data-media-sources] .media-source').length,
      outputs: document.querySelectorAll('.media-panel [data-media-outputs] .media-output').length,
      controls: document.querySelectorAll('.media-panel .media-controls button').length,
      manage: document.querySelectorAll('.media-panel .media-manage').length,
    }))
    check(mediaParts.sources >= 1 && mediaParts.outputs >= 1 && mediaParts.controls === 3 && mediaParts.manage === 1,
      `${view.name}: media source picker, transport and output list all present: ${JSON.stringify(mediaParts)}`)
    await target.screenshot({ path: join(OUT, `${view.shotPrefix}-shade-media.png`), animations: 'disabled' })
    log('readability-shade', `${view.name} ${readabilitySummary(mediaAudit)}`)

    await target.locator('.panel .panel-tabs button').filter({ hasText: 'Quick' }).click()
    await target.waitForSelector('.quick-panel', { timeout: 5000 })
    await target.waitForTimeout(350)
    const quickAudit = await auditLayout(target, '.quick-panel')
    check(!quickAudit.missing && !quickAudit.overflowX && quickAudit.clipped.length === 0 && quickAudit.beyond.length === 0 && quickAudit.small.length === 0 && quickAudit.scrollOk,
      `${view.name}: Quick tab readable, unclipped, 44px targets, scroll reaches the end: ${readabilitySummary(quickAudit)}`)

    await target.keyboard.press('Escape')
    await target.waitForTimeout(300)
    if ((await target.locator('.panel').count()) > 0) {
      await target.reload({ waitUntil: 'networkidle' })
      await target.waitForSelector('.lock-screen', { timeout: 15000 })
      await settleAnimations(target, 1900)
      await target.locator('.unlock-pill').click()
      await target.waitForSelector('.home-screen', { timeout: 8000 })
    }
    await target.locator('.home-settings').click()
    await target.waitForSelector('.settings-app', { timeout: 8000 })
    await target.waitForTimeout(500)
    const settingsAudit = await auditLayout(target, '.settings-app')
    check(!settingsAudit.missing && !settingsAudit.overflowX && settingsAudit.clipped.length === 0 && settingsAudit.beyond.length === 0 && settingsAudit.small.length === 0 && settingsAudit.scrollOk,
      `${view.name}: Settings readable, unclipped, 44px targets, scroll reaches the end: ${readabilitySummary(settingsAudit)}`)
    const jumpCount = await target.locator('button[aria-label^="Open "]').count()
    check(jumpCount >= 9, `${view.name}: settings directory exposes every category: ${jumpCount}`)

    await settingsPage(target, 'Diagnostics and platform')
    await target.waitForTimeout(400)
    await target.locator('#settings-surface-diagnostics').scrollIntoViewIfNeeded()
    await target.waitForTimeout(300)
    const surfaceSection = await target.evaluate(() => {
      const section = document.querySelector('#settings-surface-diagnostics')
      const block = section?.querySelector('[data-surface-diagnostics]')
      const rect = section?.getBoundingClientRect()
      const scroll = document.querySelector('.settings-scroll')
      return {
        present: Boolean(section && block),
        mode: block?.getAttribute('data-surface-diagnostics') ?? '',
        text: section?.innerText ?? '',
        inView: rect ? rect.top < innerHeight && rect.bottom > 0 : false,
        canReach: scroll ? scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 6 : false,
      }
    })
    check(surfaceSection.present && surfaceSection.inView,
      `${view.name}: surface diagnostic reachable from Settings`)
    check(surfaceSection.mode === 'browser' && /Unavailable in the browser demo/i.test(surfaceSection.text),
      `${view.name}: browser build states the native display values are unavailable instead of inventing them`)
    await target.screenshot({ path: join(OUT, `${view.shotPrefix}-settings-surface.png`), animations: 'disabled' })
    log('readability-settings', `${view.name} ${readabilitySummary(settingsAudit)}`)
    await target.close()
  }

  /* Phase 0 composition flag: per surface, defaults off, explicit fallback.
     The flag is localStorage state, not seed data, so this block sets and
     removes it itself and leaves the profile as it found it. */
  const composePage = await context.newPage()
  await composePage.setViewportSize({ width: WIDTH, height: HEIGHT })
  const composeFlags = () => composePage.evaluate(() => ({
    cover: localStorage.getItem('lumen.compose.v1'),
    main: localStorage.getItem('lumen.compose.main.v1'),
    path: document.querySelector('.os')?.getAttribute('data-compose') ?? null,
  }))
  const unlockCompose = async () => {
    await composePage.waitForSelector('.lock-screen', { timeout: 15000 })
    await settleAnimations(composePage, 1900)
    await composePage.locator('.unlock-pill').click()
    await composePage.waitForSelector('.home-screen', { timeout: 8000 })
    await settleAnimations(composePage, 700)
  }
  /* Clock, battery and other live values change between captures; they are
     normalised so the comparison is about structure, not the time of day. */
  const stable = (html) => html.replace(/[0-9]+/g, '#').replace(/\s+/g, ' ')

  await composePage.goto(osEntry, { waitUntil: 'networkidle' })
  await composePage.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(composePage, 1900)
  const composeDefaults = await composeFlags()
  check(composeDefaults.cover === null && composeDefaults.main === null, `compose flags default to off when absent: ${JSON.stringify(composeDefaults)}`)
  check(composeDefaults.path === null, 'compose-off shell adds no composition markup')
  await unlockCompose()
  const legacyHome = stable(await composePage.locator('.home-screen').evaluate((el) => el.outerHTML))
  /* Wait out the 175 ms state-layer transition so the reading is the settled
     alpha, then allow a small rendering tolerance around the token value. */
  const settlesTo = (value, token) => Math.abs(parseFloat(value) - token) < 0.005
  await composePage.locator('.app-launch').first().hover()
  await composePage.waitForTimeout(260)
  const hoverLayer = await composePage.locator('.app-launch').first().evaluate((el) => getComputedStyle(el, '::after').opacity)
  check(settlesTo(hoverLayer, 0.08), `hover state layer consumes the 8% token: ${hoverLayer}`)
  await composePage.mouse.down()
  await composePage.waitForTimeout(260)
  const pressedLayer = await composePage.locator('.app-launch').first().evaluate((el) => getComputedStyle(el, '::after').opacity)
  await composePage.mouse.up()
  check(settlesTo(pressedLayer, 0.1), `pressed state layer consumes the 10% token: ${pressedLayer}`)
  await composePage.mouse.move(2, 2)
  await composePage.waitForTimeout(200)


  await composePage.evaluate(() => localStorage.setItem('lumen.compose.v1', 'on'))
  await composePage.reload({ waitUntil: 'networkidle' })
  await unlockCompose()
  const composeCoverOn = await composeFlags()
  check(composeCoverOn.cover === 'on' && composeCoverOn.path === 'rendered', `cover flag on paints the registered composition renderer: ${JSON.stringify(composeCoverOn)}`)
  const documentHome = await composePage.evaluate(() => {
    const surface = document.querySelector('[data-document-surface]')
    return { present: Boolean(surface), layers: Number(surface?.getAttribute('data-document-layers') ?? 0), text: surface?.textContent ?? '', apps: surface?.querySelectorAll('[data-render-apps],[data-render-shape]').length ?? 0 }
  })
  check(documentHome.present && documentHome.layers >= 3, `the document surface paints every home layer: ${JSON.stringify(documentHome)}`)
  check(documentHome.apps >= 1, 'the document surface paints its app and chrome layers')
  const renderedHome = stable(await composePage.locator('.home-screen').evaluate((el) => el.outerHTML))
  check(renderedHome !== legacyHome, 'the composition path replaces the zone markup with the document tree')
  check(composeCoverOn.main === null, 'turning the cover flag on leaves the inner-screen flag unset')
  check((await composePage.locator('.home-screen').count()) === 1 && (await composePage.locator('.os').count()) === 1, 'the fallback still paints exactly one live launcher surface')

  await composePage.locator('.home-settings').click()
  await composePage.waitForSelector('.settings-app', { timeout: 8000 })
  await composePage.waitForTimeout(400)
  await settingsPage(composePage, 'Diagnostics and platform')
  const composeDiagnostics = await composePage.evaluate(() => {
    const section = document.querySelector('#settings-compose')
    return {
      present: Boolean(section),
      text: section?.innerText ?? '',
      surfaces: Array.from(section?.querySelectorAll('[data-compose-surface]') ?? []).map((el) => ({
        surface: el.getAttribute('data-compose-surface'),
        flag: el.getAttribute('data-compose-flag'),
        path: el.getAttribute('data-compose-path'),
        status: el.getAttribute('data-compose-status'),
      })),
    }
  })
  check(composeDiagnostics.present && composeDiagnostics.text.includes('lumen.compose.v1') && composeDiagnostics.text.includes('lumen.compose.main.v1'),
    `composition diagnostics name both per-surface keys: ${JSON.stringify(composeDiagnostics.text.slice(0, 160))}`)
  const coverComposeRow = composeDiagnostics.surfaces.find((row) => row.surface === 'cover')
  const mainComposeRow = composeDiagnostics.surfaces.find((row) => row.surface === 'main')
  check(coverComposeRow?.flag === 'on' && coverComposeRow?.path === 'compose' && coverComposeRow?.status === 'rendered',
    `diagnostics record the cover flag, path and renderer: ${JSON.stringify(coverComposeRow)}`)
  check(mainComposeRow?.flag === 'off' && mainComposeRow?.path === 'legacy', `diagnostics keep the inner surface off: ${JSON.stringify(mainComposeRow)}`)
  check(composeDiagnostics.text.includes('layout-document is registered'), 'diagnostics name the registered document renderer')

  const dataColour = await composePage.evaluate(() => {
    const section = document.querySelector('#settings-data-colour')
    const surface = document.querySelector('.os')
    const styles = surface ? getComputedStyle(surface) : null
    const hex = (value) => /^#[0-9a-f]{6}$/i.test((value ?? '').trim())
    return {
      present: Boolean(section),
      sequences: Array.from(section?.querySelectorAll('[data-data-sequence]') ?? []).map((el) => ({
        kind: el.getAttribute('data-data-sequence'),
        swatches: el.querySelectorAll('.data-swatch').length,
        fills: Array.from(el.querySelectorAll('.data-swatch')).map((swatch) => getComputedStyle(swatch).backgroundColor),
      })),
      series: styles?.getPropertyValue('--chart-series-1') ?? '',
      statusGood: styles?.getPropertyValue('--chart-status-good') ?? '',
      statusDanger: styles?.getPropertyValue('--chart-status-danger') ?? '',
      ring: styles?.getPropertyValue('--focus-ring') ?? '',
      text: section?.innerText ?? '',
    }
  })
  const kinds = dataColour.sequences.map((row) => row.kind).sort().join(',')
  check(dataColour.present && kinds === 'categorical,divergent,sequential',
    `data colour diagnostics list all three sequence types: ${kinds}`)
  check(dataColour.sequences.every((row) => row.swatches === 5),
    `every sequence renders five steps: ${JSON.stringify(dataColour.sequences.map((row) => row.swatches))}`)
  check(dataColour.sequences.every((row) => row.fills.every((fill) => fill !== 'rgba(0, 0, 0, 0)')),
    'sequence swatches paint a real colour')
  const isHexValue = (value) => /^#[0-9a-f]{6}$/i.test((value ?? '').trim())
  check([dataColour.series, dataColour.statusGood, dataColour.statusDanger, dataColour.ring].every(isHexValue),
    `chart and focus tokens resolve to hex on .os: ${JSON.stringify([dataColour.series, dataColour.statusGood, dataColour.statusDanger, dataColour.ring])}`)
  check(dataColour.text.includes('3:1'), 'diagnostics state the non-text contrast requirement')

  const composeMainPage = await context.newPage()
  await composeMainPage.setViewportSize({ width: 1080, height: 2400 })
  await composeMainPage.goto(`${osEntry}&surface=main`, { waitUntil: 'networkidle' })
  await composeMainPage.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(composeMainPage, 1900)
  const mainIsolation = await composeMainPage.evaluate(() => ({
    path: document.querySelector('.os')?.getAttribute('data-compose') ?? null,
    cover: localStorage.getItem('lumen.compose.v1'),
    main: localStorage.getItem('lumen.compose.main.v1'),
  }))
  check(mainIsolation.path === null && mainIsolation.main === null, `cover flag does not leak into the inner surface: ${JSON.stringify(mainIsolation)}`)
  await composeMainPage.close()

  /* Reverse direction: the inner flag alone must not change the cover. */
  await composePage.evaluate(() => {
    localStorage.removeItem('lumen.compose.v1')
    localStorage.setItem('lumen.compose.main.v1', 'on')
  })
  await composePage.reload({ waitUntil: 'networkidle' })
  await unlockCompose()
  const coverIsolation = await composeFlags()
  check(coverIsolation.cover === null && coverIsolation.path === null, `inner flag does not leak into the cover: ${JSON.stringify(coverIsolation)}`)

  const composeMainOnly = await context.newPage()
  await composeMainOnly.setViewportSize({ width: 1080, height: 2400 })
  await composeMainOnly.goto(`${osEntry}&surface=main`, { waitUntil: 'networkidle' })
  await composeMainOnly.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(composeMainOnly, 1900)
  const mainEnabled = await composeMainOnly.evaluate(() => ({
    path: document.querySelector('.os')?.getAttribute('data-compose') ?? null,
    flag: localStorage.getItem('lumen.compose.main.v1'),
  }))
  check(mainEnabled.flag === 'on' && mainEnabled.path === 'rendered', `inner flag on paints its own document surface: ${JSON.stringify(mainEnabled)}`)
  await composeMainOnly.reload({ waitUntil: 'networkidle' })
  await composeMainOnly.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(composeMainOnly, 1900)
  const composeMainPersisted = await composeMainOnly.evaluate(() => ({
    path: document.querySelector('.os')?.getAttribute('data-compose') ?? null,
    flag: localStorage.getItem('lumen.compose.main.v1'),
  }))
  check(composeMainPersisted.flag === 'on' && composeMainPersisted.path === 'rendered', `inner flag survives a reload: ${JSON.stringify(composeMainPersisted)}`)
  await composeMainOnly.evaluate(() => {
    localStorage.removeItem('lumen.compose.main.v1')
    localStorage.removeItem('lumen.compose.v1')
  })
  await composeMainOnly.close()
  await composePage.close()
  log('compose', 'per-surface flag, document renderer and isolation checked')

  /* Phase 1 theme store: a document written at runtime must change the live
     shell, survive a reload, cascade per surface and stay mirrored with the
     legacy settings in both directions. */
  const themeContext = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  })
  const themePage = await themeContext.newPage()
  themePage.on('console', (message) => {
    if (message.type() === 'error') errors.push(`theme console: ${message.text()}`)
  })
  themePage.on('pageerror', (error) => errors.push(`theme page: ${error.message}`))
  await themePage.goto(osEntry, { waitUntil: 'networkidle' })
  await themePage.waitForSelector('.os', { timeout: 15000 })
  await settleAnimations(themePage, 1600)

  const readTheme = () => themePage.evaluate(() => {
    const os = document.querySelector('.os')
    const style = getComputedStyle(os)
    const parse = (key) => {
      try {
        return JSON.parse(localStorage.getItem(key) ?? 'null')
      } catch {
        return null
      }
    }
    return {
      accent: style.getPropertyValue('--accent').trim(),
      accent2: style.getPropertyValue('--accent-2').trim(),
      radius: style.getPropertyValue('--radius-tile').trim(),
      fontScale: style.getPropertyValue('--font-scale').trim(),
      corner: os.getAttribute('data-corner'),
      mode: os.getAttribute('data-theme'),
      contrast: os.getAttribute('data-contrast'),
      motion: os.getAttribute('data-motion'),
      bridge: typeof window.__lumenTheme,
      cover: parse('lumen.theme.cover.v1'),
      global: parse('lumen.theme.v1'),
      settings: parse('lumen.settings.v1'),
    }
  })

  const before = await readTheme()
  check(before.bridge === 'object', 'the theme store is reachable at runtime')
  check(before.mode === 'dark' && before.corner === 'square', `default appearance still comes from the settings-derived document: ${before.mode}/${before.corner}`)
  check(before.cover === null, 'the surface has no override before it is customised')
  check(before.global?.v === 2 && before.global.color.accent.toLowerCase() === before.settings.accent.toLowerCase(),
    'first load derives and persists a ThemeDoc that matches the legacy settings')
  check(before.accent.toLowerCase() === before.settings.accent.toLowerCase(), 'the live shell paints the derived accent')

  const applied = await themePage.evaluate(() => {
    const api = window.__lumenTheme
    const doc = api.set({
      color: { accent: '#22D3EE' },
      geometry: { corner: 'round', radii: { tile: 44 } },
      type: { families: { sans: 'display', display: 'display', mono: 'mono' } },
      density: 'compact',
      principles: { contrast: 'high' },
      motion: { reduced: true },
    })
    return { returned: doc?.color?.accent, live: window.__lumenTheme.get()?.color?.accent }
  })
  await themePage.waitForTimeout(450)
  const themed = await readTheme()
  const themedDebug = await themePage.evaluate(() => {
    const api = window.__lumenTheme
    const parse = (key) => {
      try {
        return JSON.parse(localStorage.getItem(key) || 'null')
      } catch {
        return null
      }
    }
    return {
      live: api?.get?.()?.color?.accent ?? null,
      override: parse('lumen.theme.cover.v1')?.color?.accent ?? null,
      global: parse('lumen.theme.v1')?.color?.accent ?? null,
      settings: (parse('lumen.settings.v1') || {}).accent ?? null,
      inline: document.querySelector('.os')?.style.getPropertyValue('--accent') ?? null,
    }
  })
  check(themed.accent === '#22D3EE', `a store write changes the live --accent: ${themed.accent} applied=${JSON.stringify(applied)} debug=${JSON.stringify(themedDebug)}`)
  check(themed.radius === '44px', `a store write changes the live --radius-tile: ${themed.radius}`)
  check(themed.corner === 'round' && themed.contrast === 'high' && themed.motion === 'off',
    `data-* attributes follow the document: ${themed.corner}/${themed.contrast}/${themed.motion}`)
  check(themed.cover?.v === 2 && themed.cover.color.accent === '#22D3EE' && themed.cover.geometry.radii.tile === 44,
    'the surface override is persisted under its own key')
  check(themed.global?.accent !== '#22D3EE', 'the surface write leaves the global document untouched')
  check(themed.settings.accent.toLowerCase() === '#22d3ee' && themed.settings.corner === 'round',
    `theme -> settings mirrors accent and corner: ${themed.settings.accent}/${themed.settings.corner}`)
  check(themed.settings.gridGap === 8 && themed.settings.motion === false && themed.settings.contrast === 'high',
    `theme -> settings mirrors density, motion and contrast: ${themed.settings.gridGap}/${themed.settings.motion}/${themed.settings.contrast}`)

  await themePage.reload({ waitUntil: 'networkidle' })
  await themePage.waitForSelector('.os', { timeout: 15000 })
  await settleAnimations(themePage, 1600)
  const reloaded = await readTheme()
  check(reloaded.accent === '#22D3EE' && reloaded.radius === '44px' && reloaded.corner === 'round',
    `the persisted theme survives a reload: ${reloaded.accent}/${reloaded.radius}/${reloaded.corner}`)
  check(JSON.stringify(reloaded.cover) === JSON.stringify(themed.cover), 'reload reads the stored document untouched')

  /* Cascade: a surface without its own override follows the global document. */
  await themePage.evaluate(() => {
    const api = window.__lumenTheme
    api.set({ color: { accent: '#7A5CFF' } }, 'global')
  })
  await themePage.waitForTimeout(350)
  const cascade = await themePage.evaluate(() => {
    const api = window.__lumenTheme
    const relevant = (scope) => {
      const doc = api.resolve(scope)
      return { accent: doc.color.accent, corner: doc.geometry.corner, tile: doc.geometry.radii.tile }
    }
    return { cover: relevant('cover'), main: relevant('main'), global: relevant('global') }
  })
  check(cascade.global.accent === '#7A5CFF', 'a global write lands on the global document')
  check(cascade.main.accent === '#7A5CFF', 'the inner surface cascades the global document when it has no override')
  check(cascade.cover.accent === '#22D3EE', 'the cover override still wins over the global document')

  await themePage.evaluate(() => {
    const api = window.__lumenTheme
    api.reset('cover')
  })
  await themePage.waitForTimeout(350)
  const afterReset = await readTheme()
  check(afterReset.cover === null, 'reset removes the surface override key')
  check(afterReset.accent === '#7A5CFF' && afterReset.corner === 'square',
    `a reset surface inherits the global document: ${afterReset.accent}/${afterReset.corner}`)

  /* Legacy direction: an Appearance edit re-derives the document. */
  await themePage.locator('.unlock-pill').click()
  await themePage.waitForSelector('.home-screen', { timeout: 8000 })
  await themePage.locator('.home-settings').click()
  await themePage.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(themePage, 'Appearance')
  await themePage.locator('.accent-swatch[aria-label="Mint"]').click()
  await themePage.waitForTimeout(450)
  const legacy = await themePage.evaluate(() => {
    const os = document.querySelector('.os')
    const parse = (key) => {
      try {
        return JSON.parse(localStorage.getItem(key) ?? 'null')
      } catch {
        return null
      }
    }
    return {
      accent: getComputedStyle(os).getPropertyValue('--accent').trim(),
      settings: parse('lumen.settings.v1'),
      cover: parse('lumen.theme.cover.v1'),
      global: parse('lumen.theme.v1'),
    }
  })
  check(legacy.accent.toLowerCase() === '#4be0a8', `a legacy Appearance edit changes the live accent: ${legacy.accent}`)
  check(legacy.settings.accent.toLowerCase() === '#4be0a8', 'the legacy settings record the chosen accent')
  check(legacy.cover?.color?.accent?.toLowerCase() === '#4be0a8', 'settings -> theme re-derives the persisted document')
  check(legacy.global?.color?.accent?.toLowerCase() === '#7a5cff', 'the legacy edit stays on its surface and does not rewrite the global document')
  await themeContext.close()
  log('theme', 'runtime document, reload persistence, cascade and both write-through directions checked')

  /* Studio: the editor drives the same store, entirely through its own UI. */
  const studioContext = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
  })
  const studioPage = await studioContext.newPage()
  studioPage.on('console', (message) => {
    if (message.type() === 'error') errors.push(`studio console: ${message.text()}`)
  })
  studioPage.on('pageerror', (error) => errors.push(`studio page: ${error.message}`))

  const openStudio = async () => {
    await studioPage.locator('.unlock-pill').click()
    await studioPage.waitForSelector('.home-screen', { timeout: 8000 })
    await studioPage.locator('.home-settings').click()
    await studioPage.waitForSelector('.settings-app', { timeout: 8000 })
    await settingsPage(studioPage, 'Appearance')
    await studioPage.locator('[data-open-studio]').click()
    await studioPage.waitForSelector('.studio-app', { timeout: 8000 })
    await studioPage.waitForTimeout(300)
  }
  const leaveStudio = async () => {
    await studioPage.locator('[data-studio-done]').click()
    await studioPage.waitForSelector('.home-screen', { timeout: 15000 })
  }
  const studioState = () => studioPage.evaluate(() => {
    const os = document.querySelector('.os')
    const studio = document.querySelector('.studio-app')
    const preview = document.querySelector('.studio-preview-os')
    const artboard = document.querySelector('.studio-artboard')
    const style = getComputedStyle(os)
    const previewStyle = preview ? getComputedStyle(preview) : null
    const artboardRect = artboard?.getBoundingClientRect()
    const previewRect = preview?.getBoundingClientRect()
    const parse = (key) => {
      try {
        return JSON.parse(localStorage.getItem(key) || 'null')
      } catch {
        return null
      }
    }
    return {
      accent: style.getPropertyValue('--accent').trim(),
      radius: style.getPropertyValue('--radius-tile').trim(),
      fontScale: style.getPropertyValue('--font-scale').trim(),
      uiFont: style.getPropertyValue('--ui-font').trim(),
      stateHover: style.getPropertyValue('--state-hover').trim(),
      wallpaperDim: style.getPropertyValue('--wallpaper-dim').trim(),
      motionDuration: style.getPropertyValue('--motion-duration-medium').trim(),
      corner: os.getAttribute('data-corner'),
      contrast: os.getAttribute('data-contrast'),
      motion: os.getAttribute('data-motion'),
      icons: os.getAttribute('data-icon-style'),
      font: os.getAttribute('data-font'),
      shell: studio?.getAttribute('data-studio-shell'),
      scope: studio?.getAttribute('data-studio-scope'),
      inherited: studio?.getAttribute('data-studio-inherited'),
      studioAccent: studio?.getAttribute('data-studio-accent'),
      scopeButtons: Array.from(document.querySelectorAll('.studio-scope')).map((el) => el.getAttribute('data-scope')),
      app: studio?.getAttribute('data-studio-app'),
      appOverrides: studio?.getAttribute('data-studio-app-overrides'),
      wallpaper: document.querySelector('.os > .wallpaper')?.className ?? '',
      appStudio: parse('lumen.theme.app.studio.v1'),
      appNotes: parse('lumen.theme.app.notes.v1'),
      cover: parse('lumen.theme.cover.v1'),
      global: parse('lumen.theme.v1'),
      settings: parse('lumen.settings.v1'),
      docHover: (() => { try { return window.__lumenTheme?.get?.()?.color?.state?.hover ?? null } catch { return null } })(),
      sliderHover: document.querySelector('[data-studio-token="color.state.hover"] input')?.value ?? null,
      dataHover: studio?.getAttribute('data-studio-state-hover') ?? null,
      previewAccent: preview?.getAttribute('data-preview-accent'),
      previewSurface: preview?.getAttribute('data-preview-surface-colour'),
      previewVarSurface: previewStyle?.getPropertyValue('--surface').trim() ?? '',
      previewBg: previewStyle?.getPropertyValue('--bg').trim() ?? '',
      previewInk: previewStyle?.getPropertyValue('--ink').trim() ?? '',
      previewTypeDisplay: previewStyle?.getPropertyValue('--type-display').trim() ?? '',
      previewTypeBody: previewStyle?.getPropertyValue('--type-body').trim() ?? '',
      previewBaseline: previewStyle?.getPropertyValue('--baseline').trim() ?? '',
      previewRadius: previewStyle?.getPropertyValue('--radius-tile').trim() ?? '',
      previewScale: previewStyle?.getPropertyValue('--type-scale').trim() ?? '',
      previewMotion: previewStyle?.getPropertyValue('--motion-duration-medium').trim() ?? '',
      previewGridGap: preview?.querySelector('.home-grid')?.style.getPropertyValue('--grid-gap') ?? '',
      previewFont: previewStyle?.getPropertyValue('--ui-font').trim() ?? '',
      previewWallpaper: preview?.querySelector('.wallpaper')?.getAttribute('data-wallpaper-asset') ?? '',
      previewDockBg: preview?.querySelector('.dock') ? getComputedStyle(preview.querySelector('.dock')).backgroundColor : '',
      previewHomes: document.querySelectorAll('.studio-preview-os .home-screen').length,
      previews: document.querySelectorAll('.studio-preview-os').length,
      previewFillX: artboardRect && previewRect ? previewRect.width / artboardRect.width : 0,
      previewFillY: artboardRect && previewRect ? previewRect.height / artboardRect.height : 0,
      mode: studio?.getAttribute('data-studio-mode'),
      modes: Array.from(document.querySelectorAll('[data-studio-mode-tab]')).map((el) => el.getAttribute('data-studio-mode-tab')),
      compare: studio?.getAttribute('data-studio-compare') ?? '',
      regionMap: Boolean(document.querySelector('.studio-region-map')),
      activeRegion: studio?.getAttribute('data-studio-region-active') ?? '',
      wallpaperId: studio?.getAttribute('data-studio-wallpaper') ?? '',
    }
  })
  const studioMode = async (mode) => {
    await studioPage.locator(`[data-studio-mode-tab="${mode}"]`).click()
    await studioPage.waitForTimeout(160)
  }
  const setStudioColour = async (token, value) => {
    await studioPage.locator(`[data-studio-token="${token}"] input[type="color"]`).first().evaluate((el, next) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, String(next))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
    await studioPage.waitForTimeout(220)
  }
  const setStudioRange = async (token, value) => {
    await studioPage.locator(`[data-studio-token="${token}"] input[type="range"]`).evaluate((el, next) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(el, String(next))
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, value)
    await studioPage.waitForTimeout(180)
  }
  const clickAccent = async (name) => {
    await studioPage.locator(`button[aria-label="Accent ${name}"]`).click()
    await studioPage.waitForTimeout(280)
  }

  await studioPage.goto(base, { waitUntil: 'networkidle' })
  await studioPage.waitForSelector('.os', { timeout: 15000 })
  await studioPage.waitForSelector('.boot', { state: 'detached', timeout: 5000 })
  await settleAnimations(studioPage, 1500)
  check((await studioPage.locator('.studio-app').count()) === 0, 'the explicit lock demo does not render Studio')
  check((await studioPage.locator('.lock-screen').count()) === 1, '?lock=1 reaches the explicit lock-screen demo')
  await studioPage.screenshot({ path: join(OUT, '48-default-lock.png'), animations: 'disabled' })
  await openStudio()

  const fresh = await studioState()
  check(fresh.scope === 'cover' && fresh.inherited === 'true', `Studio opens on this surface, inheriting global: ${fresh.scope}/${fresh.inherited}`)
  check(fresh.scopeButtons.join(',') === 'global,cover,main', 'Studio exposes the base look and the two screens, with no App scope')
  check(fresh.accent.toLowerCase() === '#ededed' && fresh.studioAccent.toLowerCase() === '#ededed', 'the Studio preview starts from the current document')
  check(fresh.shell === '2' && fresh.previewHomes === 1, `Studio opens the new shell around a real HomeScreen: ${fresh.shell}/${fresh.previewHomes}`)
  check(fresh.previewFillX > 0.98 && fresh.previewFillY > 0.98, `the live artboard fills its frame: ${fresh.previewFillX.toFixed(3)}x${fresh.previewFillY.toFixed(3)}`)
  check(fresh.mode === 'look' && fresh.modes.join(',') === 'look,type,form,compose,motion,assets,registry,share', `Studio exposes one control group at a time: ${fresh.mode} / ${fresh.modes.join(',')}`)

  await studioPage.screenshot({ path: join(OUT, '44-studio-shell.png'), animations: 'disabled' })
  const cleanLint = await studioPage.locator('[data-studio-lint-count]').getAttribute('data-studio-lint-count')
  check(cleanLint === '0', `the default tokens raise no design-lint warnings: ${cleanLint}`)
  check(await studioPage.locator('[data-studio-undo]').isDisabled(), 'undo starts disabled with no edits')
  await studioPage.locator('[data-studio-token="color.accent"] input[type="color"]').first().evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, '#101010')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await studioPage.waitForTimeout(420)
  check((await studioPage.locator('[data-studio-lint="contrast"]').count()) === 1, 'a low-contrast accent raises the lint warning')
  check(!(await studioPage.locator('[data-studio-undo]').isDisabled()), 'the edit enables undo')
  await studioPage.screenshot({ path: join(OUT, '42-studio-lint.png'), animations: 'disabled' })
  await studioPage.locator('[data-studio-undo]').click()
  await studioPage.waitForTimeout(420)
  const undoneFirst = await studioState()
  check(undoneFirst.inherited === 'true' && undoneFirst.accent.toLowerCase() === '#ededed', 'undo of the first edit restores inheritance')
  check((await studioPage.locator('[data-studio-lint="none"]').count()) === 1, 'the lint warning clears when the edit is undone')

  await clickAccent('Mint')
  const accentEdit = await studioState()
  check(accentEdit.accent.toLowerCase() === '#4be0a8', `a Studio accent edit changes the live --accent: ${accentEdit.accent}`)
  check(accentEdit.cover?.color?.accent?.toLowerCase() === '#4be0a8', 'the Studio edit writes the cover document')
  check(accentEdit.inherited === 'false', 'the first Studio edit creates a surface override')
  check(accentEdit.settings?.accent?.toLowerCase() === '#4be0a8', 'the Studio write mirrors the legacy settings')
  check(accentEdit.previewAccent.toLowerCase() === '#4be0a8', 'the accent edit repaints the real artboard immediately')

  const dockBefore = (await studioState()).previewDockBg
  await setStudioColour('color.surface', '#273240')
  const surfaceEdit = await studioState()
  check(surfaceEdit.previewSurface === '#273240' && surfaceEdit.previewVarSurface === '#273240', `surface tint reaches the artboard document: ${surfaceEdit.previewSurface}/${surfaceEdit.previewVarSurface}`)
  check(surfaceEdit.previewDockBg !== dockBefore, `surface tint repaints real dock glass: ${dockBefore} -> ${surfaceEdit.previewDockBg}`)

  await studioPage.locator('[data-studio-token="color.surface"] .studio-hex-input').fill('not-a-colour')
  await studioPage.waitForTimeout(140)
  check((await studioPage.locator('[data-studio-invalid="color.surface"]').count()) === 1, 'an invalid colour is flagged inline')
  check((await studioState()).previewSurface === '#273240', 'an invalid colour is not written to the document')
  await studioPage.locator('[data-studio-token="color.surface"] .studio-hex-input').fill('#20242C')
  await studioPage.waitForTimeout(220)
  check((await studioState()).previewSurface === '#20242C', 'a valid colour replaces the flagged value')

  await setStudioColour('color.bg', '#101114')
  await setStudioColour('color.ink', '#F2EFE7')
  await studioPage.locator('[data-studio-token="color.line"] .studio-hex-input').fill('rgba(242, 239, 231, 0.24)')
  await studioPage.waitForTimeout(260)
  const palette = await studioState()
  check(
    palette.cover?.color?.bg?.toLowerCase() === '#101114'
      && palette.cover?.color?.ink?.toLowerCase() === '#f2efe7'
      && palette.cover?.color?.line === 'rgba(242, 239, 231, 0.24)'
      && palette.previewBg?.toLowerCase() === '#101114'
      && palette.previewInk?.toLowerCase() === '#f2efe7',
    `canvas, ink and an rgba hairline reach the scope and artboard: ${JSON.stringify({ doc: palette.cover?.color, css: [palette.previewBg, palette.previewInk] })}`,
  )

  await clickAccent('Sky')
  await studioPage.waitForFunction(() => document.querySelector('.studio-app')?.getAttribute('data-studio-accent')?.toLowerCase() === '#54aeff')
  await studioPage.locator('[data-studio-undo]').click()
  await studioPage.waitForTimeout(520)
  const undoneAccent = await studioState()
  check(
    undoneAccent.studioAccent.toLowerCase() === '#4be0a8' && undoneAccent.settings?.accent?.toLowerCase() === '#4be0a8',
    `undo restores the document and its settings mirror: ${JSON.stringify({ live: undoneAccent.accent, studio: undoneAccent.studioAccent, settings: undoneAccent.settings?.accent, inherited: undoneAccent.inherited, cover: undoneAccent.cover?.color?.accent })}`,
  )
  await studioPage.locator('[data-studio-redo]').click()
  await studioPage.waitForTimeout(520)
  check((await studioState()).studioAccent.toLowerCase() === '#54aeff', 'redo re-applies the undone edit')
  await studioPage.locator('[data-studio-undo]').click()
  await studioPage.waitForTimeout(520)
  check((await studioState()).studioAccent.toLowerCase() === '#4be0a8', 'undoing again returns to the mint document')

  await studioMode('form')
  await setStudioRange('geometry.radii.tile', 52)
  await setStudioRange('spacing.baseline', 12)
  await studioPage.locator('[data-studio-token="density"] button').filter({ hasText: 'Compact' }).click()
  await studioPage.waitForTimeout(240)
  const formTuned = await studioState()
  check(formTuned.radius === '52px' && formTuned.previewRadius === '52px', `corner radius reaches the live artboard: ${formTuned.previewRadius}`)
  check(formTuned.previewGridGap === '8px' && formTuned.settings?.gridGap === 8, `density changes the real grid: ${formTuned.previewGridGap}/${formTuned.settings?.gridGap}`)
  check(formTuned.cover?.spacing?.baseline === 12 && formTuned.previewBaseline === '12px', `the baseline step reaches the artboard: ${formTuned.previewBaseline}`)

  await studioMode('type')
  for (const [font, family] of [['fraunces', 'Fraunces'], ['instrument-serif', 'Instrument Serif'], ['space-grotesk', 'Space Grotesk'], ['ibm-plex-mono', 'IBM Plex Mono']]) {
    await studioPage.locator(`.studio-font[data-font="${font}"]`).click()
    await studioPage.waitForTimeout(180)
    const fontState = await studioState()
    check(fontState.font === font && fontState.previewFont.toLowerCase().includes(family.toLowerCase()), `the ${font} OFL face applies to the artboard: ${fontState.previewFont}`)
  }
  await setStudioRange('type.scale', 1.2)
  await setStudioRange('type.steps.display', 96)
  await setStudioRange('type.steps.body', 18)
  await studioPage.waitForTimeout(240)
  const typeTuned = await studioState()
  check(typeTuned.fontScale === '1.2' && typeTuned.previewScale === '1.2', `type scale reaches the artboard: ${typeTuned.previewScale}`)
  check(
    typeTuned.cover?.type?.steps?.display === 96
      && typeTuned.cover?.type?.steps?.body === 18
      && typeTuned.previewTypeDisplay === '96px'
      && typeTuned.previewTypeBody === '18px',
    `measured type steps reach the artboard: ${typeTuned.previewTypeDisplay}/${typeTuned.previewTypeBody}`,
  )

  await studioMode('motion')
  await setStudioRange('motion.speed', 0.5)
  await studioPage.waitForTimeout(240)
  const motionTuned = await studioState()
  check(motionTuned.previewMotion === '125ms' && motionTuned.motionDuration === '125ms', `motion speed scales real durations: ${motionTuned.previewMotion}/${motionTuned.motionDuration}`)

  await studioMode('assets')
  await setStudioRange('wallpaper.dim', 30)
  const wallTuned = await studioState()
  check(wallTuned.wallpaperDim === '30', `wallpaper dim reaches the artboard: ${wallTuned.wallpaperDim}`)
  for (const id of ['wall-great-wave', 'wall-wanderer', 'wall-earthrise', 'wall-blue-marble', 'wall-impression-sunrise', 'wall-starry-night']) {
    await studioPage.locator(`[data-shelf-wallpaper="${id}"]`).click()
    await studioPage.waitForTimeout(180)
    const wall = await studioState()
    check(wall.wallpaperId === id && wall.previewWallpaper === id, `the ${id} shelf wallpaper applies to the artboard: ${wall.previewWallpaper}`)
  }
  for (const id of ['pattern-rule-grid', 'pattern-dot-matrix', 'pattern-halftone', 'pattern-diagonal', 'pattern-concentric', 'pattern-index-lines']) {
    await studioPage.locator(`[data-pattern="${id}"]`).click()
    await studioPage.waitForTimeout(180)
    const pattern = await studioState()
    check(pattern.wallpaperId === id && pattern.previewWallpaper === id, `the ${id} pattern applies to the artboard: ${pattern.previewWallpaper}`)
  }
  await studioPage.screenshot({ path: join(OUT, '47-studio-assets.png'), animations: 'disabled' })

  await studioMode('look')
  await setStudioRange('color.state.hover', 0.12)
  await studioPage.waitForTimeout(240)
  const tuned = await studioState()
  check(tuned.stateHover === '0.12', `state layers reach CSS: ${tuned.stateHover} debug=${JSON.stringify({ docHover: tuned.docHover, sliderHover: tuned.sliderHover, dataHover: tuned.dataHover })}`)

  await studioMode('share')
  const [packDownload] = await Promise.all([
    studioPage.waitForEvent('download'),
    studioPage.locator('[data-studio-export]').click(),
  ])
  const packPath = await packDownload.path()
  const packText = readFileSync(packPath, 'utf8')
  const packJson = JSON.parse(packText)
  check(
    packJson.kind === 'lumen.theme-pack' && packJson.v === 1 && packJson.document?.color?.accent?.toLowerCase() === '#4be0a8',
    'Studio exports the scope document as a versioned pack',
  )
  const packFile = join(OUT, 'studio-pack.json')
  writeFileSync(packFile, packText)
  await studioMode('look')
  await clickAccent('Coral')
  check((await studioState()).studioAccent.toLowerCase() === '#ff7a59', 'the document changes after export')
  await studioMode('share')
  await studioPage.setInputFiles('[data-studio-import]', packFile)
  await studioPage.waitForTimeout(560)
  const packRestored = await studioState()
  check(packRestored.studioAccent.toLowerCase() === '#4be0a8' && packRestored.radius === '52px', 'importing the pack restores the exported document')
  check(packRestored.settings?.accent?.toLowerCase() === '#4be0a8', 'an imported pack mirrors into the legacy settings')
  await studioPage.locator('.studio-pack').scrollIntoViewIfNeeded()
  await studioPage.waitForTimeout(220)
  await studioPage.screenshot({ path: join(OUT, '43-studio-pack.png'), animations: 'disabled' })
  writeFileSync(packFile, JSON.stringify({ kind: 'lumen.theme-pack', v: 1, document: { ...packJson.document, v: 1 } }))
  await studioPage.setInputFiles('[data-studio-import]', packFile)
  await studioPage.waitForTimeout(460)
  check(
    (await studioPage.locator('[data-studio-import-error]').getAttribute('data-studio-import-error')) === 'true'
      && (await studioState()).studioAccent.toLowerCase() === '#4be0a8',
    'an invalid pack is rejected without writing',
  )
  rmSync(packFile, { force: true })
  await studioMode('look')
  await studioPage.locator('[data-studio-token="principles.contrast"] button').filter({ hasText: 'High' }).click()
  await studioMode('form')
  await studioPage.locator('[data-studio-token="icons"] button').filter({ hasText: 'Pixel' }).click()
  await studioMode('type')
  await studioPage.locator('.studio-font[data-font="space-grotesk"]').click()
  await studioMode('motion')
  await studioPage.locator('[data-studio-token="motion.reduced"] button[role="switch"]').click()
  await studioPage.waitForTimeout(300)
  const shaped = await studioState()
  check(shaped.contrast === 'high' && shaped.icons === 'pixel', `Studio contrast and icons reach data-*: ${shaped.contrast}/${shaped.icons}`)
  check(shaped.font === 'space-grotesk' && shaped.settings?.font === 'sans', `Studio type changes the resolved font: ${shaped.font}/${shaped.settings?.font}`)
  check(shaped.motion === 'off' && shaped.settings?.motion === false, 'Studio reduced motion reaches the shell and settings')
  check(shaped.settings?.contrast === 'high' && shaped.settings?.iconStyle === 'pixel', 'Studio contrast and icons mirror into settings')

  await studioMode('form')
  await studioPage.locator('[data-studio-token="density"] button').filter({ hasText: 'Compact' }).click()
  await studioPage.waitForTimeout(220)
  check((await studioState()).settings?.gridGap === 8, 'Studio density edits the legacy gap')

  await studioMode('look')
  const beforePreset = await studioState()
  for (const id of ['mono', 'abyss', 'bloom', 'ember', 'paper', 'terminal', 'archive', 'signal', 'catalogue']) {
    await studioPage.locator(`[data-preset="${id}"]`).click()
    await studioPage.waitForTimeout(220)
    const comparing = await studioState()
    check(
      comparing.compare === id && comparing.previews === 4 && comparing.studioAccent === beforePreset.studioAccent,
      `the ${id} preset previews Home and Lock without writing: ${comparing.compare}/${comparing.previews}/${comparing.studioAccent}`,
    )
    await studioPage.locator('[data-studio-compare-revert]').click()
    await studioPage.waitForTimeout(180)
  }
  const afterCompare = await studioState()
  check(afterCompare.compare === '' && afterCompare.studioAccent === beforePreset.studioAccent, 'reverting compare leaves the document untouched')

  await studioPage.locator('[data-preset="archive"]').click()
  await studioPage.waitForTimeout(500)
  await studioPage.screenshot({ path: join(OUT, '45-studio-compare.png'), animations: 'disabled' })
  await studioPage.locator('[data-studio-compare-apply]').click()
  await studioPage.waitForTimeout(700)
  await studioPage.waitForFunction(() => {
    const image = document.querySelector('.studio-preview-os .wallpaper[data-wallpaper-asset="wall-impression-sunrise"] img')
    return Boolean(image && image.complete && image.naturalWidth > 0)
  }, null, { timeout: 6000 }).catch(() => {})
  const shelfWall = await studioPage.evaluate(() => {
    const wall = document.querySelector('.studio-preview-os .wallpaper[data-wallpaper-asset="wall-impression-sunrise"]')
    const image = wall?.querySelector('img')
    const url = image ? new URL(image.getAttribute('src') ?? '', location.href) : null
    return {
      asset: wall?.getAttribute('data-wallpaper-asset') ?? '',
      loaded: Boolean(image?.complete && image.naturalWidth > 0),
      src: url?.href ?? '',
      local: url?.origin === location.origin,
    }
  })
  const appliedArchive = await studioState()
  check(
    shelfWall.asset === 'wall-impression-sunrise' && shelfWall.loaded && shelfWall.local && shelfWall.src.includes('/assets/'),
    `a Studio preset loads a shelf wallpaper from the bundle: ${JSON.stringify(shelfWall)}`,
  )
  check(appliedArchive.previewAccent?.toLowerCase() === '#8a6d3b' && appliedArchive.wallpaperId === 'wall-impression-sunrise', `Archive applies to the live artboard: ${appliedArchive.previewAccent}/${appliedArchive.wallpaperId}`)
  const remoteResources = await studioPage.evaluate(() =>
    performance.getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((name) => /^https?:/i.test(name) && new URL(name).origin !== location.origin),
  )
  check(remoteResources.length === 0, `the Studio shelf loads no cross-origin assets: ${JSON.stringify(remoteResources)}`)

  await studioPage.locator('[data-preset="terminal"]').click()
  await studioPage.waitForTimeout(420)
  check((await studioState()).compare === 'terminal', 'a preset can be compared before applying')
  await studioPage.locator('[data-studio-compare-apply]').click()
  await studioPage.waitForTimeout(520)
  const presetApplied = await studioState()
  check(presetApplied.accent.toLowerCase() === '#62f3c3' && presetApplied.corner === 'square', `a Studio preset changes the live shell: ${presetApplied.accent}/${presetApplied.corner}`)
  check(presetApplied.studioAccent.toLowerCase() === '#62f3c3', 'the preset is the resolved document')
  check(presetApplied.settings?.accent?.toLowerCase() === '#62f3c3', 'the preset mirrors into settings')
  check(presetApplied.previewAccent?.toLowerCase() === '#62f3c3', 'the applied preset repaints the live artboard')

  await studioMode('look')
  await studioPage.locator('[data-studio-region-map]').click()
  await studioPage.waitForTimeout(180)
  check((await studioState()).regionMap, 'the artboard region map toggles over the preview')
  await studioPage.locator('[data-studio-region="status"]').click()
  await studioPage.waitForTimeout(220)
  const statusRegion = await studioState()
  check(statusRegion.mode === 'type' && statusRegion.activeRegion === 'status', `tapping the status region focuses Type: ${statusRegion.mode}/${statusRegion.activeRegion}`)
  await studioPage.locator('[data-studio-region="apps"]').click()
  await studioPage.waitForTimeout(220)
  const appsRegion = await studioState()
  check(appsRegion.mode === 'form' && appsRegion.activeRegion === 'apps', `tapping the apps region focuses Form: ${appsRegion.mode}/${appsRegion.activeRegion}`)
  await studioPage.locator('[data-studio-region="wallpaper"]').click()
  await studioPage.waitForTimeout(220)
  const wallpaperRegion = await studioState()
  check(wallpaperRegion.mode === 'assets' && wallpaperRegion.activeRegion === 'wallpaper', `tapping the wallpaper region focuses Assets: ${wallpaperRegion.mode}/${wallpaperRegion.activeRegion}`)
  await studioPage.screenshot({ path: join(OUT, '46-studio-region-map.png'), animations: 'disabled' })
  await studioMode('compose')
  if (await studioPage.locator('[data-scene-blank]').count()) {
    await studioPage.locator('[data-scene-blank]').first().click()
    await studioPage.waitForTimeout(200)
  }
  await studioPage.waitForSelector('[data-scene-stage]', { timeout: 8000 })
  for (const kind of ['text', 'card', 'metric']) {
    await studioPage.locator(`[data-scene-add="${kind}"]`).click()
    await studioPage.waitForTimeout(120)
  }
  const sceneNodes = () => studioPage.evaluate(() => Array.from(document.querySelectorAll('[data-scene-node]')).map((el) => ({
    id: el.getAttribute('data-scene-node'),
    left: parseFloat(el.style.left),
    top: parseFloat(el.style.top),
    width: parseFloat(el.style.width),
    selected: el.classList.contains('is-selected'),
  })))
  const sceneControls = () => studioPage.evaluate(() => ({
    count: document.querySelector('[data-scene-selection-count]')?.textContent ?? '',
    chips: (document.querySelector('[data-scene-selection]')?.getAttribute('data-scene-selection') ?? '').split(',').filter(Boolean),
    align: document.querySelector('[data-scene-align="left"]')?.disabled,
    distribute: document.querySelector('[data-scene-distribute="horizontal"]')?.disabled,
  }))
  const one = await sceneControls()
  check(one.count === '1 selected' && one.align === true && one.distribute === true, `one selection disables align and distribute: ${one.count} / ${one.align}/${one.distribute}`)
  await studioPage.locator('[data-scene-node]').first().click()
  await studioPage.locator('[data-scene-node]').nth(1).click({ modifiers: ['Shift'] })
  await studioPage.waitForTimeout(140)
  const two = await sceneControls()
  check(two.count === '2 selected' && two.chips.length === 2, `shift-click builds a two-layer selection: ${two.count} / ${two.chips.join('+')}`)
  check(two.align === false && two.distribute === true, `two layers enable align but not distribute: ${two.align}/${two.distribute}`)
  await studioPage.locator('[data-scene-node]').nth(2).click({ modifiers: ['Shift'] })
  await studioPage.waitForTimeout(140)
  const three = await sceneControls()
  check(three.count === '3 selected' && three.chips.length === 3 && three.distribute === false, `three layers enable distribute: ${three.count} / ${three.distribute}`)

  await studioPage.locator('[data-scene-clear]').first().click()
  await studioPage.waitForTimeout(180)
  for (const kind of ['text', 'card', 'metric']) {
    await studioPage.locator(`[data-scene-add="${kind}"]`).click()
    await studioPage.waitForTimeout(120)
  }
  for (let index = 0; index < 3; index += 1) {
    await studioPage.locator('[data-scene-node]').nth(index).click({ modifiers: index === 0 ? [] : ['Shift'] })
  }
  await studioPage.waitForTimeout(140)
  const resetChips = await sceneControls()
  const selectedIds = resetChips.chips
  const beforeOps = await sceneNodes()
  const selectedBefore = beforeOps.filter((node) => selectedIds.includes(node.id))
  const leftEdge = Math.min(...selectedBefore.map((node) => node.left))
  await studioPage.locator('[data-scene-distribute="horizontal"]').click()
  await studioPage.waitForTimeout(180)
  const distributed = (await sceneNodes()).filter((node) => selectedIds.includes(node.id)).sort((a, b) => a.left - b.left)
  const preSorted = [...selectedBefore].sort((a, b) => a.left - b.left)
  const spanStart = preSorted[0].left
  const spanEnd = preSorted[preSorted.length - 1].left + preSorted[preSorted.length - 1].width
  const used = preSorted.reduce((total, node) => total + node.width, 0)
  const gap = (spanEnd - spanStart - used) / (preSorted.length - 1)
  let cursor = spanStart
  const expectedById = new Map(preSorted.map((node) => {
    const target = Math.min(100 - node.width, Math.max(0, Math.round(cursor * 100) / 100))
    cursor += node.width + gap
    return [node.id, target]
  }))
  check(
    distributed.every((node) => Math.abs(node.left - expectedById.get(node.id)) < 0.01),
    `distribute H places each node at the clamped, rounded target: ${distributed.map((node) => node.left).join(',')} expected ${distributed.map((node) => expectedById.get(node.id)).join(',')}`,
  )
  check(await studioPage.locator('[data-studio-undo]').isEnabled(), 'distribute H adds a history entry')
  await studioPage.locator('[data-studio-undo]').click()
  await studioPage.waitForTimeout(180)
  const undoneDistribute = (await sceneNodes()).filter((node) => selectedIds.includes(node.id))
  check(undoneDistribute.every((node, index) => Math.abs(node.left - selectedBefore[index].left) < 0.01), 'one undo restores every distributed node')

  await studioPage.locator('[data-scene-align="left"]').click()
  await studioPage.waitForTimeout(180)
  const afterAlign = (await sceneNodes()).filter((node) => selectedIds.includes(node.id))
  check(afterAlign.every((node) => Math.abs(node.left - leftEdge) < 0.01), `align left moves every selected node to the shared edge: ${afterAlign.map((node) => node.left).join(',')}`)
  check(await studioPage.locator('[data-studio-undo]').isEnabled(), 'align left adds a history entry')
  await studioPage.locator('[data-scene-selection-clear]').click()
  await studioPage.waitForTimeout(140)
  const cleared = await sceneControls()
  check(cleared.count === '0 selected' && cleared.chips.length === 0, 'clear empties the selection')
  const stage = await studioPage.locator('[data-scene-stage]').boundingBox()
  await studioPage.mouse.move(stage.x + stage.width - 6, stage.y + stage.height - 6)
  await studioPage.mouse.down()
  await studioPage.mouse.move(stage.x + stage.width * 0.8, stage.y + stage.height * 0.8, { steps: 4 })
  await studioPage.mouse.move(stage.x + 2, stage.y + 2, { steps: 8 })
  await studioPage.waitForTimeout(120)
  check((await studioPage.locator('[data-scene-marquee]').count()) === 1, 'the marquee rectangle is visible mid-drag')
  await studioPage.mouse.up()
  await studioPage.waitForTimeout(160)
  const marquee = await sceneControls()
  check(marquee.chips.length >= 2, `the marquee selects every intersecting layer: ${marquee.chips.join(',')}`)
  await studioMode('look')
  check(fresh.previewAccent.toLowerCase() === '#ededed' && fresh.previewVarSurface !== '', 'the artboard reads the same document as the live shell')
  await studioPage.locator('[data-studio-region-map]').click()
  await studioPage.waitForTimeout(180)
  check(!(await studioState()).regionMap, 'the region map toggles back off')

  await studioPage.goto(base, { waitUntil: 'networkidle' })
  await studioPage.waitForSelector('.os', { timeout: 15000 })
  await settleAnimations(studioPage, 1500)
  const reloadedBoot = await studioState()
  check(reloadedBoot.accent.toLowerCase() === '#62f3c3' && reloadedBoot.corner === 'square', 'the Studio theme survives a reload')
  check(reloadedBoot.cover?.color?.accent?.toLowerCase() === '#62f3c3', 'reload reads the stored Studio document')
  check(!reloadedBoot.shell && (await studioPage.locator('.studio-app').count()) === 0, 'a reload does not force-open Studio')
  await openStudio()
  const reloadedStudio = await studioState()
  check(reloadedStudio.shell === '2' && reloadedStudio.previewHomes === 1, 'Studio reopens deliberately from Home after a reload')

  await studioPage.locator('[data-scope="global"]').click()
  await studioPage.waitForTimeout(260)
  check((await studioState()).scope === 'global', 'Studio switches to the global scope')
  await clickAccent('Coral')
  const studioCascade = await studioState()
  check(studioCascade.studioAccent.toLowerCase() === '#ff7a59', 'the global document records the new accent')
  check(studioCascade.accent.toLowerCase() === '#62f3c3', `the cover override still wins on the live shell: ${studioCascade.accent}`)

  await studioPage.locator('[data-scope="cover"]').click()
  await studioPage.waitForTimeout(260)
  check((await studioState()).inherited === 'false', 'Studio reports the cover override')
  await studioPage.locator('[data-studio-reset]').click()
  await studioPage.waitForTimeout(420)
  const resetView = await studioState()
  check(resetView.inherited === 'true', 'reset returns the cover to inheritance')
  check(resetView.cover === null, 'reset removes the cover document')
  check(resetView.accent.toLowerCase() === '#ff7a59', `the live shell falls back to the global accent: ${resetView.accent}`)
  check(resetView.settings?.accent?.toLowerCase() === '#ff7a59', 'reset mirrors the inherited accent into settings')

  await studioPage.goto(base, { waitUntil: 'networkidle' })
  await studioPage.waitForSelector('.os', { timeout: 15000 })
  await settleAnimations(studioPage, 1500)
  const persistedGlobal = await studioState()
  check(persistedGlobal.accent.toLowerCase() === '#ff7a59', 'the inherited global theme survives a reload')
  check(!persistedGlobal.shell && (await studioPage.locator('.studio-app').count()) === 0, 'the global reload does not force-open Studio')
  await openStudio()
  const persistedStudio = await studioState()
  check(persistedStudio.shell === '2' && persistedStudio.previewHomes === 1, 'Studio reopens deliberately after the global reload')
  await leaveStudio()
  check((await studioPage.locator('.home-screen').count()) === 1, 'Done from Studio returns to the real Home screen')

  /* Legacy direction: an Appearance edit, then Studio reflects it. */
  await studioPage.locator('.home-settings').click()
  await studioPage.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(studioPage, 'Appearance')
  await studioPage.locator('.accent-swatch[aria-label="Sky"]').click()
  await studioPage.waitForTimeout(450)
  await studioPage.locator('[data-open-studio]').click()
  await studioPage.waitForSelector('.studio-app', { timeout: 8000 })
  await studioPage.waitForTimeout(300)
  const legacyEdit = await studioState()
  check(legacyEdit.studioAccent.toLowerCase() === '#54aeff', 'a legacy accent edit re-derives the Studio document')
  check(legacyEdit.accent.toLowerCase() === '#54aeff', 'the live shell follows the legacy edit')
  /* Inner page: Studio over the inner surface, including the cross-surface
     write-through into the cover Settings key and the return direction. */
  const innerPage = await studioContext.newPage()
  await innerPage.setViewportSize({ width: 1080, height: 2400 })
  innerPage.on('console', (message) => {
    if (message.type() === 'error') errors.push(`inner studio console: ${message.text()}`)
  })
  innerPage.on('pageerror', (error) => errors.push(`inner studio page: ${error.message}`))
  await innerPage.goto(`${osEntry}&surface=main`, { waitUntil: 'networkidle' })
  await innerPage.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(innerPage, 1600)

  const readInner = () => innerPage.evaluate(() => {
    const os = document.querySelector('.os')
    const studio = document.querySelector('.studio-app')
    const style = getComputedStyle(os)
    const parse = (key) => {
      try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
    }
    return {
      surface: os?.getAttribute('data-surface'),
      accent: style.getPropertyValue('--accent').trim(),
      radius: style.getPropertyValue('--radius-tile').trim(),
      contrast: os?.getAttribute('data-contrast'),
      scope: studio?.getAttribute('data-studio-scope') ?? null,
      inherited: studio?.getAttribute('data-studio-inherited') ?? null,
      studioAccent: studio?.getAttribute('data-studio-accent') ?? null,
      global: parse('lumen.theme.v1'),
      cover: parse('lumen.theme.cover.v1'),
      main: parse('lumen.theme.main.v1'),
      coverSettings: parse('lumen.settings.v1'),
      mainSettings: parse('lumen.settings.main.v1'),
    }
  })
  const mirrorAgreement = (doc, settings) => {
    if (!doc || !settings) return ['missing document or settings']
    const icon = typeof doc.icons === 'string' ? doc.icons : 'soft'
    const expected = {
      theme: doc.mode,
      accent: doc.color.accent,
      accent2: doc.color.accentAlt,
      wallpaper: doc.wallpaper.id,
      wallDim: Math.round(doc.wallpaper.dim),
      font: doc.type.families.sans,
      fontScale: doc.type.scale,
      corner: doc.geometry.corner,
      iconStyle: icon === 'pixel' ? 'pixel' : 'soft',
      gridGap: doc.density === 'compact' ? 8 : Math.round(doc.spacing.gutter),
      motion: !doc.motion.reduced && doc.motion.speed > 0,
      contrast: doc.principles.contrast === 'high' ? 'high' : 'standard',
      themePreset: 'custom',
    }
    return Object.entries(expected).flatMap(([key, value]) => {
      const actual = settings[key]
      const same = typeof value === 'string'
        ? String(actual ?? '').toLowerCase() === value.toLowerCase()
        : actual === value
      return same ? [] : [`${key}: document=${value} settings=${actual}`]
    })
  }
  const preserved = (before, after, keys) => keys.flatMap((key) => (
    JSON.stringify(before?.[key]) === JSON.stringify(after?.[key])
      ? []
      : [`${key}: ${JSON.stringify(before?.[key])} -> ${JSON.stringify(after?.[key])}`]
  ))

  /* Seed the inner key through the legacy page first, so the Studio write has
     unrelated fields that must survive. */
  await innerPage.locator('.unlock-pill').click()
  await innerPage.waitForSelector('.home-screen', { timeout: 8000 })
  await innerPage.locator('.home-settings').click()
  await innerPage.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(innerPage, 'Appearance')
  await innerPage.locator('.accent-swatch[aria-label="Violet"]').click()
  await innerPage.waitForTimeout(450)
  const seeded = await readInner()
  check(seeded.surface === 'main', 'the inner page renders the main surface')
  check(seeded.accent.toLowerCase() === '#8b7bff', `a legacy edit seeds the inner shell: ${seeded.accent}`)
  check(seeded.mainSettings?.accent?.toLowerCase() === '#8b7bff', 'a legacy edit seeds the inner Settings v1 key')

  await innerPage.locator('[data-open-studio]').click()
  await innerPage.waitForSelector('.studio-app', { timeout: 8000 })
  await innerPage.waitForTimeout(320)
  const innerStudio = await readInner()
  check(innerStudio.scope === 'main' && innerStudio.inherited === 'false',
    `inner Studio opens on its own document: ${innerStudio.scope}/${innerStudio.inherited}`)
  check(innerStudio.studioAccent.toLowerCase() === '#8b7bff', 'inner Studio starts from the current document')
  const innerBefore = innerStudio.mainSettings

  /* Inactive scope: editing the cover from the inner page runs the mirror path
     instead of the write this screen owns. */
  await innerPage.locator('.studio-scope[data-scope="cover"]').click()
  await innerPage.waitForTimeout(280)
  const coverScope = await readInner()
  check(coverScope.scope === 'cover', 'inner Studio switches to the cover scope')
  await innerPage.locator('button[aria-label="Accent Mint"]').click()
  await innerPage.waitForTimeout(420)
  const mirrored = await readInner()
  check(mirrored.studioAccent.toLowerCase() === '#4be0a8', `the cover document records the inner Studio edit: ${mirrored.studioAccent}`)
  check(mirrored.accent.toLowerCase() === '#8b7bff', `editing the other surface leaves the inner shell alone: ${mirrored.accent}`)
  check(mirrored.cover?.color?.accent?.toLowerCase() === '#4be0a8', 'the cover document is written from the inner page')
  check(mirrored.coverSettings?.accent?.toLowerCase() === '#4be0a8', 'the cover Settings v1 key receives the mirrored accent')
  const coverDrift = mirrorAgreement(mirrored.cover, mirrored.coverSettings)
  check(coverDrift.length === 0, `the cover Settings key agrees with the cover document: ${coverDrift.join(', ')}`)
  const coverKept = preserved(coverScope.coverSettings, mirrored.coverSettings,
    ['home', 'dock', 'clockFace', 'gridCols', 'gridRows', 'labels', 'pages', 'pin'])
  check(coverKept.length === 0, `the cross-surface write preserves unrelated cover settings: ${coverKept.join(', ')}`)

  /* The mirrored key must reach the cover shell, not just the store. */
  await studioPage.reload({ waitUntil: 'networkidle' })
  await studioPage.waitForSelector('.os', { timeout: 15000 })
  await settleAnimations(studioPage, 1300)
  const coverShell = await studioPage.evaluate(() => {
    const os = document.querySelector('.os')
    return getComputedStyle(os).getPropertyValue('--accent').trim()
  })
  check(coverShell.toLowerCase() === '#4be0a8', `the cover shell renders the accent mirrored from the inner Studio: ${coverShell}`)

  /* Active scope: the inner write must hit this screen's live shell, data-*,
     Settings key and document together. */
  await innerPage.locator('.studio-scope[data-scope="main"]').click()
  await innerPage.waitForTimeout(280)
  const mainBefore = (await readInner()).mainSettings
  await innerPage.locator('button[aria-label="Accent Sky"]').click()
  await innerPage.waitForTimeout(260)
  await innerPage.locator('[data-studio-mode-tab="form"]').click()
  await innerPage.waitForTimeout(160)
  await innerPage.locator('[data-studio-token="geometry.radii.tile"] input[type="range"]').evaluate((el, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, String(next))
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, 52)
  await innerPage.waitForTimeout(220)
  await innerPage.locator('[data-studio-mode-tab="look"]').click()
  await innerPage.waitForTimeout(160)
  await innerPage.locator('[data-studio-token="principles.contrast"] button').filter({ hasText: 'High' }).click()
  await innerPage.waitForTimeout(450)
  const mainEdit = await readInner()
  check(mainEdit.accent.toLowerCase() === '#54aeff', `the active-scope edit reaches the inner shell: ${mainEdit.accent}`)
  check(mainEdit.radius === '52px' && mainEdit.contrast === 'high', `the active-scope edit changes CSS and data-*: ${mainEdit.radius}/${mainEdit.contrast}`)
  check(mainEdit.mainSettings?.accent?.toLowerCase() === '#54aeff', 'the inner write mirrors into the inner Settings v1 key')
  check(mainEdit.main?.color?.accent?.toLowerCase() === '#54aeff', 'the inner write lands on the inner document')
  const mainDrift = mirrorAgreement(mainEdit.main, mainEdit.mainSettings)
  check(mainDrift.length === 0, `the inner Settings key agrees with the inner document: ${mainDrift.join(', ')}`)
  const mainKept = preserved(mainBefore, mainEdit.mainSettings, ['home', 'dock', 'clockFace', 'gridCols', 'labels'])
  check(mainKept.length === 0, `the active-scope write preserves unrelated inner settings: ${mainKept.join(', ')}`)

  await innerPage.reload({ waitUntil: 'networkidle' })
  await innerPage.waitForSelector('.lock-screen', { timeout: 15000 })
  await settleAnimations(innerPage, 1400)
  const persistedInner = await readInner()
  check(persistedInner.accent.toLowerCase() === '#54aeff' && persistedInner.radius === '52px',
    `the inner Studio theme survives a reload: ${persistedInner.accent}/${persistedInner.radius}`)

  /* Reverse direction on the inner surface: Appearance re-derives the document. */
  await innerPage.locator('.unlock-pill').click()
  await innerPage.waitForSelector('.home-screen', { timeout: 8000 })
  await innerPage.locator('.home-settings').click()
  await innerPage.waitForSelector('.settings-app', { timeout: 8000 })
  await settingsPage(innerPage, 'Appearance')
  await innerPage.locator('.accent-swatch[aria-label="Mint"]').click()
  await innerPage.waitForTimeout(500)
  const legacyInner = await readInner()
  check(legacyInner.accent.toLowerCase() === '#4be0a8', `a legacy inner edit changes its shell: ${legacyInner.accent}`)
  check(legacyInner.mainSettings?.accent?.toLowerCase() === '#4be0a8', 'the legacy inner edit updates its Settings v1 key')
  check(legacyInner.main?.color?.accent?.toLowerCase() === '#4be0a8', 'the legacy inner edit re-derives the inner document')
  const legacyDrift = mirrorAgreement(legacyInner.main, legacyInner.mainSettings)
  check(legacyDrift.length === 0, `the re-derived inner document matches its Settings key: ${legacyDrift.join(', ')}`)
  const legacyKept = preserved(mainEdit.mainSettings, legacyInner.mainSettings, ['home', 'dock', 'clockFace', 'gridCols', 'labels'])
  check(legacyKept.length === 0, `the legacy edit keeps unrelated inner settings: ${legacyKept.join(', ')}`)

  await innerPage.locator('[data-open-studio]').click()
  await innerPage.waitForSelector('.studio-app', { timeout: 8000 })
  await innerPage.waitForTimeout(320)
  const reopened = await readInner()
  check(reopened.studioAccent.toLowerCase() === '#4be0a8', 'reopened Studio reads the re-derived document')
  check(reopened.scope === 'main' && reopened.inherited === 'false', 'the inner scope still owns its document')
  await innerPage.locator('.studio-scope[data-scope="cover"]').click()
  await innerPage.waitForTimeout(240)
  check((await readInner()).studioAccent.toLowerCase() === '#4be0a8', 'the cover override from the inner page survives the reload')

  /* Consumer surfaces keep the shared wallpaper picker, while the App scope
     has been removed from Studio entirely. */
  check((await innerPage.locator('[data-scope="app"]').count()) === 0, 'the App scope is absent from the inner Studio')
  check((await innerPage.locator('.studio-app-select').count()) === 0, 'there is no app picker in Studio')
  await innerPage.locator('[data-studio-mode-tab="assets"]').click()
  await innerPage.waitForTimeout(220)
  check((await innerPage.locator('.studio-app [data-wallpaper-picker]').count()) === 1, 'Studio keeps the shared wallpaper picker')
  check((await innerPage.locator('.studio-app [data-wallpaper-picker] button.wall-option').count()) > 0, 'the shared picker exposes wallpaper choices')
  check((await innerPage.locator('.studio-walls').count()) === 0, 'the duplicate Studio picker markup is still gone')

  await innerPage.close()
  await studioContext.close()
  log('studio', 'base/screen scopes, tokens, presets, reset, reload, inner mirror and the shared picker checked')

  check(errors.length === 0, `no browser console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
  const screenshots = readdirSync(OUT).filter((file) => file.endsWith('.png')).sort()
  const report = {
    ok: true,
    startedAt: new Date().toISOString(),
    base,
    editorialBase,
    viewport: { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 },
    checks: checkCount,
    screenshots,
    steps,
    errors,
  }
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`)
  record(`RESULT ${JSON.stringify(report)}`)
  console.log(`\nOK: ${checkCount} checks passed; ${screenshots.length} screenshots written to ${OUT}`)
} catch (error) {
  const cause = error instanceof Error ? error.message : String(error)
  const message = error instanceof Error ? error.stack || error.message : String(error)
  record(`FAIL ${message}`)
  // One compact final line. The fault harness requires this as proof that the
  // suite reached its checks: a launch failure reports 0 checks and cannot be
  // counted as a caught fault.
  record(`FAILED after ${checkCount} checks: ${cause}`)
  writeFileSync(REPORT, `${JSON.stringify({ ok: false, error: message, checks: checkCount, steps, errors }, null, 2)}\n`)
  process.exitCode = 1
} finally {
  await browser?.close().catch(() => {})
  if (server) await new Promise((resolvePromise) => server.close(resolvePromise))
}
