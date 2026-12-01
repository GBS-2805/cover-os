// Camera regression check: the preview must attach the stream to a <video>
// that is already in the DOM. A fake canvas stream stands in for the camera,
// so this runs on a machine with no camera hardware.
//
//   node scripts/verify-camera-live.mjs http://127.0.0.1:4173
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const base = process.argv[2] || 'http://127.0.0.1:4173'
mkdirSync('artifacts/evidence', { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage({ viewport: { width: 948, height: 1048 } })
const errors = []
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

await page.addInitScript(() => {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 480
  const ctx = canvas.getContext('2d')
  const draw = () => {
    ctx.fillStyle = `hsl(${(Date.now() / 25) % 360} 65% 42%)`
    ctx.fillRect(0, 0, 480, 480)
    ctx.fillStyle = '#fff'
    ctx.font = '28px sans-serif'
    ctx.fillText('LUMEN CAMERA', 90, 250)
    requestAnimationFrame(draw)
  }
  draw()
  const stream = canvas.captureStream(30)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: async () => stream,
      enumerateDevices: async () => [],
    },
  })
})

await page.goto(`${base}/index.html?app=1`, { waitUntil: 'networkidle' })
await page.waitForSelector('.lock-screen', { timeout: 15000 })
await page.waitForTimeout(1800)
await page.locator('.unlock-pill').click()
await page.waitForSelector('.home-screen')
await page.locator('button[aria-label="All apps"]').click()
await page.waitForSelector('.drawer-screen')
await page.locator('.drawer-app').filter({ hasText: 'Camera' }).click()
await page.waitForSelector('.camera-app', { timeout: 8000 })
await page.waitForSelector('.camera-video.is-live', { timeout: 8000 })
await page.waitForFunction(() => {
  const video = document.querySelector('.camera-video')
  return Boolean(video && video.videoWidth > 0 && video.readyState >= 2)
}, null, { timeout: 8000 })
await page.waitForTimeout(700)

const before = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.photos.v1') || '[]').length)
const live = await page.evaluate(() => {
  const video = document.querySelector('.camera-video')
  const style = getComputedStyle(video)
  return {
    hasStream: Boolean(video.srcObject),
    videoWidth: video.videoWidth,
    videoHeight: video.videoHeight,
    paused: video.paused,
    readyState: video.readyState,
    opacity: style.opacity,
    mode: document.querySelector('.camera-mode')?.textContent,
    waitOverlay: Boolean(document.querySelector('.camera-wait')),
  }
})
await page.screenshot({ path: 'artifacts/evidence/21-camera-live.png' })

await page.locator('button[aria-label="Take photo"]').click()
await page.waitForTimeout(600)
const after = await page.evaluate(() => JSON.parse(localStorage.getItem('lumen.photos.v1') || '[]').length)
const saved = await page.evaluate(() => {
  const photos = JSON.parse(localStorage.getItem('lumen.photos.v1') || '[]')
  return photos[0]?.src?.slice(0, 30) || ''
})

const checks = [
  [live.hasStream, 'video has a MediaStream'],
  [live.videoWidth > 0, `videoWidth ${live.videoWidth}`],
  [!live.paused, 'video is playing'],
  [live.opacity === '1', `video opacity ${live.opacity}`],
  [!live.waitOverlay, 'blocked overlay is gone in live state'],
  [after === before + 1, `shutter saved a frame (${before} -> ${after})`],
  [saved.startsWith('data:image/jpeg'), 'saved frame is a JPEG'],
  [errors.length === 0, `console errors: ${JSON.stringify(errors)}`],
]

let failed = 0
for (const [ok, label] of checks) {
  console.log(`${ok ? '✓' : '✗'} ${label}`)
  if (!ok) failed += 1
}
console.log(JSON.stringify({ live, photos: after, savedPrefix: saved }))
await browser.close()
process.exit(failed === 0 ? 0 : 1)
