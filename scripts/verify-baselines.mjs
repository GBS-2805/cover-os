#!/usr/bin/env bun
/**
 * Phase 0 screenshot baselines: ten approved captures, compared, never rewritten
 * by a normal test run.
 *
 *   bun run verify:baselines          # capture and compare; exit 1 on any drift
 *   bun run baseline:update           # explicit refresh of the approved set
 *
 * The capture set is home, lock, shade, drawer and Settings at 948x1048 (cover,
 * ?app=1) and 1080x2400 (inner, ?app=1&surface=main). Every capture starts from
 * a fresh page load with storage cleared, so one screen cannot leak state into
 * the next, and the conditions that make a capture reproducible are pinned in
 * artifacts/baselines/phase-0/manifest.json: app version, viewport, device scale
 * factor, frozen clock, query string, animations disabled at screenshot time and
 * the browser runtime prepared by scripts/prepare-browser-runtime.sh.
 *
 * A capture that differs is reported with both digests and copied to
 * artifacts/evidence/baselines-actual/ for review; the approved PNGs are left
 * untouched. Only --update writes them, which is why it is a separate command.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { inflateSync } from 'node:zlib'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist', 'client')
const BASELINE_DIR = join(ROOT, 'artifacts', 'baselines', 'phase-0')
const MANIFEST = join(BASELINE_DIR, 'manifest.json')
const ACTUAL_DIR = join(ROOT, 'artifacts', 'evidence', 'baselines-actual')

/* Frozen so clock and "x hours ago" text are identical on every run. */
const FIXED_TIME = new Date('2026-03-14T09:41:00.000Z')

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

const SURFACES = [
  { name: 'cover', query: '?app=1', viewport: { width: 948, height: 1048 } },
  { name: 'inner', query: '?app=1&surface=main', viewport: { width: 1080, height: 2400 } },
]
const SCREENS = ['lock', 'home', 'shade', 'drawer', 'settings']

const update = process.argv.slice(2).includes('--update')

function versionInfo() {
  const build = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8'))
  return { version: build.versionName ?? null, versionCode: Number(build.versionCode ?? 0) }
}

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function playwrightVersion() {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'node_modules/playwright/package.json'), 'utf8')).version
  } catch {
    return null
  }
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
        'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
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
  if (!address || typeof address === 'string') throw new Error('could not determine the local server port')
  return { server, port: address.port }
}

function prepareBrowserRuntime() {
  const script = join(ROOT, 'scripts', 'prepare-browser-runtime.sh')
  if (!existsSync(script)) return 'scripts/prepare-browser-runtime.sh is missing; ambient environment used'
  try {
    const output = execFileSync('bash', [script, '--print-env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    let applied = 0
    for (const line of output.split('\n')) {
      const match = line.match(/^export ([A-Z_][A-Z0-9_]*)=(.*)$/)
      if (!match) continue
      process.env[match[1]] = match[2].replace(/^'(.*)'$/, '$1')
      applied += 1
    }
    return `scripts/prepare-browser-runtime.sh (${applied} variables)`
  } catch (error) {
    return `not prepared: ${String(error?.stderr || error?.message || error).trim().split('\n')[0]}`
  }
}

/* Wait for finite CSS animations to finish, bounded by `cap`. Infinite loops are
   ignored. Screenshots also pass animations: 'disabled', so this only keeps the
   DOM settled before an assertion or a capture. */
const settleAnimations = (target, cap) =>
  target.evaluate(async (limit) => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
    await frame()
    await frame()
    const running = document.getAnimations().filter((animation) => {
      if (animation.playState !== 'running') return false
      const timing = animation.effect?.getTiming?.()
      return !timing || timing.iterations !== Infinity
    })
    if (!running.length) return null
    await Promise.race([
      Promise.all(running.map((animation) => animation.finished.catch(() => {}))),
      new Promise((r) => setTimeout(r, limit)),
    ])
    return null
  }, cap)

/* Dependency-free PNG decode + pixel diff. Byte equality is not a usable
   baseline across machines: font anti-aliasing moves a few hundred pixels by a
   level or two even when the render is identical for every practical purpose.
   A capture therefore fails when more than MAX_CHANGED_PIXELS pixels differ by
   more than PIXEL_DELTA levels, or when the image size changes; a real visual
   change moves far more than that. */
const PIXEL_DELTA = 12
const MAX_CHANGED_PIXELS = 600

function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG')
  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  let interlace = 0
  const idat = []
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    const data = buffer.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
      interlace = data[12]
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') {
      break
    }
    offset += 12 + length
  }
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`unsupported PNG: depth ${bitDepth}, colour type ${colorType}, interlace ${interlace}`)
  }
  const channels = colorType === 6 ? 4 : 3
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const out = Buffer.alloc(width * height * 4)
  let previous = Buffer.alloc(stride)
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)]
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)))
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? line[x - channels] : 0
      const b = previous[x]
      const c = x >= channels ? previous[x - channels] : 0
      if (filter === 1) line[x] = (line[x] + a) & 0xff
      else if (filter === 2) line[x] = (line[x] + b) & 0xff
      else if (filter === 3) line[x] = (line[x] + ((a + b) >> 1)) & 0xff
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        line[x] = (line[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff
      } else if (filter !== 0) {
        throw new Error(`unknown PNG filter ${filter}`)
      }
    }
    for (let x = 0; x < width; x += 1) {
      const dst = (y * width + x) * 4
      out[dst] = line[x * channels]
      out[dst + 1] = line[x * channels + 1]
      out[dst + 2] = line[x * channels + 2]
      out[dst + 3] = channels === 4 ? line[x * channels + 3] : 255
    }
    previous = line
  }
  return { width, height, data: out }
}

function comparePng(expectedFile, actualFile) {
  const a = decodePng(readFileSync(expectedFile))
  const b = decodePng(readFileSync(actualFile))
  if (a.width !== b.width || a.height !== b.height) {
    return { sizeChanged: true, changed: a.width * a.height, total: a.width * a.height, bbox: null }
  }
  let changed = 0
  let minX = a.width
  let minY = a.height
  let maxX = -1
  let maxY = -1
  for (let i = 0; i < a.data.length; i += 4) {
    const delta = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]),
    )
    if (delta <= PIXEL_DELTA) continue
    changed += 1
    const pixel = i / 4
    const x = pixel % a.width
    const y = (pixel - x) / a.width
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }
  return { sizeChanged: false, changed, total: a.width * a.height, bbox: maxX >= 0 ? [minX, minY, maxX, maxY] : null }
}

/* Motion-driven transitions are not CSS animations, so a fixed settle can catch
   one mid-flight. Capture until two consecutive frames are byte-identical (or the
   budget runs out) so a comparison only ever sees settled pixels. */
async function captureStable(page, file) {
  let previous = null
  let streak = 0
  for (let attempt = 0; attempt < 14; attempt += 1) {
    const buffer = await page.screenshot({ animations: 'disabled' })
    if (previous && buffer.equals(previous)) {
      streak += 1
      /* Three identical frames, not two: a long easing tail can produce one
         identical pair and still move by a subpixel afterwards. */
      if (streak >= 2) {
        writeFileSync(file, buffer)
        return
      }
    } else {
      streak = 0
    }
    previous = buffer
    await page.waitForTimeout(200)
  }
  writeFileSync(file, previous)
}

async function captureScreen(page, base, screen) {
  // Approved captures are the explicit lock-first demo path. The shipped
  // launcher now opens Home, so keep this fixture on its documented state.
  const lockEntry = new URL(base)
  lockEntry.searchParams.set('lock', '1')
  await page.goto(lockEntry.toString(), { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.lock-screen', { timeout: 15000 })
  /* The boot overlay covers the app and swallows clicks; wait for it to leave. */
  await page.locator('.boot').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {})
  if (await page.locator('.boot').count()) throw new Error('the boot overlay never left; cannot capture a settled screen')
  /* Freeze the clock only after the boot gate has finished: that gate advances on
     real elapsed time, so freezing it from the first frame would stall the exit
     animation forever. One clock tick after freezing re-renders the widget at the
     pinned time, which is what makes two captures comparable. */
  await page.clock.setFixedTime(FIXED_TIME)
  await page.waitForTimeout(1100)
  await settleAnimations(page, 1200)
  if (screen !== 'lock') {
    await page.locator('.unlock-pill').click()
    await page.waitForSelector('.home-screen', { timeout: 8000 })
    await settleAnimations(page, 1200)
    if (screen === 'drawer') {
      await page.locator('button[aria-label="All apps"]').click()
      await page.waitForSelector('.drawer-screen', { timeout: 8000 })
    } else if (screen === 'shade') {
      await page.keyboard.press('q')
      await page.waitForSelector('.quick-panel', { timeout: 5000 })
    } else if (screen === 'settings') {
      await page.locator('.home-settings').click()
      await page.waitForSelector('.settings-app', { timeout: 8000 })
    }
    await settleAnimations(page, 1200)
  }
}

async function main() {
  if (!existsSync(join(DIST, 'index.html'))) {
    console.error('dist/client/index.html is missing — run `bun run build` first (verify:baselines does this).')
    process.exit(2)
  }

  const outDir = update ? BASELINE_DIR : mkdtempSync(join(tmpdir(), 'lumen-baselines-'))
  mkdirSync(outDir, { recursive: true })

  const runtime = prepareBrowserRuntime()
  const app = versionInfo()
  const { server, port } = await startStaticServer()
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
  })
  const captured = {}
  try {
    for (const surface of SURFACES) {
      const base = `http://127.0.0.1:${port}/${surface.query}`
      for (const screen of SCREENS) {
        const name = `${surface.name}-${screen}.png`
        /* One context per capture: the fixed clock must not survive into the next
           navigation, where the boot gate would stall on frozen elapsed time, and
           a fresh profile keeps each screen independent. */
        const context = await browser.newContext({ viewport: surface.viewport, deviceScaleFactor: 1 })
        const page = await context.newPage()
        try {
          await captureScreen(page, base, screen)
          const file = join(outDir, name)
          await captureStable(page, file)
          captured[name] = sha256(file)
          console.log(`captured ${name}`)
        } finally {
          await context.close()
        }
      }
    }
  } finally {
    await browser.close().catch(() => {})
    await new Promise((resolvePromise) => server.close(resolvePromise))
  }

  const conditions = {
    version: app.version,
    versionCode: app.versionCode,
    playwright: playwrightVersion(),
    browserRuntime: runtime,
    clock: FIXED_TIME.toISOString(),
    deviceScaleFactor: 1,
    animations: 'disabled at screenshot time, captured only after three identical frames',
    comparison: `pixel diff: fail above ${MAX_CHANGED_PIXELS} pixels with a channel delta >${PIXEL_DELTA}, or a size change`,
    storage: 'localStorage cleared and page reloaded before every capture',
    viewports: Object.fromEntries(SURFACES.map((s) => [s.name, `${s.viewport.width}x${s.viewport.height}`])),
    queries: Object.fromEntries(SURFACES.map((s) => [s.name, s.query])),
    screens: SCREENS,
  }

  if (update) {
    const manifest = { phase: 'phase-0', capturedAt: new Date().toISOString(), conditions, captures: captured }
    writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
    console.log(`\nwrote ${Object.keys(captured).length} baselines and ${MANIFEST.replace(`${ROOT}/`, '')}`)
    console.log('review the diff (git diff --stat artifacts/baselines) before committing; nothing was compared.')
    return
  }

  if (!existsSync(MANIFEST)) {
    console.error(`no approved baseline set at ${MANIFEST.replace(`${ROOT}/`, '')} — create one with \`bun run baseline:update\` and review it.`)
    process.exit(2)
  }
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  const approved = manifest.captures ?? {}
  const changed = []
  const tolerated = []
  const missing = []
  const unchecked = []
  for (const [name, expected] of Object.entries(approved)) {
    const file = join(BASELINE_DIR, name)
    if (!existsSync(file)) {
      missing.push(name)
      continue
    }
    if (sha256(file) !== expected) {
      unchecked.push(name) // the approved PNG itself changed without --update
      continue
    }
    if (!(name in captured)) missing.push(name)
    else if (captured[name] === expected) continue
    else {
      const diff = comparePng(file, join(outDir, name))
      if (diff.sizeChanged || diff.changed > MAX_CHANGED_PIXELS) changed.push(name)
      else tolerated.push(name)
    }
  }
  const extra = Object.keys(captured).filter((name) => !(name in approved))
  const approvedFiles = readdirSync(BASELINE_DIR).filter((name) => name.endsWith('.png'))
  const extraFiles = approvedFiles.filter((name) => !(name in approved))

  for (const name of Object.keys(captured)) {
    if (changed.includes(name)) console.log(`CHANGED ${name} (actual ${captured[name].slice(0, 12)}…)`)
    else if (!missing.includes(name) && !unchecked.includes(name) && name in approved) console.log(`ok      ${name}`)
  }
  for (const name of tolerated) console.log(`ok      ${name} (within pixel tolerance)`)
  for (const name of missing) console.log(`MISSING ${name} (no approved capture)`)
  for (const name of unchecked) console.log(`EDITED  ${name} (approved PNG no longer matches its own manifest digest)`)
  for (const name of [...extra, ...extraFiles]) console.log(`EXTRA   ${name} (capture not in the approved set)`)

  const problems = changed.length + missing.length + unchecked.length + extra.length + extraFiles.length
  if (problems) {
    mkdirSync(ACTUAL_DIR, { recursive: true })
    for (const name of [...changed, ...extra]) {
      if (existsSync(join(outDir, name))) copyFileSync(join(outDir, name), join(ACTUAL_DIR, name))
    }
    console.error(`\nRESULT: ${problems} baseline problem(s); approved set untouched.`)
    console.error(`actual captures copied to ${ACTUAL_DIR.replace(`${ROOT}/`, '')} for review.`)
    console.error('if the change is intentional, run `bun run baseline:update` and review the diff.')
    process.exitCode = 1
    return
  }
  console.log(`\nRESULT: ${Object.keys(captured).length} captures match the approved Phase 0 baselines.`)
}

await main().finally(() => {
  if (!update) {
    // Temp captures are disposable; evidence copies for failures were already made.
    for (const name of readdirSync(tmpdir()).filter((entry) => entry.startsWith('lumen-baselines-'))) {
      rmSync(join(tmpdir(), name), { recursive: true, force: true })
    }
  }
})
