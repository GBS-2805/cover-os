#!/usr/bin/env bun
/**
 * Gate: the WidgetDoc v1 schema, the Widget Atlas and the pack manifest.
 *
 * The atlas is the fixture set: twelve references are expanded through
 * `widgetDefaults` and must validate. The gate then proves the validator
 * rejects the mutations that matter (too many blocks, a deep group, an unknown
 * recipe, an out-of-range frame) and that a pack cannot smuggle an invalid
 * document through a valid-looking manifest.
 */
import { WIDGET_LIMITS, validateWidget, widgetDefaults } from '../src/os/schema/widget.ts'
import { validatePack } from '../src/os/schema/pack.ts'
import { FIXTURE_SUMMARY, PACK_FIXTURES, WIDGET_ATLAS } from '../src/os/fixtures/documents/index.ts'
import { renderToStaticMarkup } from 'react-dom/server'
import { WIDGET_RECIPE_DOCUMENTS, recipeWidgetDocument } from '../src/os/widgets/recipes.ts'
import { formatValue, resolveBinding, resolveRows, snapshot } from '../src/os/widgets/sources.ts'
import { widgetSizeClass, widgetTone } from '../src/os/widgets/style.ts'
import { previewSnapshotFor } from '../src/os/widgets/preview.ts'
import { createElement } from 'react'
import { WidgetDocument } from '../src/os/widgets/render.tsx'
import { readFileSync } from 'node:fs'
import { ATLAS_SIZE_CLASSES, atlasVariants, resolveWidgetRef } from '../src/os/layout/atlas.ts'
import { layoutDefaults, validateLayout } from '../src/os/schema/layout.ts'
import { DocumentSurface } from '../src/os/layout/DocumentSurface.tsx'

const errors = []
const passes = []
const check = (ok, message) => (ok ? passes.push(message) : errors.push(message))
const rejects = (doc, path, label) => {
  const result = validateWidget(doc)
  check(!result.ok && result.errors.some((error) => error.includes(path)), `rejects ${label} (${path})`)
}

/* 1. Atlas expands into valid documents */
check(WIDGET_ATLAS.length === 12, `atlas carries ${WIDGET_ATLAS.length} widget references`)
const expanded = WIDGET_ATLAS.map((ref) => widgetDefaults(ref))
for (const [index, widget] of expanded.entries()) {
  const result = validateWidget(widget)
  check(result.ok, `atlas reference ${widget.id} expands to a valid document${result.ok ? '' : `: ${result.errors[0]}`}`)
  check(widget.v === 1 && widget.id === WIDGET_ATLAS[index].id, `${widget.id} keeps its id and version`)
}
const sizes = new Set(expanded.map((widget) => widget.size))
check(sizes.size >= 3, 'the atlas covers more than one widget size')

/* 2. Mutation set */
const base = expanded[0]
let doc = structuredClone(base)
doc.blocks = Array.from({ length: WIDGET_LIMITS.blocks.max + 1 }, () => ({ kind: 'spacer', flex: 1 }))
rejects(doc, 'blocks', 'more blocks than the limit')

doc = structuredClone(base)
doc.blocks = [{ kind: 'group', direction: 'row', gap: 4, align: 'start', blocks: [] }]
doc.blocks[0].blocks = [{ kind: 'group', direction: 'row', gap: 4, align: 'start', blocks: [] }]
doc.blocks[0].blocks[0].blocks = [{ kind: 'group', direction: 'row', gap: 4, align: 'start', blocks: [] }]
doc.blocks[0].blocks[0].blocks[0].blocks = [{ kind: 'group', direction: 'column', gap: 4, align: 'start', blocks: [] }]
rejects(doc, 'blocks[0].blocks[0].blocks[0].blocks', 'a group nested past the depth limit')

doc = structuredClone(base)
doc.recipe = 'hologram'
rejects(doc, 'recipe', 'an unknown recipe')

doc = structuredClone(base)
doc.frame.radius = 97
rejects(doc, 'frame.radius', 'a frame radius over the limit')

doc = structuredClone(base)
doc.frame.padding = 49
rejects(doc, 'frame.padding', 'frame padding over the limit')

doc = structuredClone(base)
doc.blocks = [{ kind: 'hologram' }]
rejects(doc, 'blocks[0].kind', 'an unknown block kind')

doc = structuredClone(base)
doc.blocks = [{ kind: 'list', binding: { source: 'calendar', field: 'events' }, rows: 25, template: 'plain' }]
rejects(doc, 'blocks[0].rows', 'a list longer than the row limit')

doc = structuredClone(base)
doc.size = 'huge'
rejects(doc, 'size', 'an unknown widget size')

doc = structuredClone(base)
doc.blocks = [{ kind: 'number', binding: { source: '', field: 'steps' } }]
rejects(doc, 'blocks[0].binding.source', 'a binding with no data source')

/* 3. Pack manifests validate and cannot smuggle an invalid document */
check(PACK_FIXTURES.length === 4, `pack corpus carries ${PACK_FIXTURES.length} manifests`)
for (const pack of PACK_FIXTURES) {
  const result = validatePack(pack)
  check(result.ok, `pack ${pack.id} validates${result.ok ? '' : `: ${result.errors[0]}`}`)
}
check(FIXTURE_SUMMARY.packs === PACK_FIXTURES.length, 'the fixture summary matches the pack corpus')

const broken = structuredClone(PACK_FIXTURES.find((pack) => pack.id === 'archive'))
broken.documents.widgets[0].recipe = 'hologram'
const brokenResult = validatePack(broken)
check(!brokenResult.ok && brokenResult.errors.some((error) => error.startsWith('documents.widgets[0]')), 'a pack with an invalid widget is rejected, naming the document path')

/* The cover's reference guide is a guide only: a pack carries four documents, so a cover document — and the
   guide inside it — is refused at the border rather than carried through validation. */
const smuggledCover = structuredClone(PACK_FIXTURES[0])
smuggledCover.documents.cover = { v: 2, bg: '#121212', blocks: [], dock: [], reference: 'wall-great-wave' }
const smuggledCoverResult = validatePack(smuggledCover)
check(
  !smuggledCoverResult.ok && smuggledCoverResult.errors.includes('documents.cover is not a document a pack carries'),
  'a pack cannot carry a cover document, so the reference guide never enters through an import',
)

const badKind = structuredClone(PACK_FIXTURES[0])
badKind.kind = 'lumen.theme'
check(!validatePack(badKind).ok, 'a manifest with the wrong kind is rejected')

const badDigest = structuredClone(PACK_FIXTURES.find((pack) => pack.id === 'signal'))
badDigest.assets[0].sha256 = 'not-a-digest'
check(!validatePack(badDigest).ok, 'an asset without a 64-hex digest is rejected')

/* L2: the four recipe documents render, state by state. */
for (const doc of WIDGET_RECIPE_DOCUMENTS) {
  check(validateWidget(doc).ok, `recipe document ${doc.id} validates${validateWidget(doc).ok ? '' : `: ${validateWidget(doc).errors[0]}`}`)
  check(recipeWidgetDocument(doc.id) === doc, `recipe lookup returns the ${doc.id} document`)
}
check(recipeWidgetDocument('hologram') === null, 'an unknown id has no recipe document instead of a stub')

const paint = (id, state) => {
  const doc = recipeWidgetDocument(id)
  return renderToStaticMarkup(createElement(WidgetDocument, { doc, snapshot: state ?? previewSnapshotFor(id) }))
}
const weatherMarkup = paint('weather')
check(weatherMarkup.includes('data-widget-doc="weather"') && weatherMarkup.includes('data-widget-size="medium"'), 'a widget layer renders its document id and size class')
check(weatherMarkup.includes('data-widget-tone="dark"'), 'the frame tone resolves from the document')
check(weatherMarkup.includes('18°'), `the weather document paints its bound temperature: ${weatherMarkup.includes('18°')}`)
check(weatherMarkup.includes('Clear · feels like 17°'), 'the weather document paints its bound caption')
check((weatherMarkup.match(/data-block="list"/g) ?? []).length === 1, 'the weather document paints its hour list')

const calendarMarkup = paint('calendar')
check((calendarMarkup.match(/data-block="list"/g) ?? []).length === 1 && calendarMarkup.includes('Prints pickup') && calendarMarkup.includes('Dinner'), 'the calendar document paints its row list from the snapshot rows')
check(calendarMarkup.includes('data-template="index"'), 'the calendar list uses its authored template')

const fitnessMarkup = paint('fitness')
check(fitnessMarkup.includes('data-block="chart"') && fitnessMarkup.includes('data-variant="ring"'), 'the fitness document paints its ring chart')
check(fitnessMarkup.includes('data-ratio="0.624"'), 'the ring ratio comes from the bound value and max')

const musicMarkup = paint('music')
check(musicMarkup.includes('data-block="image"'), 'the music document paints its image block')
check(musicMarkup.includes('3:12'), 'the music document formats its duration binding')

const loadingMarkup = paint('weather', snapshot('loading'))
check(loadingMarkup.includes('data-widget-state="loading"') && loadingMarkup.includes('data-widget-skeleton'), 'loading paints skeletons, not values')
check(!loadingMarkup.includes('18°'), 'loading never shows a stale value')

const emptyMarkup = paint('calendar', snapshot('empty'))
check(emptyMarkup.includes('data-widget-message="empty"') && emptyMarkup.includes('Nothing to show yet'), 'empty paints its own message')
const errorMarkup = paint('calendar', snapshot('error', {}, { message: 'Could not refresh' }))
check(errorMarkup.includes('data-widget-state="error"') && errorMarkup.includes('Could not refresh'), 'error paints the source message')

check(formatValue({ source: 'weather', field: 'missing' }, undefined) === '—', 'a missing value falls back to the binding fallback')
check(resolveBinding({ source: 'usage', field: 'steps', format: 'percent', decimals: 0 }, snapshot('ready', { steps: 0.42 })) === '42%', 'percent formatting is exact')
check(resolveBinding({ source: 'calendar', field: 'title', aggregate: 'count' }, snapshot('ready', {}, { rows: [{ title: 'a' }, { title: 'b' }] })) === '2', 'the count aggregate reads rows')
check(resolveBinding({ source: 'usage', field: 'm', aggregate: 'sum' }, snapshot('ready', {}, { rows: [{ m: 2 }, { m: 3 }] })) === '5', 'the sum aggregate adds rows')
check(resolveRows({ source: 'calendar', field: 'title' }, snapshot('ready', {}, { rows: [{}, {}, {}, {}] }), 3).length === 3, 'list rows are trimmed to the authored count')
check(widgetSizeClass(recipeWidgetDocument('fitness')) === 'w-small w-cols-2 w-rows-2', 'size class is data, not a CSS guess')
check(widgetTone(recipeWidgetDocument('weather'), 'light') === 'dark', 'an explicit tone beats the surface')
check(widgetTone({ ...recipeWidgetDocument('weather'), tone: 'auto' }, 'light') === 'light', 'auto follows the surface')

const surfaceSource = readFileSync(new URL('../src/os/layout/DocumentSurface.tsx', import.meta.url), 'utf8')
check(surfaceSource.includes('WidgetDocument') && surfaceSource.includes('previewSnapshotFor'), 'the composition surface paints widget layers through the document renderer')

/* L2: all twelve atlas references at all four size classes, through the document path. */
check(WIDGET_ATLAS.length === 12, `the atlas holds twelve references (${WIDGET_ATLAS.length})`)
check(ATLAS_SIZE_CLASSES.length === 4, 'four size classes are defined')
check(atlasVariants().length === 48, 'the atlas matrix is 12 × 4 = 48 variants')

const widgetLayer = (widgetId, size) => ({
  id: `atlas-${widgetId}-${size}`,
  kind: 'widget',
  rect: { x: 6, y: 12, w: 72, h: 40 },
  rotation: 0,
  scale: { x: 1, y: 1 },
  skew: { x: 0, y: 0 },
  opacity: 1,
  blend: 'normal',
  z: 40,
  anchor: { x: 'left', y: 'top' },
  constraints: {},
  props: { kind: 'widget', widgetId, size },
})

for (const variant of atlasVariants()) {
  const resolved = resolveWidgetRef(variant.id, variant.size)
  check(resolved.source === 'atlas' && resolved.doc.size === variant.size, `atlas ${variant.id} resolves at ${variant.size}${resolved.source === 'atlas' && resolved.doc.size === variant.size ? '' : `: ${resolved.source}/${resolved.doc.size}`}`)
  const doc = { ...layoutDefaults('cover'), screens: { ...layoutDefaults('cover').screens, home: { ...layoutDefaults('cover').screens.home, layers: [widgetLayer(variant.id, variant.size)] } } }
  check(validateLayout(doc).ok, `a ${variant.size} ${variant.id} layer validates`)
  const markup = renderToStaticMarkup(createElement(DocumentSurface, { doc, screen: 'home', surface: 'cover' }))
  check(
    markup.includes(`data-widget-doc="${variant.id}"`) && markup.includes(`data-widget-size="${variant.size}"`),
    `the ${variant.id} reference paints at ${variant.size}`,
  )
}

if (errors.length) {
  console.error(`widgets gate failed (${errors.length}):`)
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}
console.log(`OK: ${passes.length} checks — 12 atlas references × 4 size classes, mutation set, 4 pack manifests, 4 recipe documents, state and binding rendering`)
