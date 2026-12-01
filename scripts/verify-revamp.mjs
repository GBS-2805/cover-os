#!/usr/bin/env bun
/**
 * Gate: Lumen Editions geometry, pattern safety and the default editorial contract.
 *
 * Folio is the shipping default Home. This check keeps the six art directions
 * and twelve generative recipes honest, and locks the route, composed hero,
 * themed native icon frame and editorial lock to that decision.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { PATTERN_SPECS, PatternArt } from '../src/os/revamp/patterns.tsx'
import { REVAMP_EDITIONS, VISIBLE_GUEST, editionStyle } from '../src/os/revamp/editions.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const passes = []
const check = (ok, message) => {
  if (ok) passes.push(message)
  else failures.push(message)
}
const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const revampSource = read('src/os/revamp/RevampOS.tsx')
const patternSource = read('src/os/revamp/patterns.tsx')
const editionSource = read('src/os/revamp/editions.ts')
const cssSource = read('src/os/revamp/revamp.css')
const editorialSource = read('src/os/revamp/editorial.tsx')
const editorialCss = read('src/os/revamp/editorial.css')
const osRootSource = read('src/os/OsRoot.tsx')
const composeSource = read('src/os/compose.ts')
const settingsSource = read('src/os/apps/SettingsApp.tsx')

/* Editions ---------------------------------------------------------------- */

const EDITION_IDS = new Set(REVAMP_EDITIONS.map((edition) => edition.id))
const EDITION_NAMES = new Set(REVAMP_EDITIONS.map((edition) => edition.name))
const PATTERN_IDS = new Set(PATTERN_SPECS.map((pattern) => pattern.id))
const ALLOWED_DISPLAY = new Set(['instrument-serif', 'fraunces', 'space-grotesk'])
const ALLOWED_SANS = new Set(['space-grotesk', 'ibm-plex-mono'])
const ALLOWED_ICONS = new Set(['line', 'mono', 'pixel'])
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const RGBA = /^rgba?\(/i

check(REVAMP_EDITIONS.length === 6, `six editions ship: ${REVAMP_EDITIONS.length}`)
check(EDITION_IDS.size === REVAMP_EDITIONS.length, 'edition ids are unique')
check(EDITION_NAMES.size === REVAMP_EDITIONS.length, 'edition names are unique')
const folio = REVAMP_EDITIONS.find((edition) => edition.id === 'folio')
check(Boolean(folio), 'Folio is present in the edition set')
check(folio?.mode === 'light' && folio.palette.bg === '#f2efe6' && folio.palette.accent === '#f04b18', 'Folio carries the handoff paper / signal tokens')
check(REVAMP_EDITIONS.filter((edition) => edition.mode === 'light').length >= 2, 'the set includes light art directions')

for (const edition of REVAMP_EDITIONS) {
  const where = `edition ${edition.id}`
  check(ALLOWED_DISPLAY.has(edition.display), `${where} uses a bundled display family`)
  check(ALLOWED_SANS.has(edition.sans), `${where} uses a bundled sans family`)
  check(ALLOWED_ICONS.has(edition.icons), `${where} uses a known icon treatment`)
  check(PATTERN_IDS.has(edition.pattern), `${where} uses a known pattern recipe`)
  check(Number.isInteger(edition.seed) && edition.seed >= 0 && edition.seed <= 997, `${where} has a bounded integer seed`)
  check(Number.isInteger(edition.evolve) && edition.evolve >= 0 && edition.evolve <= 100, `${where} has a bounded evolve value`)
  check(edition.radius >= 0 && edition.radius <= 8, `${where} has a small radius token`)
  check(edition.detail.length > 20 && edition.detail.length < 120, `${where} has a concise art-direction line`)
  for (const key of ['bg', 'surface', 'ink', 'muted', 'line', 'accent', 'accentAlt']) {
    const value = edition.palette[key]
    check(HEX.test(value) || RGBA.test(value), `${where} palette.${key} is a plain colour`)
  }
  const style = editionStyle(edition)
  check(style['--rv-bg'] === edition.palette.bg && style['--rv-display']?.includes(edition.display), `${where} resolves its CSS tokens`)
  check(style['--rv-radius'] === `${edition.radius}px`, `${where} resolves its radius token`)
}

const patternSet = new Set(REVAMP_EDITIONS.map((edition) => edition.pattern))
check(patternSet.size === REVAMP_EDITIONS.length, 'every edition has a distinct pattern recipe')

/* Patterns ---------------------------------------------------------------- */

check(PATTERN_SPECS.length === 12, `twelve pattern recipes ship: ${PATTERN_SPECS.length}`)
check(new Set(PATTERN_SPECS.map((pattern) => pattern.id)).size === 12, 'pattern ids are unique')
check(new Set(PATTERN_SPECS.map((pattern) => pattern.name)).size === 12, 'pattern names are unique')

const palette = { ink: '#f3efe6', accent: '#c9a86a', muted: '#a7a199' }
for (const spec of PATTERN_SPECS) {
  const low = renderToStaticMarkup(createElement(PatternArt, { id: spec.id, evolve: 0, seed: 17, palette }))
  const high = renderToStaticMarkup(createElement(PatternArt, { id: spec.id, evolve: 100, seed: 17, palette }))
  const repeated = renderToStaticMarkup(createElement(PatternArt, { id: spec.id, evolve: 0, seed: 17, palette }))
  const nodes = (low.match(/<(?:path|circle|rect|line|polygon|polyline|ellipse)\b/g) ?? []).length
  const highNodes = (high.match(/<(?:path|circle|rect|line|polygon|polyline|ellipse)\b/g) ?? []).length
  check(low === repeated, `${spec.name} renders deterministically`)
  check(nodes >= 12 && highNodes >= 12, `${spec.name} has enough geometry at both extremes (${nodes}/${highNodes})`)
  check(low !== high, `${spec.name} changes across the Evolve range`)
  check(low.includes('viewBox="0 0 100 100"') && low.includes('aria-hidden="true"'), `${spec.name} is a decorative responsive SVG`)
  check(!/<script|<foreignObject|onload=|onerror=|xlink:href|href=|url\(/i.test(low), `${spec.name} has no active or external content`)
  check(!/https?:\/\//i.test(low), `${spec.name} makes no remote request`)
}

/* Guest artwork ----------------------------------------------------------- */

check(VISIBLE_GUEST.length === 1, `one guest artwork is visible: ${VISIBLE_GUEST.length}`)
const guest = VISIBLE_GUEST[0]
if (guest) {
  check(guest.publicRelease === 'approved', 'the guest artwork is marked approved')
  check(guest.license === 'Public domain', 'the guest artwork carries a public-domain licence')
  check(guest.title === 'The Great Wave off Kanagawa' && guest.artist === 'Katsushika Hokusai', 'the guest artwork is credited to Hokusai')
  check(guest.assetId === 'wall-great-wave', 'the guest artwork points at the bundled Great Wave shelf image')
  check(existsSync(join(ROOT, 'src/assets/library/walls/great-wave-cover.avif')), 'the Great Wave cover asset is present')
  check(existsSync(join(ROOT, 'src/assets/library/walls/great-wave-inner.avif')), 'the Great Wave inner asset is present')
}

/* Wiring and safety ------------------------------------------------------- */

check(
  osRootSource.includes('surfaceMode(surface') &&
    composeSource.includes("get('legacy') === '1'") &&
    composeSource.includes('export function legacyAliasActive'),
  'the legacy launcher is an explicit fallback flag, read once and shared with the compose row',
)
check(osRootSource.includes('<RevampOS />'), 'the editorial default is mounted')
check(osRootSource.indexOf('legacy ? (') < osRootSource.indexOf('<Wallpaper'), 'legacy is the conditional branch, not the default')
check(osRootSource.indexOf(') : (') < osRootSource.indexOf('<RevampOS />'), 'the default branch resolves to the editorial shell')
check(!osRootSource.includes("has('revamp')"), 'the old opt-in revamp flag is gone')
check(settingsSource.includes('openEditorialLauncher') && !settingsSource.includes("url.searchParams.set('revamp', '1')"), 'Settings links to the editorial default without re-enabling a preview flag')
check(revampSource.includes("url.searchParams.set('legacy', '1')"), 'Credits can still reach the legacy launcher explicitly')
check(revampSource.includes("lumen.editorial."), 'editorial state uses its own local keys')
check(!revampSource.includes("lumen.revamp."), 'the old preview state key is retired')
check(revampSource.includes('DEFAULT_EDITION') && revampSource.includes("editionById('folio')"), 'the editorial surface defaults to Folio')
check(revampSource.includes("view === 'lock'") && revampSource.includes('<EditorialLock'), 'the lock route uses the same editorial surface')
check(revampSource.includes('<EditorialHome'), 'Home renders the editorial composition')
check(!revampSource.includes('function HomeView'), 'the old dark-glass HomeView is removed')
check(editorialSource.includes('data-editorial-home') && editorialSource.includes('ed-hero'), 'the default Home exposes its editorial hero')
check(editorialSource.includes('The day is open.'), 'the empty-calendar hero has a complete authored state')
check(editorialSource.includes('useLiveWeather') && editorialSource.includes('LOCAL / OFFLINE'), 'missing weather degrades to a local reading instead of a blank label')
check(editorialSource.includes("app.iconUrl ?") && editorialSource.includes('ed-app-image'), 'native package icons are rendered inside the editorial icon frame')
check(editorialCss.includes('filter: grayscale(1)') && editorialCss.includes('.ed-app-icon'), 'native package icons receive a deliberate monochrome specimen treatment')
check(editorialCss.includes('border-radius: 0') || !editorialCss.includes('border-radius'), 'the editorial app tiles and rules stay square')
check(editorialCss.includes('.ed-lock') && editorialCss.includes('.ed-lock-ledger'), 'the lock shares the editorial masthead and ledger')
check(!editorialSource.includes('widgets/today') && !editorialSource.includes('TodayWidget'), 'the old dated home widget is not composed as the hero')
check(!revampSource.includes('setTheme('), 'the editorial surface does not write the legacy theme store')
check(!revampSource.includes('dangerouslySetInnerHTML') && !revampSource.includes('eval('), 'the editorial surface renders no arbitrary markup or code')
check(!/https?:\/\//i.test(revampSource + editorialSource + editionSource + patternSource), 'editorial source contains no remote URL')
check(!patternSource.includes('Math.random('), 'patterns use only the seeded generator')
check(cssSource.includes('.revamp-os') && cssSource.includes('prefers-reduced-motion'), 'revamp CSS is scoped and respects reduced motion')
check(editorialCss.includes('.revamp-os') && editorialCss.includes('prefers-reduced-motion'), 'editorial CSS is scoped and respects reduced motion')
check(!cssSource.includes('url(http') && !editorialCss.includes('url(http') && !cssSource.includes('@import') && !editorialCss.includes('@import'), 'editorial CSS loads no remote styles')
check(!/book-of-shapes|bookofshapes|@bookofshapes|from\s+['\"]book/i.test(revampSource + editorialSource + editionSource + patternSource), 'no Book of Shapes package or implementation is bundled')

if (failures.length) {
  console.error(`FAIL ${failures.length} revamp contract problem(s):`)
  for (const failure of failures) console.error(`  ✗ ${failure}`)
  process.exit(1)
}

console.log(`OK: ${passes.length} editorial checks passed (Folio default, composed empty-data hero, themed native icons, lock, six editions, twelve deterministic patterns, guest credit, no remote or active SVG content)`)
