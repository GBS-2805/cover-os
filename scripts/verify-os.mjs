#!/usr/bin/env bun
/**
 * Gate: the counted state of the OS surface.
 *
 * The cover got fast because "more" was a number (`verify:cover`). The shell had
 * no equivalent: 94 registered capabilities, seven screens and a Home whose icon
 * grid, type scale and palette were prose. This prints the counts a wave has to
 * move, and fails when one of them falls or a rule in the Home sheet is broken.
 *
 * It is deliberately static: no build, no browser. Every number below is read from
 * the source that renders, so a wave that does not move one did not happen.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { CAPABILITIES, CAPABILITY_AREAS } from '../src/os/capabilities.ts'
import { contrastRatio } from '../src/os/lib/contrast.ts'
import { REVAMP_EDITIONS } from '../src/os/revamp/editions.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(ROOT, path), 'utf8')

/** Floors. A wave may raise these; nothing may lower them silently. */
const CAPABILITY_FLOOR = 94
const AREA_FLOOR = 15
const SCREEN_FLOOR = 7
const HOME_TYPE_SIZES = 4

const results = []
const check = (ok, label, detail) => results.push({ ok: Boolean(ok), label, detail })
const count = (haystack, needle) => haystack.split(needle).length - 1

/* Capabilities ------------------------------------------------------------ */

const withHooks = (hook) => CAPABILITIES.filter((capability) => Boolean(capability[hook])).length
check(CAPABILITIES.length >= CAPABILITY_FLOOR, `capabilities registered: ${CAPABILITIES.length}`, `${CAPABILITY_FLOOR} floor`)
check(CAPABILITY_AREAS.length >= AREA_FLOOR, `capability areas: ${CAPABILITY_AREAS.length}`, `${AREA_FLOOR} floor`)
for (const hook of ['renderer', 'inspector', 'a11y']) {
  const found = withHooks(hook)
  check(found === CAPABILITIES.length, `capabilities with a ${hook}: ${found}/${CAPABILITIES.length}`, 'every row names one')
}

/* Screens ----------------------------------------------------------------- */

const screens = readdirSync(join(ROOT, 'src/os/screens')).filter((file) => file.endsWith('.tsx'))
check(screens.length >= SCREEN_FLOOR, `screens: ${screens.length}`, `${SCREEN_FLOOR} floor`)

/* One icon grid ----------------------------------------------------------- */

const editorial = read('src/os/revamp/editorial.tsx')
const drawer = read('src/os/screens/DrawerScreen.tsx')
const glyphDraws = count(editorial, '<Icon size=')
check(editorial.includes('const EDITOR_GLYPH ='), 'one glyph constant: EDITOR_GLYPH', 'home, dock and lock draw from it')
check(glyphDraws === 1, `glyph draws in the editorial surface: ${glyphDraws}`, 'only EditorIcon sizes a glyph')
check(editorial.includes('export function EditorIcon'), 'EditorIcon is the shared app-icon frame', 'home, dock and lock use it')
check(drawer.includes("from '../revamp/editorial'") && drawer.includes('<EditorIcon'), 'the drawer uses the same icon frame', 'no second grid')
check(!drawer.includes('<AppIcon'), 'the drawer draws no legacy squircle', 'AppIcon is not imported')

/* The Home sheet: four type sizes, one accent ----------------------------- */

const css = read('src/os/revamp/editorial.css')
const pageStart = css.indexOf('/* Page ------')
const lockStart = css.indexOf('/* Lock ------')
const homeCss = pageStart >= 0 && lockStart > pageStart ? css.slice(pageStart, lockStart) : ''
check(homeCss.length > 0, 'the Home sheet has its own CSS section', 'between the Page and Lock markers')

const declared = [...new Set([...homeCss.matchAll(/--ed-size-([a-z]+):/g)].map((match) => match[1]))].sort()
check(
  declared.length === HOME_TYPE_SIZES && declared.join(',') === 'body,display,figure,meta',
  `home type sizes: ${declared.length} (${declared.join(', ')})`,
  `${HOME_TYPE_SIZES} steps: display, figure, body, meta`,
)

const rawSizes = [...homeCss.matchAll(/(?:font-size:\s*|font:\s*[^;{}]*?)(\d+(?:\.\d+)?)px/g)].map((match) => match[0].trim())
check(rawSizes.length === 0, `home rules with a hand-set type size: ${rawSizes.length}`, rawSizes.slice(0, 3).join(' | ') || 'all four steps')

const hues = [...new Set([...homeCss.matchAll(/var\(--ed-(paper-2|paper|ink|muted|rule|signal)\)/g)].map((match) => match[1]))].sort()
check(!homeCss.includes('--ed-cobalt'), 'the Home sheet uses one signal colour', 'no second accent')
check(
  hues.length === 6,
  `home colour tokens: ${hues.length} (${hues.join(', ')})`,
  'two paper steps, ink, muted, a rule and one signal',
)

/* Contrast ---------------------------------------------------------------- */

for (const edition of REVAMP_EDITIONS) {
  const { ink, bg, muted, accent, surface } = edition.palette
  const inkRatio = contrastRatio(ink, bg) ?? 0
  const mutedRatio = contrastRatio(muted, bg) ?? 0
  const mutedSurface = contrastRatio(muted, surface) ?? 0
  const accentRatio = contrastRatio(accent, bg) ?? 0
  check(inkRatio >= 4.5, `${edition.id}: ink on paper ${inkRatio.toFixed(2)}:1`, '4.5:1 floor')
  check(mutedRatio >= 4.5, `${edition.id}: muted on paper ${mutedRatio.toFixed(2)}:1`, '4.5:1 floor')
  check(mutedSurface >= 4.5, `${edition.id}: muted on card ${mutedSurface.toFixed(2)}:1`, '4.5:1 floor')
  check(accentRatio >= 3, `${edition.id}: signal on paper ${accentRatio.toFixed(2)}:1`, '3:1 for rules and badges, never text')
}

/* Live content ------------------------------------------------------------ */

const liveWeather = read('src/os/lib/live-weather.ts')
check(liveWeather.includes('api.open-meteo.com'), 'the Home reads a live weather source', 'Open-Meteo, no key')
check(liveWeather.includes('CACHE_KEY') && liveWeather.includes('FRESH_MS'), 'the reading is cached before it is shown', 'no request per paint')
check(editorial.includes('useLiveWeather') && editorial.includes('LOCAL / OFFLINE'), 'the Home states a local reading when weather is missing', 'never a blank')

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return walk(path)
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : []
  })
const placeholder = walk(join(ROOT, 'src')).reduce((total, file) => total + count(read(relative(ROOT, file)), 'Demo forecast'), 0)
check(placeholder === 0, `placeholder forecast strings in src: ${placeholder}`, 'the shipped faces read a real source')

/* Report ------------------------------------------------------------------ */

const failed = results.filter((result) => !result.ok)
if (failed.length) {
  console.error(`OS surface failed ${failed.length} of ${results.length} checks:`)
  for (const result of failed) console.error(`  ✗ ${result.label}${result.detail ? ` — ${result.detail}` : ''}`)
  process.exit(1)
}

console.log(
  `counts: capabilities ${CAPABILITIES.length}/${CAPABILITIES.length} with a renderer · ` +
    `areas ${CAPABILITY_AREAS.length} · screens ${screens.length} · app-icon grids 1 · ` +
    `home type sizes ${declared.length} · home hues 2 (neutral + signal) · placeholder strings ${placeholder}`,
)
console.log(`OK: ${results.length} checks`)
