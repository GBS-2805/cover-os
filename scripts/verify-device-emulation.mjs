/**
 * Device-faithful launcher layout check.
 *
 * The inner Galaxy Z Flip7 panel is 1080 x 2400 physical pixels at 420 dpi,
 * so Android WebView presents an integer 411 x 914 CSS-pixel viewport at DPR
 * 2.625 (1080 / 2.625 = 411.43; Android rounds innerWidth to 411). The normal
 * browser harness renders the 948 px design canvas directly at 1080 px, which
 * hides exactly the small-type problem a phone sees. This harness uses the real
 * CSS viewport and DPR, captures physical-size PNGs, and asserts the home grid
 * geometry at the minimum, default and maximum label sizes, including a long
 * app name.
 */
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(import.meta.dirname, '..')
const DIST = join(ROOT, 'dist-native', 'client')
const OUT = join(ROOT, 'artifacts', 'device-emulation')
const PORT = 4179
const DPR = 2.625
const CSS_WIDTH = 411
const CSS_HEIGHT = 914
const SETTINGS_KEY = 'lumen.settings.main.v1'
const LONG_NAME = 'ALDI GROCERY PICKUP'
const ORIGIN = `http://127.0.0.1:${PORT}`

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}

function serve() {
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url ?? '/', ORIGIN).pathname)
      const relative = pathname === '/' ? 'index.html' : normalize(pathname).replace(/^([/\\])+/, '')
      let file = join(DIST, relative)
      if (!file.startsWith(DIST) || !existsSync(file) || relative.endsWith('/')) file = join(DIST, 'index.html')
      const body = await readFile(file)
      response.writeHead(200, {
        'content-type': contentTypes[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      })
      response.end(body)
    } catch {
      response.writeHead(404).end('not found')
    }
  })
  return new Promise((resolveReady, reject) => {
    server.once('error', reject)
    server.listen(PORT, '127.0.0.1', () => resolveReady(server))
  })
}

function settings(scale, cols = 4) {
  return {
    theme: 'dark',
    themePreset: 'custom',
    themeUpgrade: 'done',
    monoEra: '1.7',
    accent: '#EDEDED',
    accent2: '#9C9C9C',
    wallpaper: 'mono',
    wallDim: 12,
    clockFace: 'orbit',
    clockSeconds: true,
    corner: 'square',
    font: 'mono',
    iconStyle: 'pixel',
    iconShape: 'auto',
    motion: false,
    gridCols: cols,
    gridGap: 12,
    appLabelScale: scale,
    iconSize: 'medium',
    appLabels: true,
    fontScale: 1,
    showBatteryPct: true,
    suggestions: true,
  }
}

async function contextWithSettings(browser, scale, cols = 4) {
  const context = await browser.newContext({
    viewport: { width: CSS_WIDTH, height: CSS_HEIGHT },
    deviceScaleFactor: DPR,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    locale: 'en-US',
    timezoneId: 'America/Los_Angeles',
  })
  await context.addInitScript(
    ({ key, value }) => {
      if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, JSON.stringify(value))
    },
    { key: SETTINGS_KEY, value: settings(scale, cols) },
  )
  return context
}

async function openHome(page) {
  await page.goto(`${ORIGIN}/?os=1&surface=main`, { waitUntil: 'networkidle' })
  await page.locator('.boot').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {})
  // 1.9 boots straight to Home; the lock-first demo is the explicit ?lock=1 path.
  await page.locator('.home-screen').waitFor({ timeout: 6000 })
  await page.waitForTimeout(400)
}

async function setLongName(page) {
  const labels = page.locator('.home-apps .pager-page[aria-hidden="false"] .app-label')
  const count = await labels.count()
  if (count < 5) throw new Error(`expected at least five app labels, found ${count}`)
  await labels.nth(4).evaluate((element, name) => {
    element.textContent = name
  }, LONG_NAME)
  await page.waitForTimeout(120)
}

async function capture(browser, scale, name, { studio = false, cols = 4 } = {}) {
  const context = await contextWithSettings(browser, scale, cols)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(`${ORIGIN}/${studio ? '?app=1&surface=main' : '?os=1&surface=main'}`, { waitUntil: 'networkidle' })
  await page.locator('.boot').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {})
  if (studio) {
    await page.locator('.home-screen').waitFor({ timeout: 8000 })
    await page.locator('[data-customize-open]').click()
    await page.locator('[data-open-advanced]').click()
    await page.locator('[data-studio-preview]').waitFor({ timeout: 8000 })
    await page.waitForTimeout(600)
  } else {
    await page.locator('.home-screen').waitFor({ timeout: 6000 })
    await page.waitForTimeout(400)
    await setLongName(page)
  }
  const path = join(OUT, name)
  await page.screenshot({ path, animations: 'disabled' })
  const metrics = studio ? null : await measure(page)
  const size = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio }))
  await context.close()
  return { name, path, size, metrics, errors }
}

async function measure(page) {
  return page.evaluate(({ longName }) => {
    const grid = document.querySelector('.home-apps .pager-page[aria-hidden="false"] .home-grid-page')
    const pager = document.querySelector('.home-apps .pager')
    const labels = [...(grid?.querySelectorAll('.app-label') ?? [])]
    const cells = [...(grid?.querySelectorAll('.grid-slot') ?? [])]
    const iconBox = (cell) => {
      const icon = cell.querySelector('.app-icon')
      return icon ? icon.getBoundingClientRect() : null
    }
    const rowKey = (box) => Math.round(box.top)
    const boxes = cells.map((cell) => ({
      top: cell.getBoundingClientRect().top,
      bottom: cell.getBoundingClientRect().bottom,
      height: cell.getBoundingClientRect().height,
      icon: iconBox(cell),
    }))
    const rows = new Map()
    for (const item of boxes) {
      const key = rowKey(item)
      rows.set(key, [...(rows.get(key) ?? []), item])
    }
    const labelData = labels.map((label) => {
      const rect = label.getBoundingClientRect()
      const style = getComputedStyle(label)
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      if (context) context.font = style.font
      const letterSpacing = Number.parseFloat(style.letterSpacing) || 0
      const words = label.textContent.trim().split(/\s+/).filter(Boolean)
      const rendered = style.textTransform === 'uppercase' ? words.map((word) => word.toUpperCase()) : words
      const wordWidth = context
        ? Math.max(...rendered.map((word) => context.measureText(word).width + letterSpacing * Math.max(0, word.length - 1)))
        : 0
      const padding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
      return {
        wordWidth,
        availableWidth: label.clientWidth - padding,
        text: label.textContent,
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height,
        fontSize: parseFloat(getComputedStyle(label).fontSize),
        scrollHeight: label.scrollHeight,
        clientHeight: label.clientHeight,
        scrollWidth: label.scrollWidth,
        clientWidth: label.clientWidth,
        labelFit: label.dataset.labelFit,
        fitWidth: label.dataset.fitWidth,
        computed: (() => {
          const style = getComputedStyle(label)
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          if (context) context.font = style.font
          return {
            width: style.width,
            maxWidth: style.maxWidth,
            boxSizing: style.boxSizing,
            overflowWrap: style.overflowWrap,
            wordBreak: style.wordBreak,
            whiteSpace: style.whiteSpace,
            font: style.font,
            fit: label.style.getPropertyValue('--label-fit') || '(none)',
            measure: context
              ? Math.max(...label.textContent.trim().split(/\s+/).map((word) => context.measureText(word).width))
              : null,
          }
        })(),
        launch: (() => {
          const button = label.closest('.app-launch')
          if (!button) return null
          const rect = button.getBoundingClientRect()
          return {
            width: rect.width,
            height: rect.height,
            computedWidth: getComputedStyle(button).width,
            boxSizing: getComputedStyle(button).boxSizing,
            display: getComputedStyle(button).display,
          }
        })(),
      }
    })
    const iconHeights = boxes.map((item) => item.icon?.height ?? 0)
    const labelHeights = labelData.map((label) => label.height)
    if (!grid) throw new Error('no visible home grid')
    const columnWidths = getComputedStyle(grid).gridTemplateColumns
      .split(' ')
      .map((value) => parseFloat(value))
      .filter((value) => Number.isFinite(value))
    const canvas = document.querySelector('.os')
    const canvasScale = canvas ? canvas.getBoundingClientRect().width / 948 : 1
    const widgetCard = document.querySelector('.home-widget')?.getBoundingClientRect()
    const dockBox = document.querySelector('.dock')?.getBoundingClientRect()
    const firstIconTop = boxes[0]?.icon?.top ?? 0
    const lastCellBottom = Math.max(...boxes.map((item) => item.bottom))
    return {
      widgetGap: widgetCard ? firstIconTop - widgetCard.bottom : 0,
      dockGap: dockBox ? dockBox.top - lastCellBottom : 0,
      longName,
      canvasScale,
      viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      columns: columnWidths,
      rowGap: parseFloat(getComputedStyle(grid).rowGap),
      rows: [...rows.values()].map((row) => ({
        count: row.length,
        topSpread: Math.max(...row.map((item) => item.top)) - Math.min(...row.map((item) => item.top)),
        bottomSpread: Math.max(...row.map((item) => item.bottom)) - Math.min(...row.map((item) => item.bottom)),
        iconTopSpread:
          Math.max(...row.map((item) => item.icon?.top ?? 0)) - Math.min(...row.map((item) => item.icon?.top ?? 0)),
        heightSpread: Math.max(...row.map((item) => item.height)) - Math.min(...row.map((item) => item.height)),
      })),
      labelHeights,
      labelHeightSpread: Math.max(...labelHeights) - Math.min(...labelHeights),
      labelTops: labelData.map((label) => label.top),
      iconHeights,
      iconHeightSpread: Math.max(...iconHeights) - Math.min(...iconHeights),
      iconFontSizes: labelData.map((label) => label.fontSize),
      fontSizes: [...new Set(labelData.map((label) => label.fontSize))],
      effectiveFontSizes: labelData.map((label) => label.fontSize * canvasScale),
      overflow: labelData
        .filter((label) => label.scrollHeight > label.clientHeight + 1 || label.scrollWidth > label.clientWidth + 1)
        .map((label) => ({ text: label.text, scrollHeight: label.scrollHeight, clientHeight: label.clientHeight })),
      // Canvas text measurement can differ from painted glyph advances by a
      // pixel or two; the scrollWidth check above remains the hard clip test.
      wordOverflow: labelData
        .filter((label) => label.wordWidth > label.availableWidth + 4)
        .map((label) => ({ text: label.text, wordWidth: label.wordWidth, availableWidth: label.availableWidth })),
      labels: labelData.map((label) => ({
        text: label.text,
        fontSize: label.fontSize,
        labelFit: label.labelFit,
        fitWidth: label.fitWidth,
        clientWidth: label.clientWidth,
      })),
      longLabel: labelData.find((label) => label.text === longName) ?? null,
      rowsFit:
        pager == null
          ? null
          : Math.max(...boxes.map((item) => item.bottom)) <= pager.getBoundingClientRect().bottom + 1,
      pagerBottom: pager?.getBoundingClientRect().bottom ?? null,
      lastCellBottom: Math.max(...boxes.map((item) => item.bottom)),
    }
  }, { longName: LONG_NAME })
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function checkMetrics(label, metrics, expectedScale, expectedCols = 4) {
  assert(metrics.viewport.width === CSS_WIDTH && metrics.viewport.height === CSS_HEIGHT, `${label}: wrong CSS viewport`)
  assert(metrics.viewport.dpr === DPR, `${label}: wrong DPR`)
  assert(metrics.columns.length === expectedCols, `${label}: expected ${expectedCols} columns`)
  assert(Math.max(...metrics.columns) - Math.min(...metrics.columns) < 0.5, `${label}: uneven columns`)
  assert(metrics.labelHeightSpread < 0.5, `${label}: label heights differ by ${metrics.labelHeightSpread}px`)
  assert(metrics.iconHeightSpread < 0.5, `${label}: icon heights differ by ${metrics.iconHeightSpread}px`)
  assert(metrics.overflow.length === 0, `${label}: labels overflow: ${JSON.stringify(metrics.overflow)}`)
  assert(metrics.wordOverflow.length === 0, `${label}: words break mid-word: ${JSON.stringify(metrics.wordOverflow)}`)
  assert(metrics.rowsFit, `${label}: last row extends past the pager`)
  assert(metrics.widgetGap >= 8, `${label}: widget and grid are only ${metrics.widgetGap}px apart`)
  assert(metrics.widgetGap <= 40, `${label}: widget-to-grid gap balloons to ${metrics.widgetGap}px`)
  assert(metrics.dockGap >= 8, `${label}: grid runs within ${metrics.dockGap}px of the dock`)
  assert(metrics.rows.length === 4, `${label}: expected four rows, found ${metrics.rows.length}`)
  for (const row of metrics.rows) {
    assert(row.count <= expectedCols, `${label}: a row has ${row.count} cells, expected at most ${expectedCols}`)
    assert(row.topSpread < 0.5, `${label}: cells in one row start at different tops`)
    assert(row.bottomSpread < 0.5, `${label}: cells in one row end at different bottoms`)
    assert(row.iconTopSpread < 0.5, `${label}: icons in one row have different tops`)
    assert(row.heightSpread < 0.5, `${label}: cells in one row have different heights`)
  }
  assert(metrics.longLabel, `${label}: long-name label is missing`)
  assert(metrics.longLabel.text === LONG_NAME, `${label}: long-name label changed`)
  assert(metrics.longLabel.scrollHeight <= metrics.longLabel.clientHeight + 1, `${label}: long name is clipped`)
  assert(metrics.longLabel.fontSize > 0, `${label}: no long-label font size`)
  const base = expectedCols === 4 ? 20 : 27
  const expectedDesignPx = base * expectedScale
  assert(
    metrics.longLabel.fontSize <= expectedDesignPx + 0.15 && metrics.longLabel.fontSize >= expectedDesignPx * 0.7 - 0.15,
    `${label}: long label font is ${metrics.longLabel.fontSize} design px, outside the requested ${expectedDesignPx}px and 70% floor`,
  )
  const effectivePx = metrics.effectiveFontSizes[0]
  assert(effectivePx > (expectedScale === 1 ? 8 : 11.5), `${label}: effective label size is only ${effectivePx}px`)
  return {
    scale: expectedScale,
    cols: expectedCols,
    fontSizeDesignPx: metrics.longLabel.fontSize,
    fontSizeCssPx: effectivePx,
    longLabel: metrics.longLabel,
  }
}

async function verifyLiveControl(browser) {
  const context = await contextWithSettings(browser, 1)
  const page = await context.newPage()
  await openHome(page)
  await page.locator('[aria-label="Open launcher settings"]').click()
  await page.locator('.settings-app').waitFor({ timeout: 5000 })
  await page.getByText('Home & cover', { exact: true }).first().click()
  await page.locator('#settings-home').waitFor({ timeout: 5000 })
  const slider = page.locator('input[aria-label="App label size"]')
  await slider.waitFor({ timeout: 5000 })
  const min = await slider.getAttribute('min')
  const max = await slider.getAttribute('max')
  const step = await slider.getAttribute('step')
  await slider.focus()
  await page.keyboard.press('End')
  await page.waitForTimeout(250)
  const liveScale = await page.locator('.os').evaluate((element) => getComputedStyle(element).getPropertyValue('--app-label-scale').trim())
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').appLabelScale, SETTINGS_KEY)
  await page.locator('#settings-home').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(OUT, 'settings-home-control.png'), animations: 'disabled' })
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('.boot').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {})
  await page.locator('.home-screen').waitFor({ timeout: 6000 })
  const afterReload = await page.locator('.os').evaluate((element) => getComputedStyle(element).getPropertyValue('--app-label-scale').trim())
  await context.close()
  assert(min === '1' && max === '1.8' && step === '0.1', `unexpected slider range ${min}–${max} step ${step}`)
  assert(liveScale === '1.8', `live label scale was ${liveScale}, expected 1.8`)
  assert(stored === 1.8, `stored label scale was ${stored}, expected 1.8`)
  assert(afterReload === '1.8', `label scale after reload was ${afterReload}, expected 1.8`)
  return { min, max, step, liveScale, afterReload, stored }
}

const server = await serve()
const browser = await chromium.launch({ headless: true })
try {
  await mkdir(OUT, { recursive: true })
  const results = []
  for (const { scale, cols, name } of [
    { scale: 1, cols: 4, name: 'home-min-1.0x-4col-long-name.png' },
    { scale: 1.4, cols: 4, name: 'home-default-1.4x-4col-long-name.png' },
    { scale: 1.4, cols: 3, name: 'home-default-1.4x-3col-long-name.png' },
    { scale: 1.8, cols: 4, name: 'home-max-1.8x-4col-long-name.png' },
  ]) {
    const captured = await capture(browser, scale, name, { cols })
    assert(captured.errors.length === 0, `${name}: page errors: ${captured.errors.join(' | ')}`)
    const checked = checkMetrics(name, captured.metrics, scale, cols)
    results.push({ ...captured, checked })
    console.log(
      `✓ ${name}: ${checked.fontSizeDesignPx.toFixed(2)} design px / ${checked.fontSizeCssPx.toFixed(2)} CSS px labels, long label ${captured.metrics.longLabel.clientHeight}px`,
    )
  }
  const studio = await capture(browser, 1.4, 'studio-default-1.4x.png', { studio: true })
  assert(studio.errors.length === 0, `studio: page errors: ${studio.errors.join(' | ')}`)
  results.push(studio)
  console.log('✓ studio-default-1.4x.png')
  const control = await verifyLiveControl(browser)
  results.push({ name: 'settings-home-control.png', path: join(OUT, 'settings-home-control.png') })
  console.log(`✓ control 1.0–1.8 step 0.1; live ${control.liveScale}, after reload ${control.afterReload}`)
  await writeFile(
    join(OUT, 'report.json'),
    JSON.stringify({ viewport: { width: CSS_WIDTH, height: CSS_HEIGHT, dpr: DPR }, control, results }, null, 2),
  )
  console.log(`Saved ${results.length} screenshots and report.json to artifacts/device-emulation/`)
} finally {
  await browser.close()
  await new Promise((resolveClose) => server.close(resolveClose))
}
