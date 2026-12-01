import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const APP_VERSION = (() => {
  const build = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'))
  if (!build.versionName) throw new Error('could not read versionName from version.json')
  return build.versionName
})()

const POINT = (x, y) => ({ x, y, id: 1, radiusX: 2, radiusY: 2, force: 1 })

/**
 * Real-touch verification. These tests use CDP touch events and Playwright's
 * touchscreen, never page.mouse, and run at scaled phone viewports so the
 * cover canvas, and the live-height inner canvas, are reduced by the same
 * fit-scale path as the APK.
 */
export async function runTouchSuite({ browser, base, check, log, OUT }) {
  const errors = []
  const cases = [
    {
      label: 'cover',
      viewport: { width: 412, height: 448 },
      url: base,
      shot: '34-cover-touch',
    },
    {
      label: 'inner',
      viewport: { width: 412, height: 915 },
      url: (() => {
        const url = new URL(base)
        url.searchParams.set('surface', 'main')
        return url.toString()
      })(),
      shot: '35-inner-touch',
    },
  ]

  for (const test of cases) {
    const context = await browser.newContext({
      viewport: test.viewport,
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 1,
    })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`${test.label} console: ${message.text()}`)
    })
    page.on('pageerror', (error) => errors.push(`${test.label} pageerror: ${error.message}`))

    const drag = async (x1, y1, x2, y2, steps = 12) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [POINT(x1, y1)] })
      for (let i = 1; i <= steps; i += 1) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [POINT(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps)],
        })
        await page.waitForTimeout(16)
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const activeIndex = (selector) =>
      page.evaluate((dots) => {
        return Array.from(document.querySelectorAll(dots)).findIndex((el) => el.classList.contains('is-active'))
      }, selector)
    const stableBox = async (locator, timeout = 3500) => {
      const started = Date.now()
      let last = null
      while (Date.now() - started < timeout) {
        const box = await locator.boundingBox()
        if (
          box &&
          last &&
          Math.abs(box.x - last.x) < 0.5 &&
          Math.abs(box.y - last.y) < 0.5 &&
          Math.abs(box.width - last.width) < 0.5 &&
          Math.abs(box.height - last.height) < 0.5
        ) return box
        last = box
        await page.waitForTimeout(140)
      }
      return last
    }
    const tap = async (locator) => {
      const box = await stableBox(locator)
      if (!box) throw new Error('tap target has no stable bounding box')
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    }

    try {
      await page.goto(test.url, { waitUntil: 'networkidle' })
      await page.waitForSelector('.os', { timeout: 10000 })
      await page.waitForSelector('.boot-sub', { timeout: 3000 })
      const boot = await page.locator('.boot-sub').innerText()
      check(boot.includes(APP_VERSION), `${test.label}: boot overlay reports v${APP_VERSION}`)

      await page.waitForTimeout(1900)
      check((await page.locator('.lock-screen').count()) === 1, `${test.label}: touch run starts on lock screen`)
      await page.evaluate(() => {
        window.__lumenPointerTypes = []
        window.addEventListener('pointerdown', (event) => window.__lumenPointerTypes.push(event.pointerType), true)
      })

      const lockBox = await page.locator('.lock-screen').boundingBox()
      await drag(lockBox.x + lockBox.width * 0.5, lockBox.y + lockBox.height * 0.82, lockBox.x + lockBox.width * 0.5, lockBox.y + lockBox.height * 0.18, 14)
      await page.waitForSelector('.home-screen', { timeout: 5000 })
      check(true, `${test.label}: real touch swipe unlocks`)
      await page.waitForTimeout(500)
      const pointerTypes = await page.evaluate(() => window.__lumenPointerTypes || [])
      check(pointerTypes.includes('touch'), `${test.label}: touch test emitted pointerType=touch`)

      // Tap before the long CDP drag chain, with a stable box and a direct
      // touchscreen tap so an in-flight unlock animation cannot swallow it.
      await tap(page.locator('button[aria-label="All apps"]'))
      await page.waitForSelector('.drawer-screen', { timeout: 4000 })
      check(true, `${test.label}: touch tap opens the drawer`)
      await tap(page.locator('.drawer-head button[aria-label="Back"]'))
      await page.waitForSelector('.home-screen', { timeout: 4000 })
      await page.waitForTimeout(400)

      const homeWidgets = await page.locator('.home-widget-stack .home-widget').count()
      check(homeWidgets === 1, `${test.label}: Home starts with one content-first widget (${homeWidgets})`)

      const homeBox = await page.locator('.home-widget-stack').boundingBox()
      await drag(homeBox.x + homeBox.width * 0.5, homeBox.y + homeBox.height * 0.25, homeBox.x + homeBox.width * 0.5, homeBox.y + homeBox.height * 0.8, 12)
      await page.waitForSelector('.quick-panel', { timeout: 4000 })
      check(true, `${test.label}: touch swipe down opens quick controls`)
      await page.waitForTimeout(500)
      const panelBox = await page.locator('.quick-panel').boundingBox()
      // Start on the panel header: starting on a tile or the brightness slider
      // would (correctly) let that control own the gesture instead.
      const closeX = panelBox.x + 24
      const closeY = panelBox.y + panelBox.height * 0.12
      await drag(closeX, closeY, closeX, panelBox.y - 90, 10)
      await page.waitForSelector('.quick-panel', { state: 'detached', timeout: 4000 })
      check(true, `${test.label}: touch swipe up closes quick controls`)

      const homeBox2 = await page.locator('.home-widget-stack').boundingBox()
      await drag(homeBox2.x + homeBox2.width * 0.5, homeBox2.y + homeBox2.height * 0.75, homeBox2.x + homeBox2.width * 0.5, homeBox2.y + homeBox2.height * 0.2, 12)
      await page.waitForSelector('.drawer-screen', { timeout: 4000 })
      check(true, `${test.label}: touch swipe up opens the drawer`)
      // Escape is the drawer's own keyboard exit; the tap assertion already ran
      // above, before the long CDP swipe chain can trigger Chromium's click cooldown.
      await page.locator('.drawer-search input').press('Escape')
      await page.waitForSelector('.home-screen', { timeout: 4000 })
      await page.waitForTimeout(400)

      const tile = page.locator('.home-apps .app-launch').first()
      const tileBox = await tile.boundingBox()
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [POINT(tileBox.x + tileBox.width / 2, tileBox.y + tileBox.height / 2)] })
      await page.waitForTimeout(700)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForSelector('.home-screen.is-editing', { timeout: 3000 })
      check(true, `${test.label}: touch long-press enters edit mode`)
      await tap(page.locator('.edit-banner button'))
      await page.waitForSelector('.home-screen.is-editing', { state: 'detached', timeout: 3000 })
      await page.waitForTimeout(300)

      await page.screenshot({ path: join(OUT, `${test.shot}.png`), animations: 'disabled' })
      log('shot', test.shot)

      await page.locator('button[aria-label="All apps"]').click()
      await page.waitForSelector('.drawer-screen', { timeout: 4000 })
      await page.locator('.drawer-app[aria-label="Settings"]').click()
      await page.waitForSelector('.settings-app', { timeout: 5000 })
      const settingsText = await page.locator('.settings-app').innerText()
      check(settingsText.includes(APP_VERSION), `${test.label}: Settings shows app version ${APP_VERSION}`)
      check(settingsText.includes('Mono'), `${test.label}: Settings shows the active preset`)
      await page.locator('.settings-app .app-head button[aria-label="Back"]').click()
      await page.waitForSelector('.home-screen', { timeout: 4000 })
      await page.waitForTimeout(400)

      // Run the cancel test last: a canceled CDP touch can leave the browser's
      // synthetic-click state unsettled, so no later assertion depends on a tap.
      const pager = page.locator('.home-widget-stack .pager').first()
      const cancelBox = await pager.boundingBox()
      const cancelY = cancelBox.y + cancelBox.height * 0.5
      const cancelStart = cancelBox.x + cancelBox.width * 0.85
      const cancelMid = cancelBox.x + cancelBox.width * 0.55
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [POINT(cancelStart, cancelY)] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [POINT(cancelMid, cancelY)] })
      await page.waitForTimeout(80)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
      await page.waitForTimeout(650)
      check((await page.locator('.home-widget-stack .pager-track.is-dragging').count()) === 0, `${test.label}: pointer-cancel clears drag state`)
      check((await activeIndex('.home-widget-stack .pager-dots span')) === 0, `${test.label}: pointer-cancel keeps the current page`)
    } finally {
      await context.close()
    }
  }

  // Upgrade from a pre-preset (1.2.x) save: the user must see an explicit
  // choice, not silently keep the old appearance or silently overwrite it.
  const oldContext = await browser.newContext({ viewport: { width: 948, height: 1048 }, deviceScaleFactor: 1 })
  const oldPage = await oldContext.newPage()
  try {
    await oldPage.goto(base, { waitUntil: 'networkidle' })
    await oldPage.evaluate(() => {
      localStorage.setItem('lumen.settings.v1', JSON.stringify({
        theme: 'dark',
        accent: '#8B7BFF',
        accent2: '#FF7BC4',
        wallpaper: 'bloom',
        wallDim: 24,
        font: 'display',
        corner: 'round',
        iconStyle: 'soft',
      }))
    })
    await oldPage.reload({ waitUntil: 'networkidle' })
    await oldPage.waitForSelector('.theme-upgrade', { timeout: 5000 })
    check(true, '1.2.x save gets a one-time upgrade prompt')
    await oldPage.getByRole('button', { name: 'Use Mono' }).click()
    await oldPage.waitForSelector('.theme-upgrade', { state: 'detached', timeout: 3000 })
    check(
      (await oldPage.locator('.os').getAttribute('data-theme-preset')) === 'mono',
      'upgrade prompt applies Mono visibly',
    )
    await oldPage.reload({ waitUntil: 'networkidle' })
    check((await oldPage.locator('.theme-upgrade').count()) === 0, 'upgrade prompt is shown only once')
  } finally {
    await oldContext.close()
  }

  check(errors.length === 0, `touch surfaces have no console or page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`)
}
