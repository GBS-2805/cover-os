#!/usr/bin/env node
/**
 * Deterministic proof that the shade's release path reads velocity.
 *
 * A real finger flick cannot be reproduced through a tool-driven pointer: every
 * synthesized move costs a round trip, so the fastest throw measured here was
 * 0.1 px/ms against a 0.8 px/ms rule. This test removes the timing problem
 * without touching the production path: it dispatches real `PointerEvent`s into
 * the page and hands each move a list of coalesced points with explicit
 * timestamps — exactly the shape a browser delivers for a fast drag, and exactly
 * what the handler already reads. The handler is not bypassed: pointerdown,
 * pointermove and pointerup all run, and the assertions are on the resulting
 * screen, not on the helper.
 *
 *   node scripts/verify-shade.mjs          # build + run the four outcomes
 *
 * Outcomes required:
 *   fast downward flick, released above halfway   -> closes
 *   fast upward flick, released below halfway     -> opens
 *   slow release past halfway                     -> closes
 *   slow release before halfway                   -> springs back open
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'mockups/studio-revamp/dist/mockup')
const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.log('build missing — running build-mockup.mjs')
  execFileSync('node', ['scripts/build-mockup.mjs'], { cwd: ROOT, stdio: 'inherit' })
}

/* Chromium cannot start on a bare host without its shared libraries and a
 * usable system font. The project prepares both without root; the browser gate
 * eval's the same output, so this test does too instead of assuming a setup. */
function prepareBrowserRuntime() {
  const script = join(ROOT, 'scripts/prepare-browser-runtime.sh')
  if (!existsSync(script)) return
  let lines = []
  try {
    lines = execFileSync('bash', [script, '--print-env'], { cwd: ROOT }).toString().split('\n')
  } catch (error) {
    console.log(`browser runtime could not be prepared: ${String(error.message).split('\n')[0]}`)
    return
  }
  for (const line of lines) {
    const match = line.match(/^export (\w+)='(.*)'$/)
    if (match) process.env[match[1]] = match[2]
  }
}

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  const relative = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '')
  const file = join(DIST, relative === '' ? 'index.html' : relative)
  if (!file.startsWith(DIST + sep)) {
    response.writeHead(403).end('forbidden')
    return
  }
  try {
    const body = readFileSync(file)
    response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' })
    response.end(body)
  } catch {
    response.writeHead(404).end('not found')
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}/`

const failures = []
const passes = []
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

prepareBrowserRuntime()
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } })
page.on('pageerror', (error) => failures.push(`page error: ${error.message}`))
await page.goto(origin, { waitUntil: 'load' })
await page.waitForFunction(() => window.LumenBuilder && window.LumenStudio && window.LumenOS, null, { timeout: 15000 })

/* One gesture through the real handlers. `points` are offsets from the start,
 * each with its own timestamp offset in ms, delivered as coalesced positions. */
async function gesture({ start, points, pointerup = true }) {
  return page.evaluate(
    async ({ start, points, pointerup }) => {
      const board = document.getElementById('artboard')
      const make = (type, y) =>
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          clientX: Math.round(board.getBoundingClientRect().width / 2),
          clientY: y,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
        })
      const rect = board.getBoundingClientRect()
      const startY = start === 'bottom' ? Math.round(rect.bottom - 30) : Math.round(rect.top + 24)
      const t0 = performance.now()

      board.dispatchEvent(make('pointerdown', startY))
      const coalesced = points.map(({ dy, dt }) => ({ clientY: startY + dy, timeStamp: t0 + dt }))
      const move = make('pointermove', coalesced[coalesced.length - 1].clientY)
      Object.defineProperty(move, 'getCoalescedEvents', { value: () => coalesced })
      window.dispatchEvent(move)

      const beforeRelease = {
        screen: window.LumenBuilder.state().screen,
        progress: window.LumenStore.get('shadeProgress'),
        raw: window.LumenBuilder.state(),
      }
      if (pointerup) window.dispatchEvent(make('pointerup', coalesced[coalesced.length - 1].clientY))
      await new Promise((done) => setTimeout(done, 60))
      return {
        beforeRelease,
        after: {
          screen: window.LumenBuilder.state().screen,
          progress: window.LumenStore.get('shadeProgress'),
          velocity: window.LumenStore.get('shadeVelocity'),
          outcome: window.LumenStore.get('shadeOutcome'),
          flick: window.LumenStore.get('shadeFlick'),
        },
        rule: {
          closeFast: window.LumenOS.shouldCloseShade(0.9, 1.5),
          closeSlow: window.LumenOS.shouldCloseShade(0.9, 0.1),
          openFast: window.LumenOS.shouldOpenShade(0.2, -1.5),
          openSlow: window.LumenOS.shouldOpenShade(0.2, -0.1),
        },
      }
    },
    { start, points, pointerup },
  )
}

const reset = (mode) =>
  page.evaluate((mode) => (mode === 'open' ? window.LumenBuilder.openShade() : window.LumenBuilder.closeShade()), mode)
const state = () => page.evaluate(() => window.LumenBuilder.state())

async function check(name, fn) {
  try {
    const detail = await fn()
    passes.push(`${name}${detail ? ` — ${detail}` : ''}`)
  } catch (error) {
    failures.push(`${name} — ${error.message}`)
  }
}

await check('fast downward flick closes above halfway', async () => {
  await reset('open')
  const result = await gesture({ start: 'head', points: [{ dy: 40, dt: 10 }, { dy: 80, dt: 20 }] })
  const { beforeRelease, after } = result
  assert(beforeRelease.progress > 0.6, `released at ${beforeRelease.progress}, not above the halfway threshold`)
  assert(after.velocity > 0.8, `velocity ${after.velocity} px/ms did not reach the flick speed`)
  assert(after.screen === 'home', `screen is ${after.screen}, expected home`)
  assert(after.outcome === 'closed', `outcome is ${after.outcome}`)
  return `released at ${beforeRelease.progress} with ${after.velocity} px/ms → ${after.outcome} (screen ${after.screen})`
})

await check('fast upward flick opens below halfway', async () => {
  await reset('closed')
  const result = await gesture({ start: 'bottom', points: [{ dy: -40, dt: 10 }, { dy: -80, dt: 20 }] })
  const { beforeRelease, after } = result
  assert(beforeRelease.progress < 0.4, `released at ${beforeRelease.progress}, not below the halfway threshold`)
  assert(after.velocity < -0.8, `velocity ${after.velocity} px/ms did not reach the flick speed`)
  assert(after.screen === 'shade', `screen is ${after.screen}, expected shade`)
  assert(after.outcome === 'open', `outcome is ${after.outcome}`)
  return `released at ${beforeRelease.progress} with ${after.velocity} px/ms → ${after.outcome} (screen ${after.screen})`
})

await check('slow release past halfway closes', async () => {
  await reset('open')
  const result = await gesture({
    start: 'head',
    points: [{ dy: 90, dt: 150 }, { dy: 140, dt: 300 }, { dy: 200, dt: 450 }],
  })
  const { beforeRelease, after } = result
  assert(beforeRelease.progress < 0.6, `released at ${beforeRelease.progress}, expected below the threshold`)
  assert(Math.abs(after.velocity) <= 0.8, `velocity ${after.velocity} px/ms was fast enough to be a flick`)
  assert(after.flick === false, 'the release was counted as a flick')
  assert(after.screen === 'home', `screen is ${after.screen}, expected home`)
  return `released at ${beforeRelease.progress} with ${after.velocity} px/ms → ${after.outcome}`
})

await check('slow release before halfway springs back open', async () => {
  await reset('open')
  const result = await gesture({ start: 'head', points: [{ dy: 30, dt: 150 }, { dy: 60, dt: 300 }] })
  const { beforeRelease, after } = result
  assert(beforeRelease.progress > 0.6, `released at ${beforeRelease.progress}, expected above the threshold`)
  assert(after.flick === false, 'the release was counted as a flick')
  assert(after.screen === 'shade', `screen is ${after.screen}, expected shade`)
  assert(after.progress === 1, `progress settled at ${after.progress}, expected 1`)
  return `released at ${beforeRelease.progress} with ${after.velocity} px/ms → sprang back to ${after.progress}`
})

await check('slow upward release before halfway stays closed', async () => {
  await reset('closed')
  const result = await gesture({ start: 'bottom', points: [{ dy: -30, dt: 150 }, { dy: -60, dt: 300 }] })
  const { beforeRelease, after } = result
  assert(beforeRelease.progress < 0.4, `released at ${beforeRelease.progress}, expected below the threshold`)
  assert(after.screen === 'home', `screen is ${after.screen}, expected home`)
  return `released at ${beforeRelease.progress} with ${after.velocity} px/ms → ${after.outcome}`
})

await check('the rule reads both directions', async () => {
  const rule = await page.evaluate(() => ({
    closeFast: window.LumenOS.shouldCloseShade(0.9, 1.5),
    closeSlow: window.LumenOS.shouldCloseShade(0.9, 0.1),
    openFast: window.LumenOS.shouldOpenShade(0.2, -1.5),
    openSlow: window.LumenOS.shouldOpenShade(0.2, -0.1),
  }))
  assert(rule.closeFast === true && rule.closeSlow === false, 'the close rule does not separate flick from placement')
  assert(rule.openFast === true && rule.openSlow === false, 'the open rule does not separate flick from placement')
  return 'close: fast true / slow false; open: fast true / slow false'
})

const final = await state()
await browser.close()
server.close()

for (const pass of passes) console.log(`PASS  ${pass}`)
for (const failure of failures) console.log(`FAIL  ${failure}`)
console.log(`\n${passes.length} passed, ${failures.length} failed — final screen ${final.screen}, progress ${final.progress}`)
process.exit(failures.length ? 1 : 0)
