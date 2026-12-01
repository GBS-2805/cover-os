#!/usr/bin/env bun
/**
 * Gate: the design-rule contract is actionable. Every rule must identify the
 * capability it governs, the scope it applies to, and the fix it recommends.
 */
import { readFileSync } from 'node:fs'

import { COVER_CONSTRAINTS, COMPOSITION_RECIPES, DESIGN_RULES } from '../src/os/contracts/design.ts'
import { MATERIAL_MOTION, MATERIAL_STATE_LAYERS } from '../src/os/contracts/documents.ts'
import {
  DATA_VIZ,
  DATA_VIZ_CENTRE,
  DATA_VIZ_HUE_ORDER,
  DATA_VIZ_STATUS,
  DATA_VIZ_STEPS,
  DATA_VIZ_SURFACES,
} from '../src/os/contracts/data-viz.ts'
import { THEME_GROUPS, TOKENS, canAuthor, reviewOverrides, tokenTier } from '../src/os/contracts/tokens.ts'
import { flattenTokens, reviewPackTheme } from '../src/os/lib/packs.ts'
import { categoricalSequence, chartCssVars, divergentSequence, sequencePreview, sequentialSequence } from '../src/os/lib/charts.ts'
import { accessibleRing, contrastRatio, parseHex } from '../src/os/lib/contrast.ts'

/** The motion lint ceiling: no authored transition may exceed 400 ms. */
const MAX_MOTION_MS = 400
const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const errors = []
const severities = new Set(['error', 'warning'])
const scopes = new Set(['global', 'surface', 'screen', 'component', 'element'])
const categories = new Set(['accessibility', 'layout', 'typography', 'imagery', 'motion', 'density'])
const ids = new Set()

for (const rule of DESIGN_RULES) {
  if (ids.has(rule.id)) errors.push(`duplicate design rule: ${rule.id}`)
  ids.add(rule.id)
  if (!severities.has(rule.severity)) errors.push(`${rule.id} has invalid severity`)
  if (!scopes.has(rule.scope)) errors.push(`${rule.id} has invalid scope`)
  if (!categories.has(rule.category)) errors.push(`${rule.id} has invalid category`)
  if (!rule.capability) errors.push(`${rule.id} has no capability`)
  if (!rule.message || !rule.remediation) errors.push(`${rule.id} has no message or remediation`)
}

if (!DESIGN_RULES.some((rule) => rule.severity === 'error')) errors.push('no blocking design rule')
if (!DESIGN_RULES.some((rule) => rule.severity === 'warning')) errors.push('no advisory design rule')

const recipeIds = new Set()
for (const recipe of COMPOSITION_RECIPES) {
  if (recipeIds.has(recipe.id)) errors.push(`duplicate recipe: ${recipe.id}`)
  recipeIds.add(recipe.id)
  if (!recipe.name || !recipe.description) errors.push(`recipe ${recipe.id} is not named or described`)
  if (!recipe.grid || recipe.grid.cols < 1 || recipe.grid.baseline < 1) errors.push(`recipe ${recipe.id} has an invalid grid`)
  if (!recipe.tags.length) errors.push(`recipe ${recipe.id} has no tags`)
}

for (const key of ['maxTypeSizes', 'maxCharts', 'maxConcurrentAnimations', 'maxTextLines', 'minTapTarget']) {
  if (!Number.isFinite(COVER_CONSTRAINTS[key]) || COVER_CONSTRAINTS[key] < 1) errors.push(`cover constraint ${key} is invalid`)
}
for (const key of ['top', 'bottom', 'sides']) {
  if (!Number.isFinite(COVER_CONSTRAINTS.safeArea[key]) || COVER_CONSTRAINTS.safeArea[key] < 0) errors.push(`cover safe area ${key} is invalid`)
}

/* Material Design 2 tokens (Apache 2.0; see NOTICE.md) must stay inside the
   editorial contract and must actually be consumed by the real transitions. */
const durations = Object.entries(MATERIAL_MOTION.durations)
for (const [name, value] of durations) {
  if (!Number.isFinite(value) || value <= 0) errors.push(`motion duration ${name} is not a positive number`)
  if (value > MAX_MOTION_MS) errors.push(`motion duration ${name} (${value} ms) exceeds the ${MAX_MOTION_MS} ms ceiling`)
}
if (!(MATERIAL_MOTION.durations.short < MATERIAL_MOTION.durations.medium && MATERIAL_MOTION.durations.medium < MATERIAL_MOTION.durations.long)) {
  errors.push('motion duration scale is not short < medium < long')
}
for (const [name, curve] of Object.entries(MATERIAL_MOTION.easing)) {
  if (!Array.isArray(curve) || curve.length !== 4) errors.push(`easing ${name} is not a four-value cubic-bezier`)
  else if (curve.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) {
    errors.push(`easing ${name} has a control point outside 0..1`)
  }
}
if (COVER_CONSTRAINTS.maxConcurrentAnimations > 2) errors.push('cover constraint allows more than two concurrent animations')

/* M3 interaction states: rest is the bare surface, then 8 / 10 / 10 / 16 %.
   Focus and pressed share an alpha by spec; dragged is the strongest. */
const layers = MATERIAL_STATE_LAYERS
if (layers.rest !== 0) errors.push('rest state layer must be 0')
for (const [name, value] of Object.entries(layers)) {
  if (!Number.isFinite(value) || value < 0 || value >= 1) errors.push(`state-layer ${name} alpha is outside [0, 1)`)
}
if (!(layers.rest < layers.hover && layers.hover < layers.focus)) {
  errors.push('state-layer alphas are not rest < hover < focus')
}
if (layers.focus !== layers.pressed) errors.push('M3 focus and pressed state layers must share the same alpha')
if (!(layers.pressed < layers.dragged)) errors.push('dragged state layer is not stronger than pressed')

const consumers = [
  ['src/os/lib/motion.ts', ['MATERIAL_MOTION', 'MATERIAL_STATE_LAYERS', 'motionCssVars', 'motionTransition'], 'the runtime token module'],
  ['src/os/OsRoot.tsx', ['motionCssVars(', "motionTransition('lock')", 'chartCssVars(', 'accessibleRing('], 'the shell, the boot/lock transition and the chart/focus tokens'],
  ['src/os/lib/charts.ts', ['DATA_VIZ', 'chartCssVars', 'sequentialSequence', 'categoricalSequence', 'divergentSequence'], 'chart colour resolution'],
  ['src/os/components/widgets.tsx', ['var(--chart-series-1)', 'var(--chart-status-danger)', '--bar-color'], 'the battery and fitness chart widgets'],
  ['src/os/apps/SettingsApp.tsx', ['sequencePreview('], 'the data colour diagnostics'],
  ['src/os/components/PanelLayer.tsx', ["motionTransition('panel')"], 'the panel transition'],
  ['src/styles.css', ['var(--motion-duration-medium)', 'var(--motion-duration-long)', 'var(--motion-ease-decelerate)', 'var(--state-rest)', 'var(--state-hover)', 'var(--state-focus)', 'var(--state-pressed)', 'var(--state-dragged)', ':focus-visible::after', '.is-dragging::after', 'var(--chart-series-1)', 'var(--bar-color,', 'var(--focus-ring'], 'page, sheet, panel, app-open, state-layer, chart and focus-ring styles'],
]
for (const [path, needles, label] of consumers) {
  const text = source(path)
  for (const needle of needles) {
    if (!text.includes(needle)) errors.push(`${label} does not consume ${needle} (${path})`)
  }
}

/* ------------------------------------------------------------------ */
/* Non-text contrast: marks and rings (WCAG 2.2 SC 1.4.11)            */
/* ------------------------------------------------------------------ */
const graphicsRule = DESIGN_RULES.find((rule) => rule.id === 'contrast.graphics')
if (!graphicsRule || graphicsRule.severity !== 'error' || graphicsRule.capability !== 'a11y.contrast') {
  errors.push('contrast.graphics must exist as a blocking a11y.contrast rule')
}

const isHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const srgbToLinear = (channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
const oklabLightness = (hex) => {
  const rgb = parseHex(hex)
  if (!rgb) return null
  const [r, g, b] = rgb.map(srgbToLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
}

for (const hue of DATA_VIZ_HUE_ORDER) {
  const ramp = DATA_VIZ[hue]
  for (const step of DATA_VIZ_STEPS) {
    const value = ramp[step]
    if (!isHex(value)) {
      errors.push(`data.${hue}.${step} is not a six-digit hex colour`)
      continue
    }
    const onDark = contrastRatio(value, DATA_VIZ_SURFACES.dark)
    const onLight = contrastRatio(value, DATA_VIZ_SURFACES.light)
    if (onDark == null || onLight == null) {
      errors.push(`data.${hue}.${step} cannot be measured`)
      continue
    }
    if (step <= 500 && onDark < 3) errors.push(`data.${hue}.${step} is ${onDark.toFixed(2)}:1 on the dark surface, needs 3:1`)
    if (step >= 500 && onLight < 3) errors.push(`data.${hue}.${step} is ${onLight.toFixed(2)}:1 on the light surface, needs 3:1`)
  }
}

for (const mode of ['light', 'dark']) {
  const centre = DATA_VIZ_CENTRE[mode]
  const fill = contrastRatio(centre.fill, DATA_VIZ_SURFACES[mode])
  const border = contrastRatio(centre.border, DATA_VIZ_SURFACES[mode])
  if (fill == null || border == null) errors.push(`divergent centre for ${mode} cannot be measured`)
  else {
    if (border < 3) errors.push(`divergent ${mode} centre border is ${border.toFixed(2)}:1, needs 3:1`)
    if (fill >= 3) errors.push(`divergent ${mode} centre fill already clears 3:1; the border rule is stale`)
  }
}

for (const mode of ['light', 'dark']) {
  const sequential = sequentialSequence(6, 'blue', mode)
  let previous = 0
  for (const colour of sequential) {
    const ratio = contrastRatio(colour, DATA_VIZ_SURFACES[mode])
    if (ratio == null) {
      errors.push(`sequential ${mode} step ${colour} cannot be measured`)
      break
    }
    if (ratio + 0.01 < previous) errors.push(`sequential ${mode} sequence drops in contrast at ${colour}`)
    previous = ratio
  }

  const categorical = categoricalSequence(10, mode)
  if (new Set(categorical).size !== categorical.length) errors.push(`categorical ${mode} sequence repeats a colour`)
  for (let index = 1; index < categorical.length; index += 1) {
    const left = oklabLightness(categorical[index - 1])
    const right = oklabLightness(categorical[index])
    if (left == null || right == null) {
      errors.push(`categorical ${mode} neighbours cannot be measured`)
      break
    }
    const delta = Math.abs(right - left)
    if (delta < 0.04) errors.push(`categorical ${mode} neighbours ${index - 1}/${index} differ by only ${delta.toFixed(3)} lightness`)
  }

  const divergent = divergentSequence(5, mode)
  if (!divergent[2]?.border) errors.push(`divergent ${mode} centre has no 3:1 border`)
  if (divergent[0]?.fill === divergent[4]?.fill) errors.push(`divergent ${mode} ends share a colour`)
  const centreRatio = contrastRatio(DATA_VIZ_CENTRE[mode].fill, DATA_VIZ_SURFACES[mode])
  const endRatio = contrastRatio(divergent[0]?.fill ?? '', DATA_VIZ_SURFACES[mode])
  if (centreRatio != null && endRatio != null && endRatio <= centreRatio) {
    errors.push(`divergent ${mode} ends are quieter than the centre`)
  }

  for (const [name, value] of Object.entries(chartCssVars(mode))) {
    if (!isHex(value)) errors.push(`${name} for ${mode} is not a hex colour`)
  }
  if (new Set([1, 2, 3, 4, 5].map((index) => chartCssVars(mode)[`--chart-series-${index}`])).size !== 5) {
    errors.push(`chart series tokens for ${mode} are not distinct`)
  }
  if (sequencePreview(mode).length !== 3) errors.push(`sequence preview for ${mode} is incomplete`)
}

/* Data colours belong to data: no chrome selector may read them. */
let selector = ''
for (const line of source('src/styles.css').split('\n')) {
  if (line.includes('--data-')) errors.push(`styles.css reads a palette constant directly: ${line.trim()}`)
  if (line.includes('--chart-') && !/wg-|chart|data-/.test(selector)) {
    errors.push(`a chrome rule reads a data-visualisation variable: ${selector.trim()} (${line.trim()})`)
  }
  if (line.trimEnd().endsWith('{')) selector = line
}
if (!/\.wg-week\s*\{[^}]*gap:/.test(source('src/styles.css'))) {
  errors.push('adjacent chart marks need a visible separator: .wg-week has no gap')
}

/* The focus ring is a user-coloured mark, so the resolved ring is measured. */
const defaultSource = source('src/os/defaults.ts')
const presetAccents = [...new Set([...defaultSource.matchAll(/accent:\s*'(#[0-9a-f]{6})'/gi)].map((match) => match[1]))]
if (presetAccents.length < 6) errors.push('could not read the accent presets from defaults.ts')
for (const accent of presetAccents) {
  for (const [surface, ink] of [
    ['#07080c', '#f4f5f8'],
    ['#f6f4ef', '#14151b'],
  ]) {
    const ring = accessibleRing(accent, surface, ink)
    if (ring.ratio < 3) errors.push(`focus ring for ${accent} on ${surface} resolves to ${ring.ratio.toFixed(2)}:1`)
  }
}
const fallbackRing = accessibleRing('#FFC24A', '#f6f4ef', '#14151b')
if (fallbackRing.source !== 'ink') errors.push('an unreadable accent did not fall back to the ink focus ring')

/* ------------------------------------------------------------------ */
/* Token tiers and the pack policy                                    */
/* ------------------------------------------------------------------ */
const tokenIds = new Set()
for (const token of TOKENS) {
  if (tokenIds.has(token.id)) errors.push(`duplicate token: ${token.id}`)
  tokenIds.add(token.id)
  if (!['constant', 'semantic', 'contextual'].includes(token.tier)) errors.push(`token ${token.id} has an invalid tier`)
  if (!token.note) errors.push(`token ${token.id} has no note`)
  if (token.tier === 'constant' && canAuthor('pack', token.tier)) errors.push(`token ${token.id} is constant but pack-authorable`)
}
const dataTokenCount = TOKENS.filter((token) => token.id.startsWith('data.')).length
if (dataTokenCount !== DATA_VIZ_HUE_ORDER.length * DATA_VIZ_STEPS.length) {
  errors.push(`expected ${DATA_VIZ_HUE_ORDER.length * DATA_VIZ_STEPS.length} data tokens, found ${dataTokenCount}`)
}
for (const hue of DATA_VIZ_HUE_ORDER) {
  for (const step of DATA_VIZ_STEPS) {
    if (tokenTier(`data.${hue}.${step}`) !== 'constant') errors.push(`data.${hue}.${step} is not a constant token`)
  }
}
for (const id of ['color.state.hover', 'motion.durations.medium', 'motion.easing.standard']) {
  if (tokenTier(id) !== 'constant') errors.push(`${id} is not a constant token`)
}
const tokenGroups = new Set(TOKENS.map((token) => token.id.split('.')[0]))
for (const group of THEME_GROUPS) {
  if (!tokenGroups.has(group)) errors.push(`no token covers the ${group} group`)
}

const sampleReview = reviewOverrides({
  'color.accent': '#ffffff',
  'chart.bar.fill': '#101010',
  'color.state.hover': 0.2,
  'not.a.token': 1,
})
if (sampleReview.accepted.length !== 2) errors.push('override review did not accept the semantic and contextual overrides')
if (!sampleReview.rejected.some((entry) => entry.id === 'color.state.hover' && entry.reason === 'constant')) {
  errors.push('override review accepted a constant')
}
if (!sampleReview.rejected.some((entry) => entry.id === 'not.a.token' && entry.reason === 'unknown')) {
  errors.push('override review accepted an unknown token')
}
const packReview = reviewPackTheme({ color: { accent: '#ffffff', state: { hover: 0.5 } }, chart: { bar: { fill: '#101010' } } })
if (!packReview.accepted.some((entry) => entry.id === 'color.accent')) errors.push('pack review dropped a semantic colour token')
if (!packReview.rejected.some((entry) => entry.id === 'color.state.hover' && entry.reason === 'constant')) {
  errors.push('pack review accepted a constant state layer')
}
if (!packReview.patch.chart || packReview.patch.chart.bar == null) errors.push('pack review did not nest the accepted patch')
if (flattenTokens({ color: { accent: '#fff' } })['color.accent'] !== '#fff') errors.push('token flattening lost a nested value')

if (errors.length) {
  console.error('design contract failed:')
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}

console.log(
  `OK: ${DESIGN_RULES.length} design rules, ${COMPOSITION_RECIPES.length} recipes, cover constraints, ` +
    `Material 2 motion (${durations.map(([name, value]) => `${name} ${value}ms`).join(' / ')}) and M3 state layers ` +
    `(${Object.entries(layers).map(([name, value]) => `${name} ${value}`).join(' / ')}) consumed; ` +
    `${DATA_VIZ_HUE_ORDER.length} data hues × ${DATA_VIZ_STEPS.length} steps verified at 3:1, ` +
    `sequential/categorical/divergent sequences checked, ${TOKENS.length} tokens tiered and pack overrides policed`,
)
