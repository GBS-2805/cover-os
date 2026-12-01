// Focused proof for the Astryx source build.
//
// Serves the production output, checks that StyleX compiled Astryx source into
// the emitted stylesheet and linked it from HTML, then drives the Studio's real
// Appearance controls: Astryx segmented controls that write color mode and
// writing direction into ThemeDoc, so both are undoable and survive a reload.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist', 'client')
const OUT = join(ROOT, 'artifacts', 'evidence')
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

let checks = 0
const pass = (ok, message) => {
  if (!ok) throw new Error(`CHECK FAILED: ${message}`)
  checks += 1
  console.log(`PASS ${message}`)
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
        response.writeHead(403)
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
        response.writeHead(404)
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
      response.writeHead(400)
      response.end('Bad request')
    }
  })
  await new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolvePromise)
  })
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Could not determine server port')
  return { server, port: address.port }
}

let server
let browser
try {
  if (!existsSync(join(DIST, 'index.html'))) {
    throw new Error('dist/client/index.html is missing; run bun run build first')
  }
  mkdirSync(OUT, { recursive: true })

  const html = readFileSync(join(DIST, 'index.html'), 'utf8')
  const stylexHref = html.match(/href="\.\/(assets\/astryx-stylex-[^"]+\.css)"/)?.[1]
  pass(Boolean(stylexHref), 'production HTML links the compiled Astryx stylesheet')
  const stylexCss = readFileSync(join(DIST, stylexHref), 'utf8')
  pass(/@layer astryx-base\s*\{/.test(stylexCss), 'compiled Astryx rules are emitted in @layer astryx-base')
  pass(/\.astryx[a-z0-9]{4,8}/.test(stylexCss), 'compiled stylesheet contains Astryx atomic class rules')

  const local = await startStaticServer()
  server = local.server
  const origin = `http://127.0.0.1:${local.port}`
  const errors = []
  const externalRequests = new Set()

  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 948, height: 1048 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`page: ${error.message}`))
  page.on('request', (request) => {
    if (!/^https?:/i.test(request.url())) return
    const url = new URL(request.url())
    if (url.origin !== origin) externalRequests.add(request.url())
  })

  await page.goto(`${origin}/?app=1&legacy=1&lock=1`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.os', { timeout: 15000 })
  await page.locator('.unlock-pill').click()
  await page.waitForSelector('.home-screen', { timeout: 8000 })
  await page.locator('.home-settings').click()
  await page.waitForSelector('.settings-app', { timeout: 8000 })
  if (await page.locator('.settings-all').count()) {
    await page.locator('.settings-all').click()
    await page.waitForTimeout(160)
  }
  await page.getByRole('button', { name: 'Open Appearance settings' }).click()
  await page.waitForTimeout(250)
  await page.locator('[data-open-studio]').click()
  await page.waitForSelector('.studio-app', { timeout: 8000 })
  await page.locator('[data-studio-mode-tab="look"]').click()
  await page.waitForSelector('[data-astryx-appearance]', { timeout: 8000 })
  await page.waitForTimeout(350)

  const before = await page.evaluate(() => {
    const appearance = document.querySelector('[data-astryx-appearance]')
    if (!appearance) throw new Error('Astryx appearance controls are missing')
    const studio = document.querySelector('.studio-app')
    const control = appearance.querySelector('[class*="astryx-segmented-control"]')
    if (!control) throw new Error('Astryx segmented control is missing')
    const themeRoot = appearance.closest('[data-astryx-theme]') ?? document.querySelector('[data-astryx-theme]')
    const cards = [...document.querySelectorAll('style')].filter((element) =>
      /@layer\s+astryx-base\s*\{/.test(element.textContent ?? ''),
    )
    return {
      mode: studio?.getAttribute('data-studio-theme-mode'),
      direction: studio?.getAttribute('data-studio-theme-direction'),
      theme: themeRoot?.getAttribute('data-astryx-theme'),
      controls: appearance.querySelectorAll('[role="radiogroup"]').length,
      radios: appearance.querySelectorAll('[role="radio"]').length,
      tokenChoice: Boolean(
        document.querySelector('[data-studio-token="principles.contrast"] [role="radiogroup"]'),
      ),
      classes: [...control.classList].filter((name) => name.startsWith('astryx')),
      fontToken: getComputedStyle(themeRoot ?? appearance).getPropertyValue('--font-family-body').trim(),
      textFont: getComputedStyle(control).fontFamily,
      stylesheets: [...document.styleSheets].map((sheet) => sheet.href ?? '').filter(Boolean),
      runtimeThemeStyle: Boolean(document.querySelector('style[data-astryx-theme]')),
      runtimeStyleXBlocks: cards.length,
      stored: Object.keys(localStorage)
        .filter((key) => key.startsWith('lumen.theme.') && key.endsWith('.v1'))
        .map((key) => {
          try {
            const doc = JSON.parse(localStorage.getItem(key) ?? 'null')
            return { mode: doc?.mode ?? null, direction: doc?.direction ?? null }
          } catch {
            return { mode: null, direction: null }
          }
        }),
    }
  })

  pass(before.theme === 'neutral', `Appearance controls render under the neutral theme: ${before.theme}`)
  pass(before.mode === 'dark' && before.direction === 'ltr', 'Appearance starts on the document mode and direction')
  pass(before.controls === 2 && before.radios === 4, 'two Astryx segmented controls expose four radio choices')
  pass(before.tokenChoice, 'Studio token choices use Astryx segmented controls')
  pass(
    before.fontToken.includes('Figtree Variable') || before.textFont.includes('Figtree Variable'),
    `the theme points at self-hosted Figtree: ${before.fontToken} / ${before.textFont}`,
  )
  pass(before.classes.some((name) => name === 'astryx-segmented-control'), 'the control uses Astryx component classes')
  pass(before.classes.some((name) => stylexCss.includes(`.${name}`)), 'control classes exist in the compiled Astryx stylesheet')
  pass(before.stylesheets.some((href) => href.includes('astryx-stylex-')), 'the page loads a compiled astryx-stylex stylesheet')
  pass(before.runtimeStyleXBlocks === 0, 'no StyleX rules are injected into runtime <style> blocks')
  pass(!before.runtimeThemeStyle, 'the built neutral theme does not inject runtime theme CSS')

  await page.screenshot({ path: join(OUT, 'astryx-appearance-dark.png'), animations: 'disabled' })
  await page.locator('[data-studio-mode-tab="type"]').click()
  await page.waitForTimeout(300)

  const displayTrigger = page.locator('[data-studio-token="type.families.display"] [role="combobox"]')
  const displayLabel = (await displayTrigger.innerText()).trim()
  pass(await displayTrigger.count() === 1, 'the long font face uses an Astryx Selector')
  pass(displayLabel.includes('Bricolage Grotesque'), `the display face shows its full current value: ${displayLabel}`)
  await displayTrigger.focus()
  pass(
    await displayTrigger.evaluate((element) => element === document.activeElement),
    'the display selector takes keyboard focus',
  )
  await page.keyboard.press('ArrowDown')
  const displayList = page.getByRole('listbox', { name: 'Display face' })
  await displayList.waitFor({ state: 'visible', timeout: 3000 })
  pass((await displayList.getByRole('option').count()) >= 5, 'the display selector opens a full option list by keyboard')
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  pass(
    (await displayTrigger.innerText()).includes('IBM Plex Mono'),
    'keyboard selection updates the long display-face label',
  )
  pass(
    (await page.locator('.studio-app').getAttribute('data-studio-display-font')) === 'ibm-plex-mono',
    'the keyboard-selected display face reaches ThemeDoc',
  )

  const monoTrigger = page.locator('[data-studio-token="type.families.mono"] [role="combobox"]')
  const monoLabel = (await monoTrigger.innerText()).trim()
  pass(monoLabel.includes('System mono'), `the mono face shows its full current value: ${monoLabel}`)
  await monoTrigger.focus()
  pass(
    await monoTrigger.evaluate((element) => element === document.activeElement),
    'the mono selector takes keyboard focus',
  )
  await page.keyboard.press('ArrowDown')
  const monoList = page.getByRole('listbox', { name: 'Mono face' })
  await monoList.waitFor({ state: 'visible', timeout: 3000 })
  pass((await monoList.getByRole('option').count()) >= 5, 'the mono selector opens a full option list by keyboard')
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  pass(
    (await page.locator('.studio-app').getAttribute('data-studio-mono-font')) === 'ibm-plex-mono',
    'the keyboard-selected mono face reaches ThemeDoc',
  )

  await page.locator('[data-studio-undo]').click()
  await page.waitForTimeout(300)
  pass(
    (await page.locator('.studio-app').getAttribute('data-studio-mono-font')) === 'mono' &&
      (await page.locator('.studio-app').getAttribute('data-studio-display-font')) === 'ibm-plex-mono',
    'Undo restores the previous mono face without touching the display face',
  )
  await page.locator('[data-studio-undo]').click()
  await page.waitForTimeout(300)
  pass(
    (await page.locator('.studio-app').getAttribute('data-studio-display-font')) === 'display',
    'a second Undo restores the previous display face',
  )

  await page.screenshot({ path: join(OUT, 'astryx-type-controls.png'), animations: 'disabled' })
  await page.locator('[data-studio-mode-tab="compose"]').click()
  await page.waitForTimeout(300)
  const firstLayer = page.locator('[data-scene-layer-select]').first()
  if (await firstLayer.count()) await firstLayer.click()
  await page.waitForTimeout(250)
  await page.screenshot({ path: join(OUT, 'astryx-compose-controls.png'), animations: 'disabled' })
  await page.locator('[data-studio-mode-tab="look"]').click()
  await page.waitForSelector('[data-astryx-appearance]', { timeout: 8000 })
  await page.waitForTimeout(300)
  await page.locator('[data-studio-token="mode"]').getByRole('radio', { name: 'Light' }).click()
  await page.waitForTimeout(300)

  const afterMode = await page.evaluate(() => {
    const studio = document.querySelector('.studio-app')
    return {
      mode: studio?.getAttribute('data-studio-theme-mode'),
      stored: Object.keys(localStorage)
        .filter((key) => key.startsWith('lumen.theme.') && key.endsWith('.v1'))
        .map((key) => {
          try {
            return JSON.parse(localStorage.getItem(key) ?? 'null')?.mode ?? null
          } catch {
            return null
          }
        }),
    }
  })
  pass(afterMode.mode === 'light', 'the Astryx color-mode control writes the light theme to the document')
  pass(afterMode.stored.includes('light'), 'the light color mode is persisted in a ThemeDoc scope')
  await page.screenshot({ path: join(OUT, 'astryx-appearance-light.png'), animations: 'disabled' })

  pass(!(await page.locator('[data-studio-undo]').isDisabled()), 'the appearance edit creates one undo entry')
  await page.locator('[data-studio-undo]').click()
  await page.waitForTimeout(300)
  const undoneMode = await page.evaluate(() => {
    const studio = document.querySelector('.studio-app')
    return {
      mode: studio?.getAttribute('data-studio-theme-mode'),
      stored: Object.keys(localStorage)
        .filter((key) => key.startsWith('lumen.theme.') && key.endsWith('.v1'))
        .map((key) => {
          try {
            return JSON.parse(localStorage.getItem(key) ?? 'null')?.mode ?? null
          } catch {
            return null
          }
        }),
    }
  })
  pass(undoneMode.mode === 'dark', 'Undo restores the dark color mode')
  pass(!undoneMode.stored.includes('light'), 'Undo removes the light mode from the stored document')

  await page.locator('[data-studio-redo]').click()
  await page.waitForTimeout(300)
  const redoneMode = await page.evaluate(() =>
    document.querySelector('.studio-app')?.getAttribute('data-studio-theme-mode'),
  )
  pass(redoneMode === 'light', 'Redo restores the light color mode')

  await page.locator('[data-studio-token="direction"]').getByRole('radio', { name: 'Right to left' }).click()
  await page.waitForTimeout(300)
  const afterDirection = await page.evaluate(() => {
    const studio = document.querySelector('.studio-app')
    return {
      direction: studio?.getAttribute('data-studio-theme-direction'),
      stored: Object.keys(localStorage)
        .filter((key) => key.startsWith('lumen.theme.') && key.endsWith('.v1'))
        .map((key) => {
          try {
            return JSON.parse(localStorage.getItem(key) ?? 'null')?.direction ?? null
          } catch {
            return null
          }
        }),
    }
  })
  pass(afterDirection.direction === 'rtl', 'the Astryx writing-direction control writes RTL to the document')
  pass(afterDirection.stored.includes('rtl'), 'the RTL direction is persisted in a ThemeDoc scope')
  await page.screenshot({ path: join(OUT, 'astryx-appearance-rtl.png'), animations: 'disabled' })

  await page.locator('[data-studio-undo]').click()
  await page.waitForTimeout(300)
  const undoneDirection = await page.evaluate(() =>
    document.querySelector('.studio-app')?.getAttribute('data-studio-theme-direction'),
  )
  pass(undoneDirection === 'ltr', 'Undo restores the LTR writing direction')
  await page.locator('[data-studio-redo]').click()
  await page.waitForTimeout(300)
  const redoneDirection = await page.evaluate(() =>
    document.querySelector('.studio-app')?.getAttribute('data-studio-theme-direction'),
  )
  pass(redoneDirection === 'rtl', 'Redo restores the RTL writing direction')

  await page.goto(`${origin}/?studio=1`, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-astryx-appearance]', { timeout: 8000 })
  await page.waitForTimeout(300)
  const reloaded = await page.evaluate(() => {
    const studio = document.querySelector('.studio-app')
    const appearance = document.querySelector('[data-astryx-appearance]')
    if (!studio || !appearance) throw new Error('Studio Appearance controls are missing after reload')
    return {
      mode: studio.getAttribute('data-studio-theme-mode'),
      direction: studio.getAttribute('data-studio-theme-direction'),
      controls: appearance.querySelectorAll('[role="radiogroup"]').length,
      radios: appearance.querySelectorAll('[role="radio"]').length,
    }
  })
  pass(reloaded.mode === 'light' && reloaded.direction === 'rtl', 'appearance mode and direction survive a reload')
  pass(
    reloaded.controls === 2 && reloaded.radios === 4,
    `the reloaded Appearance controls are still rendered (${reloaded.controls} groups, ${reloaded.radios} radios)`,
  )
  pass(externalRequests.size === 0, `no cross-origin requests${externalRequests.size ? `: ${[...externalRequests].join(' | ')}` : ''}`)
  pass(errors.length === 0, `no browser console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
  console.log(`\nOK: ${checks} Astryx checks passed; screenshots written to ${OUT}`)
} finally {
  await browser?.close().catch(() => {})
  if (server) await new Promise((resolvePromise) => server.close(resolvePromise))
}
