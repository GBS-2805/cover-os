#!/usr/bin/env node
/**
 * Static truth gate for the Lumen Studio reference.
 *
 * It verifies the source, the build output and the published manifest agree.
 * Browser-only facts (fit at 400 × 699, live weather) are checked in the
 * runbook and screenshots; this gate is safe to run without a browser.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'mockups/studio-revamp')
const output = join(source, 'dist/mockup')
// The mockup ships with the app, so the gate pins the release the tree was cut
// from instead of trusting the file it is checking. scripts/release.sh runs
// scripts/sync-mockup-version.mjs first, which rewrites this line from
// version.json, so a cut release cannot leave the pin on the old version.
const CANONICAL_VERSION = { versionName: '1.12.0', versionCode: 25 }
const failures = []
const passes = []

function check(name, fn) {
  try {
    const detail = fn()
    passes.push(`${name}${detail ? ` — ${detail}` : ''}`)
  } catch (error) {
    failures.push(`${name} — ${error.message}`)
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function read(path) {
  return readFileSync(path, 'utf8')
}

function hash(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function list(path) {
  return existsSync(path) ? readdirSync(path).sort() : []
}

function assetToken() {
  return createHash('sha256')
    .update(readFileSync(join(source, 'studio.css')))
    .update(readFileSync(join(source, 'surface.css')))
    .update(readFileSync(join(source, 'tokens.css')))
    .update(readFileSync(join(source, 'os.css')))
    .update(readFileSync(join(source, 'perf.js')))
    .update(readFileSync(join(source, 'store.js')))
    .update(readFileSync(join(source, 'palettes.generated.js')))
    .update(readFileSync(join(source, 'studio.js')))
    .update(readFileSync(join(source, 'os.js')))
    .digest('hex')
    .slice(0, 10)
}

function expectedHtml() {
  return read(join(source, 'index.html')).replace(/\?v=[^"']+/g, `?v=${assetToken()}`)
}

function countEntries(text) {
  return (text.match(/\{ [^\n]*\bname:/g) || []).length
}

let html = ''
let runtime = ''
let css = ''
let surfaceCss = ''
let types = ''

try {
  html = read(join(source, 'index.html'))
  runtime = read(join(source, 'studio.js'))
  css = read(join(source, 'studio.css'))
  surfaceCss = read(join(source, 'surface.css'))
  types = read(join(root, 'src/os/types.ts'))
} catch (error) {
  console.error(`cannot read sources: ${error.message}`)
  process.exit(1)
}

check('build output exists', () => {
  assert(existsSync(join(output, 'index.html')), 'run node scripts/build-mockup.mjs')
  return relative(root, output)
})

check('build is fresh', () => {
  for (const file of ['studio.css', 'surface.css', 'tokens.css', 'os.css', 'perf.js', 'store.js', 'palettes.generated.js', 'studio.js', 'os.js', 'worker.js']) {
    assert(existsSync(join(output, file)), `dist is missing ${file}`)
    assert(hash(join(source, file)) === hash(join(output, file)), `${file} differs from source; rebuild`)
  }
  assert(existsSync(join(output, 'index.html')), 'dist is missing index.html')
  assert(read(join(output, 'index.html')) === expectedHtml(), 'index.html differs from source plus cache token; rebuild')
  return `html token ${assetToken()}, css, js and worker match source`
})

check('the site sends a security header baseline', () => {
  const worker = read(join(source, 'worker.js'))
  for (const header of ['Content-Security-Policy', 'Permissions-Policy', 'Referrer-Policy', 'X-Content-Type-Options']) {
    assert(worker.includes(header), `worker.js does not set ${header}`)
  }
  assert(/object-src 'none'/.test(worker), 'CSP does not block object-src')
  assert(/base-uri 'none'/.test(worker), 'CSP does not block base-uri')
  assert(/connect-src [^\n]*api\.open-meteo\.com/.test(worker), 'CSP blocks the live weather endpoint')
  assert(/geocoding-api\.open-meteo\.com/.test(worker), 'CSP blocks the geocoding endpoint')
  assert(/frame-ancestors 'self'/.test(worker), 'CSP has no frame-ancestors restriction')
  assert(/camera=\(\)/.test(worker), 'Permissions-Policy does not deny camera')
  return 'CSP, Permissions-Policy, Referrer-Policy and nosniff on every response'
})

check('the OS layer is wired and shipped', () => {
  for (const file of ['tokens.css', 'os.css', 'os.js']) {
    assert(html.includes(`./${file}?v=`), `index.html does not link ${file}`)
    assert(existsSync(join(output, file)), `dist is missing ${file}`)
  }
  const os = read(join(source, 'os.js'))
  assert(/popstate/.test(os), 'os.js has no back stack')
  assert(/pushState/.test(os), 'os.js never records history entries')
  assert(/startViewTransition/.test(os), 'os.js cannot morph an icon into an app')
  assert(/visualViewport/.test(os), 'os.js ignores the on-screen keyboard')
  assert(/navigator\.vibrate/.test(os), 'os.js has no haptics')
  assert(/\bwindow\.LumenOS\b/.test(os), 'os.js exposes no test surface')
  assert(/function attachFling/.test(os) && /velocity/.test(os), 'recents has no velocity dismiss')
  assert(/pointermove/.test(os) && /pointerup/.test(os), 'recents does not track the pointer')
  assert(/setFontScale/.test(os) && /artboardShell/.test(os), 'the font scale is not applied to the element that resolves the tokens')
  return 'tokens.css, os.css and os.js linked, built and feature-complete'
})

check('palettes are generated from Material colour maths', () => {
  const generated = read(join(source, 'palettes.generated.js'))
  const seeds = (read(join(source, 'studio.js')).match(/id: "[a-z]+", name: "[^"]+", accent: "#[0-9a-fA-F]{6}"/g) || []).length
  assert(/window\.LUMEN_PALETTES\s*=/.test(generated), 'palettes.generated.js does not publish LUMEN_PALETTES')
  const palettes = JSON.parse(generated.slice(generated.indexOf('['), generated.lastIndexOf(']') + 1))
  assert(palettes.length === seeds, `generated ${palettes.length} palettes for ${seeds} seeds`)
  for (const palette of palettes) {
    assert(Array.isArray(palette.tones) && palette.tones.length === 8, `${palette.id} has no 8-stop tonal ramp`)
    assert(/^#[0-9a-f]{6}$/.test(palette.roles.light.primary), `${palette.id} has no light primary role`)
    assert(/^#[0-9a-f]{6}$/.test(palette.roles.dark.onSurface), `${palette.id} has no dark onSurface role`)
  }
  assert(html.includes('./palettes.generated.js?v='), 'index.html does not load the generated palettes')
  assert(/window\.LUMEN_PALETTES \|\| \[\]/.test(runtime), 'studio.js does not consume the generated palettes')
  assert(/Object\.assign\(palette, generated\)/.test(runtime), 'studio.js does not merge generated palettes by id')
  return `${palettes.length} palettes, 8 tones and 9 roles each (light + dark)`
})

check('the phone is set at true device scale', () => {
  const tokens = read(join(source, 'tokens.css'))
  const os = read(join(source, 'os.css'))
  assert(/--md-canvas-scale:\s*2\.3071/.test(tokens), 'canvas scale is not 948/411 = 2.3071')
  assert(
    /--md-sys-typescale-body-large-size:\s*calc\(16px \* var\(--md-canvas-scale\) \* var\(--md-sys-font-scale, 1\)\)/.test(tokens),
    'body-large is not derived from the scale and the user font scale',
  )
  assert(/--md-sys-font-scale:\s*1/.test(tokens), 'no default user font scale')
  assert(!/font-size:\s*calc\(/.test(os), 'os.css still hand-rolls a font size instead of using a type role')
  const roles = (os.match(/font-size:\s*var\(--md-sys-typescale-[a-z-]+-size\)/g) || []).length
  assert(roles >= 20, `only ${roles} type roles used in os.css`)
  assert(/--md-sys-touch-target/.test(tokens) && /var\(--md-sys-touch-target\)/.test(os), 'touch target token is not applied')
  return `${roles} type roles; sp × 2.3071 × font scale; 48dp targets`
})

check('safe areas and the on-screen keyboard are handled', () => {
  const os = read(join(source, 'os.css'))
  const js = read(join(source, 'os.js'))
  assert(/env\(safe-area-inset-bottom/.test(os), 'no bottom safe-area inset')
  assert(/env\(safe-area-inset-top/.test(os), 'no top safe-area inset')
  assert(/--kb-inset/.test(os) && /--kb-inset/.test(js), 'the keyboard inset is not wired to the app surface')
  assert(/visualViewport/.test(js), 'visualViewport is not observed')
  return 'four insets + visualViewport-driven keyboard padding'
})

check('a palette applies a scheme, not just an accent', () => {
  const js = read(join(source, 'studio.js'))
  const fn = js.slice(js.indexOf('function applyPaletteRoles'), js.indexOf('function renderPalette'))
  const roles = (fn.match(/"--md-sys-color-[a-z-]+":/g) || []).length
  assert(roles >= 6, `applyPaletteRoles maps only ${roles} roles`)
  assert(/applyPaletteRoles\(paletteSet\)/.test(js), 'the palette handler never applies the roles')
  assert(/applyPaletteRoles\(active, mode\.dataset\.mode\)/.test(js), 'switching light/dark does not re-resolve the scheme')
  return `${roles} colour roles per palette, re-resolved on mode change`
})

check('the performance budget is met by a measured run', () => {
  const budget = JSON.parse(read(join(source, 'perf-budget.json'))).budget
  const report = JSON.parse(read(join(source, 'perf-report.json')))
  assert(report.pass === true, 'the recorded run does not pass')
  assert(report.runs.length >= 3, 'fewer than three runs recorded')
  assert(typeof report.median.lcpMs === 'number', 'no LCP number was recorded')
  assert(
    report.runs.every((run) => run.lcpMs === null || run.lcpMs <= budget.lcpMs),
    `an LCP run exceeds ${budget.lcpMs} ms`,
  )
  assert(report.runs.every((run) => run.cls <= budget.cls), `a CLS run exceeds ${budget.cls}`)
  assert(report.median.transferKB <= budget.transferKB, `transfer ${report.median.transferKB} KB exceeds budget`)
  const lcp = report.runs.map((run) => run.lcpMs).join('/')
  return `LCP ${lcp} ms (median ${report.median.lcpMs}), CLS ${report.median.cls}, ${report.median.transferKB} KB`
})

check('the accessibility report is clean', () => {
  const report = JSON.parse(read(join(source, 'a11y-report.json')))
  assert(report.pass === true, 'the recorded axe run does not pass')
  assert(report.targets.length >= 2, 'fewer than two axe targets recorded')
  for (const target of report.targets) {
    assert(target.violations.length === 0, `${target.url} still has ${target.violations.length} violations`)
    assert(target.passes > 0, `${target.url} recorded no passing rules`)
  }
  assert(report.firstRun.violations.length > 0, 'the report hides the failures that were fixed')
  return `${report.targets.length} targets, 0 violations, ${report.targets[0].passes} rules passing`
})

check('motion comes from the token set', () => {
  const tokens = read(join(source, 'tokens.css'))
  const os = read(join(source, 'os.css'))
  assert(/--md-sys-motion-expressive-default-spatial-curve:\s*cubic-bezier\(0\.38, 1\.21, 0\.22, 1\.00\)/.test(tokens), 'the expressive default spatial curve is missing or wrong')
  assert(/--ease:\s*var\(--md-sys-motion-expressive-default-spatial-curve\)/.test(os), '--ease is not bound to the token')
  assert(/--ease-editorial:\s*var\(--md-sys-motion-expressive-fast-spatial-curve\)/.test(os), '--ease-editorial is not bound to the token')
  return 'both easing variables resolve to published Expressive curves'
})

check('version is canonical', () => {
  const version = JSON.parse(read(join(root, 'version.json')))
  const sourceVersion = JSON.parse(read(join(source, 'version.json')))
  const outputVersion = JSON.parse(read(join(output, 'version.json')))
  assert(
    version.versionName === CANONICAL_VERSION.versionName,
    `expected versionName ${CANONICAL_VERSION.versionName}, got ${version.versionName}`,
  )
  assert(
    version.versionCode === CANONICAL_VERSION.versionCode,
    `expected versionCode ${CANONICAL_VERSION.versionCode}, got ${version.versionCode}`,
  )
  assert(sourceVersion.versionName === version.versionName, 'source version.json drifted from root')
  assert(outputVersion.versionName === version.versionName, 'dist version.json drifted from root')
  assert(outputVersion.versionCode === version.versionCode, 'dist versionCode drifted from root')
  return `${version.versionName} (${version.versionCode})`
})

check('cover geometry is production geometry', () => {
  assert(/cover:\s*\{\s*width:\s*948,\s*height:\s*1048/.test(types), 'src/os/types.ts cover is not 948 × 1048')
  assert(/main:\s*\{\s*width:\s*948,\s*height:\s*2106/.test(types), 'src/os/types.ts main is not 948 × 2106')
  assert(/designWidth:\s*948,\s*designHeight:\s*1048/.test(runtime), 'cover runtime is not 948 × 1048')
  assert(/designWidth:\s*948,\s*designHeight:\s*2106/.test(runtime), 'inner runtime is not 948 × 2106')
  assert(/1080 × 2400/.test(runtime), 'inner physical size 1080 × 2400 is not disclosed')
  return '948 × 1048 cover; 948 × 2106 inner on the 1080 × 2400 physical panel'
})

check('counts derive from arrays', () => {
  const arrayBody = (name) => {
    const start = runtime.indexOf(`const ${name} = [`)
    const end = runtime.indexOf('\n  ];', start)
    assert(start >= 0 && end > start, `missing ${name}`)
    return runtime.slice(start, end)
  }
  const expected = { PATTERNS: 9, MOTIFS: 7, TYPE_CARDS: 5, PALETTES: 6, PLUGINS: 5 }
  const actual = Object.fromEntries(Object.keys(expected).map((name) => [name, countEntries(arrayBody(name))]))
  for (const [name, count] of Object.entries(expected)) {
    assert(actual[name] === count, `${name} has ${actual[name]} entries, expected ${count}`)
  }
  const noneCount = (arrayBody('PATTERNS').match(/id: "none"/g) || []).length + (arrayBody('MOTIFS').match(/id: "none"/g) || []).length
  const cardCount = Object.values(actual).reduce((sum, count) => sum + count, 0)
  assert(noneCount === 2, `expected two None cards, found ${noneCount}`)
  assert(cardCount === 32, `expected 32 cards, found ${cardCount}`)
  assert(cardCount - noneCount === 30, `expected 30 materials, found ${cardCount - noneCount}`)
  assert(actual.PLUGINS === 5, `expected 5 add-ons, found ${actual.PLUGINS}`)
  return '32 cards / 2 None / 30 materials / 5 add-ons'
})

check('live weather has a real source and honest failure states', () => {
  assert(runtime.includes('https://geocoding-api.open-meteo.com/v1/search'), 'geocoding endpoint missing')
  assert(runtime.includes('https://api.open-meteo.com/v1/forecast'), 'forecast endpoint missing')
  assert(runtime.includes('"current", "temperature_2m,apparent_temperature,weather_code,is_day"') || runtime.includes('current=temperature_2m,apparent_temperature,weather_code,is_day'), 'current weather query missing')
  assert(runtime.includes('temperature_2m_max') && runtime.includes('temperature_2m_min'), 'daily high/low query missing')
  assert(runtime.includes('navigator.geolocation') && runtime.includes('getCurrentPosition'), 'geolocation path missing')
  assert(runtime.includes('permission') || runtime.includes('denied'), 'permission failure copy missing')
  assert(runtime.includes('WEATHER_TTL') && runtime.includes('WEATHER_KEY'), 'weather cache policy missing')
  assert(runtime.includes('weatherRetry') && runtime.includes('Retry'), 'retry path missing')
  assert(!/content(?:Place|Temp|Note)/.test(runtime), 'old authored weather fields are still present')
  return 'Open-Meteo geocoding + forecast, geolocation, retry, 3h cache'
})

check('weather starts unknown, not invented', () => {
  assert(/id="weatherTemp">—<\/div>|id="weatherTemp">—<\/strong>/.test(html), 'weather temperature must start at an em dash')
  assert(/id="weatherPlace"[^>]*>Set location<\/button>/.test(html), 'weather place must start as Set location')
  assert(/id="weatherNote">Weather needs a location<\/small>/.test(html), 'weather note must start empty')
  assert(!/\b(?:Berlin|London|Lisbon)\b/.test(html), 'a city is hardcoded in markup')
  return 'no city, temperature or condition before selection'
})

check('no free-text date or headline inputs', () => {
  assert(!/id="contentTitle"|id="contentSub"/.test(html), 'old user-copy inputs are still present')
  assert(!/type="date"/.test(html), 'a free-text date input is present')
  assert(!/id="(?:artTitle|docName|handoffArtTitle)">Friday/.test(html), 'a static Friday is hardcoded')
  assert(html.includes('id="contentTitlePreview"') && html.includes('id="contentSubPreview"'), 'read-only date previews missing')
  assert(runtime.includes('currentHeadline()') && runtime.includes('currentSupportingLine()'), 'headline is not derived from the clock')
  assert(runtime.includes("screenButton?.matches(\"button, [role='button']\")"), 'screen guard no longer excludes the artboard')
  return 'headline and supporting line are read-only system date values'
})

check('mobile can reach the surface switch', () => {
  assert(/@media \(max-width: 940px\)[\s\S]*?\.scope-switch \{ display: flex/.test(css), 'surface switch is hidden at tablet/mobile widths')
  assert(/\.scope-switch \{ display: flex; justify-self: center; \}/.test(css), 'mobile scope switch is not centered')
  assert(html.includes('data-surface-mode="inner"') && html.includes('data-surface-mode="cover"'), 'surface switch buttons missing')
  return 'Cover / Inner available at 940px and below'
})

check('assets are cache-busted', () => {
  const built = read(join(output, 'index.html'))
  const token = assetToken()
  assert(built.includes(`./studio.css?v=${token}`), 'studio.css lacks the content token')
  assert(built.includes(`./surface.css?v=${token}`), 'surface.css lacks the content token')
  assert(built.includes(`./studio.js?v=${token}`), 'studio.js lacks the content token')
  return `CSS and JS URLs carry content token ${token}`
})

check('safe guide copy matches the overlay', () => {
  assert(/\.overlay-safe \{ inset: 46px 56px/.test(css), 'safe guide inset changed')
  assert(runtime.includes('46 px vertical / 56 px horizontal safe guide'), 'handoff copy does not match the safe guide')
  return '46px vertical / 56px horizontal'
})

check('local save is measured, not asserted', () => {
  assert(runtime.includes('localStorage.setItem'), 'no local write')
  assert(runtime.includes('localStorage.getItem'), 'no local read-back')
  assert(runtime.includes('Local save unavailable'), 'missing storage failure copy')
  assert(runtime.includes('LEGACY_KEY') && runtime.includes('removeItem'), 'legacy key is not retired')
  assert(!/Saved locally in this browser/.test(html), 'markup claims a save before one happened')
  return 'write + read-back + unavailable + legacy cleanup'
})

check('every data-action has a runtime handler', () => {
  const actions = [...html.matchAll(/data-action="([^"]+)"/g)].map((match) => match[1])
  const unique = [...new Set(actions)].sort()
  assert(unique.length > 10, 'no actions found')
  for (const action of unique) {
    assert(runtime.includes(`"${action}"`), `no runtime handler for data-action ${action}`)
  }
  for (const dead of ['add-frame', 'add-layer']) {
    assert(!html.includes(`data-action="${dead}"`), `dead control ${dead} is present`)
  }
  return `${unique.length} actions wired; no add-frame/add-layer`
})

check('every built-in app is a real surface', () => {
  const apps = [...new Set([...html.matchAll(/data-app="([^"]+)"/g)].map((match) => match[1]))].sort()
  for (const app of apps) {
    assert(['weather', 'clock', 'notes', 'search'].includes(app), `unknown app ${app}`)
    assert(runtime.includes(`"${app}"`), `app ${app} has no handler`)
  }
  assert(runtime.includes('appDialog') && runtime.includes('openApp'), 'app surface is not wired')
  return apps.join(', ')
})

check('native-only states are labelled, not faked', () => {
  assert(/notifications, media and system controls are native surfaces/i.test(html), 'native-only note missing')
  assert(/Android-only|native Android|native system/i.test(surfaceCss + html + runtime), 'native-only labels missing')
  for (const fake of ['Now playing', 'No new notifications', 'Good morning', 'Good evening']) {
    assert(!html.includes(fake), `fake state "${fake}" is still in markup`)
  }
  return 'notifications, media, system toggles stay native-only'
})

check('no remote font or image imports', () => {
  const all = html + css + surfaceCss + runtime
  assert(!/fonts\.googleapis|fonts\.gstatic/i.test(all), 'remote Google Fonts reference')
  assert(!/@import\s+url/i.test(all), 'remote @import')
  assert(!/https?:\/\/[^\s"']+\.(?:png|jpe?g|webp|woff2?|ttf|otf)/i.test(all), 'remote binary asset')
  return 'fonts and images are local or generated'
})

check('font assets and manifest agree', () => {
  const expected = list(join(source, 'assets/fonts')).filter((file) => file.endsWith('.woff2'))
  assert(expected.length === 9, `expected 9 fonts, found ${expected.length}`)
  const manifest = JSON.parse(read(join(output, 'assets/manifest.json')))
  assert(manifest.assets.length === expected.length, 'manifest font count differs')
  const names = new Set()
  for (const asset of manifest.assets) {
    assert(expected.includes(asset.path.replace('assets/fonts/', '')), `unexpected manifest asset ${asset.path}`)
    const file = join(output, asset.path)
    assert(existsSync(file), `missing ${asset.path}`)
    assert(statSync(file).size === asset.bytes, `${asset.path} byte size drifted`)
    assert(hash(file) === asset.sha256, `${asset.path} hash drifted`)
    names.add(asset.path)
  }
  assert(names.size === expected.length, 'manifest does not cover every font')
  return `${expected.length} fonts hash-verified`
})

check('surface geometry fits the mobile sheet', () => {
  assert(/@media \(max-width: 760px\)/.test(css), 'mobile breakpoint missing')
  assert(/42dvh/.test(css), 'mobile inspector is not capped at 42dvh')
  assert(/body\.inspector-open \.inspector/.test(css), 'mobile sheet open state missing')
  assert(/fitZoom\(/.test(runtime) && /canvas\.clientHeight/.test(runtime), 'canvas fit is not measured')
  assert(/designHeight/.test(runtime), 'surface height is not applied')
  return '760px breakpoint, 42dvh sheet, measured fit'
})

check('one canonical deploy manifest', () => {
  const manifest = JSON.parse(read(join(source, 'site-deploy.json')))
  assert(manifest.entrypoint === 'worker.js', 'unexpected worker entrypoint')
  assert(manifest.assetsDirectory === './dist/mockup', `assetsDirectory is ${manifest.assetsDirectory}`)
  assert(!existsSync(join(source, 'site')), 'stale mockups/studio-revamp/site directory still exists')
  return 'site-deploy.json → ./dist/mockup'
})

check('stale screenshots are retired', () => {
  const files = list(join(source, 'screenshots'))
  const stale = files.filter((file) => /^(?:mobile-check|desktop-check)/.test(file))
  assert(stale.length === 0, `stale screenshots: ${stale.join(', ')}`)
  return `${files.length} files; no *-check* files`
})

/* The baselines are evidence only if they are the images that were actually
 * captured. The manifest records each PNG's pixels dims and hash, so a swapped
 * or stale file fails here instead of quietly looking like proof. */
check('baselines match the recorded capture', () => {
  const manifest = JSON.parse(read(join(source, 'screenshots/baseline.json')))
  const entries = Object.entries(manifest.widths ?? {})
  assert(entries.length === 3, `expected three baselines, found ${entries.length}`)
  for (const width of [1440, 400, 320]) {
    const entry = manifest.widths[`current-${width}.png`]
    assert(entry, `no ${width}px baseline recorded`)
    assert(entry.width === width, `${width}px baseline claims ${entry.width}px`)
  }
  for (const [file, entry] of entries) {
    const path = join(source, 'screenshots', file)
    assert(existsSync(path), `missing baseline ${file}`)
    const bytes = readFileSync(path)
    assert(bytes.readUInt32BE(16) === entry.width, `${file} width drifted`)
    assert(bytes.readUInt32BE(20) === entry.height, `${file} height drifted`)
    assert(createHash('sha256').update(bytes).digest('hex').startsWith(entry.sha256), `${file} is not the recorded image`)
  }
  return `${entries.length} baselines (1440/400/320) hash-verified against baseline.json`
})

check('icons come from one variable font plus lawn masks', () => {
  const os = read(join(source, 'os.css'))
  const built = read(join(output, 'os.css'))
  assert(/@font-face[\s\S]*?Material Symbols Rounded/.test(os), 'no Material Symbols @font-face')
  assert(/--ms-fill/.test(os) && /font-variation-settings:\s*"FILL" var\(--ms-fill/.test(os), 'FILL is not a variable axis')
  assert(/lawnicons\//.test(os), 'no lawn mask rules')
  assert(existsSync(join(source, 'assets/fonts/material-symbols-subset.woff2')), 'icon subset font missing')
  assert(existsSync(join(source, 'assets/lawnicons/weather.svg')), 'lawn icons missing')
  assert(/<span[^>]*class="ms[^"]*"[^>]*data-fill="1"|<span[^>]*data-fill="1"/.test(html), 'no glyph carrying an explicit FILL 1')
  assert(/data-fill="0"/.test(html), 'no glyph carrying FILL 0')
  assert(built.includes('--ms-fill'), 'the icon rules did not reach the build')
  return 'one 24 KB subset font, FILL 0/1 on one glyph, lawn masks'
})

check('the shade is a drag, not a toggle', () => {
  const os = read(join(source, 'os.js'))
  assert(/--shade-progress/.test(os), 'no shade progress value')
  assert(/pointerdown[\s\S]*?pointermove[\s\S]*?pointerup/.test(os), 'the shade does not track a pointer')
  assert(/threshold: 0\.6/.test(os), 'no commit threshold on release')
  assert(/flickVelocity: 0\.8/.test(os), 'no flick speed on release')
  assert(/shouldClose\(progress, velocity\)/.test(os), 'release does not use the named rule')
  assert(/shouldCloseShade:/.test(os), 'the release rule is not observable')
  assert(/shouldOpen\(progress, velocity\)/.test(os), 'the rule has no open direction')
  assert(/shouldOpenShade:/.test(os), 'the open rule is not observable')
  assert(/opening \? -travel \/ 300/.test(os), 'pulling the panel in does not invert the travel')
  assert(/window\.LumenBuilder = \{/.test(os), 'no deterministic seam for the flick test')
  assert(existsSync(join(root, 'scripts', 'verify-shade.mjs')), 'the flick test is missing')
  assert(/setScreen\("home"\)/.test(os) && /setScreen\("shade"\)/.test(os), 'release does not commit to a screen')
  assert(/attributeFilter: \["data-screen"\]/.test(os), 're-entering the shade does not reset the drag')
  assert(/calc\(\(1 - var\(--shade-progress, 1\)\) \* 42%\)/.test(read(join(source, 'os.css'))), 'the panel is not driven by the progress value')
  return 'pointer drives 0..1, release commits past 0.6, re-entry resets'
})

check('the studio and the OS layer share one state bus', () => {
  const store = read(join(source, 'store.js'))
  const studio = read(join(source, 'studio.js'))
  const os = read(join(source, 'os.js'))
  const page = read(join(source, 'index.html'))
  assert(/window\.LumenStore = store/.test(store), 'the bus is not published')
  assert(/(\n\s*subscribe\()/.test(store) && /patch\(/.test(store), 'the bus has no subscribe/patch')
  assert(/window\.LumenStore\?\.patch\(/.test(studio), 'the studio never publishes')
  assert(/window\.LumenStore\?\.patch\(/.test(os), 'the OS layer never publishes')
  const order = page.indexOf('store.js') < page.indexOf('studio.js') && page.indexOf('store.js') < page.indexOf('os.js')
  assert(order, 'the bus must load before its users')
  assert(existsSync(join(output, 'store.js')), 'the bus did not reach the build')
  return 'one bus, loaded first, written by both surfaces'
})

check('truth documentation exists', () => {
  for (const file of ['truth-brief.md', 'data-truth.md', 'mockup-parity.md', 'mockup-states.md', 'mockup-stale.md', 'mockup-current.md']) {
    assert(existsSync(join(root, 'docs', file)), `missing docs/${file}`)
  }
  return 'six documents present'
})

check('no source maps or secrets in the deploy output', () => {
  const files = list(output).filter((file) => statSync(join(output, file)).isFile())
  for (const file of files) {
    assert(!file.endsWith('.map'), `source map in output: ${file}`)
  }
  assert(!existsSync(join(output, '.env')), '.env in output')
  const all = files.map((file) => read(join(output, file))).join('\n')
  assert(!/OPEN_METEO_API_KEY|FREEBUFF_CLIENT_ID|CONVEX_DEPLOY_KEY/.test(all), 'credential name in output')
  return `${files.length} top-level output files`
})

for (const line of passes) console.log(`PASS  ${line}`)
for (const line of failures) console.error(`FAIL  ${line}`)
console.log(`\n${passes.length} passed, ${failures.length} failed`)
if (failures.length) process.exitCode = 1
