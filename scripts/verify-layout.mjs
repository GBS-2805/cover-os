#!/usr/bin/env bun
/**
 * Gate: the LayoutDoc v2 schema, node identity and the document store.
 *
 * Proves five things a layout phase can silently break:
 *   1. defaults are complete and valid for both surfaces;
 *   2. every fixture validates, and every node id addresses its own screen;
 *   3. the validator rejects each mutation the fixture set marks invalid,
 *      naming the path;
 *   4. the store writes atomically, keeps a last-good copy, recovers from a
 *      corrupt main value, and passes a newer envelope through untouched;
 *   5. an invalid write is refused without touching the stored document.
 */
import { isNodeId, makeNodeId, parseNodeId } from '../src/os/contracts/documents.ts'
import { LAYOUT_LIMITS, layoutDefaults, layoutNodeIds, validateLayout } from '../src/os/schema/layout.ts'
import { themeDefaults, validateTheme } from '../src/os/schema/theme.ts'
import { LAYOUT_FIXTURES, FIXTURE_SUMMARY } from '../src/os/fixtures/documents/index.ts'
import {
  ENVELOPE_VERSION,
  GOOD_SUFFIX,
  TEMP_SUFFIX,
  memoryDriver,
  readDocument,
  writeDocument,
} from '../src/os/persist/documentStore.ts'
import { documentKey } from '../src/os/contracts/persist.ts'
import { countRenderNodes, layoutScreenNode } from '../src/os/layout/render.ts'
import { layoutDocumentStatus } from '../src/os/layout/status.ts'
import { clampRect, createStack, layerFor, MIN_LAYER, moveLayer, reorderStack, resizeLayer, SAFE_AREA, setStackState, stackChildren, stacks, unstack } from '../src/os/layout/editor.ts'
import { DocumentSurface } from '../src/os/layout/DocumentSurface.tsx'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { isAtlasWidget, resolveWidgetRef } from '../src/os/layout/atlas.ts'
import { composeEntry, registerCompositionRenderer, registerSurfacePainter, writeComposeFlag } from '../src/os/compose.ts'
import { readFileSync } from 'node:fs'

const errors = []
const passes = []
const check = (ok, message) => (ok ? passes.push(message) : errors.push(message))
const rejects = (doc, path, label) => {
  const result = validateLayout(doc)
  check(!result.ok && result.errors.some((error) => error.includes(path)), `rejects ${label} (${path})`)
}

/* 1. Defaults */
for (const surface of ['cover', 'main']) {
  const doc = layoutDefaults(surface)
  const result = validateLayout(doc)
  check(result.ok, `defaults for ${surface} validate${result.ok ? '' : `: ${result.errors[0]}`}`)
  check(doc.v === 2 && doc.surface === surface, `${surface} defaults carry v2 and their surface`)
}

/* 2. Fixtures and node identity */
const asymmetric = LAYOUT_FIXTURES.asymmetric
const stress = LAYOUT_FIXTURES['stress-16x32']
check(validateLayout(asymmetric).ok, 'asymmetric fixture validates')
check(validateLayout(stress).ok, '16x32 stress fixture validates')
check(FIXTURE_SUMMARY.layouts === 2 && FIXTURE_SUMMARY.widgets === 12 && FIXTURE_SUMMARY.packs === 4, 'fixture corpus is complete (2 layouts, 12 widgets, 4 packs)')

const ids = layoutNodeIds(asymmetric)
check(ids.length >= 6, `asymmetric fixture addresses ${ids.length} layers by node id`)
check(new Set(ids.map((entry) => entry.id)).size === ids.length, 'node ids are unique')
check(ids.every((entry) => isNodeId(entry.id) && parseNodeId(entry.id).screen === entry.screen), 'every node id parses back to its own screen')
check(ids.every((entry) => entry.id.startsWith(`${entry.screen}/`)), 'node id prefix matches the screen that holds the layer')
check(makeNodeId('home', 'hero/title') === 'home/hero/title', 'makeNodeId composes screen/path')
check(!isNodeId('nope/hero') && !isNodeId('home/') && !isNodeId('home/Hero Cap'), 'isNodeId rejects an unknown screen and a malformed path')

/* A corrupt fixture must fail here with the validator's reasons, not fall
   through into the store section and crash on a missing value. */
if (errors.length) {
  console.error(`layout gate failed (${errors.length}) at the fixture layer:`)
  for (const error of errors) console.error(`  ✗ ${error}`)
  for (const fixture of [asymmetric, stress]) {
    const result = validateLayout(fixture)
    for (const detail of result.errors.slice(0, 5)) console.error(`    ${detail}`)
  }
  process.exit(1)
}

/* 3. Mutation set: each must be rejected by name */
const mutate = () => structuredClone(asymmetric)
let doc = mutate()
doc.grid.cols = 0
rejects(doc, 'grid.cols', 'zero grid columns')

doc = mutate()
doc.grid.rows = 33
rejects(doc, 'grid.rows', '33 grid rows')

doc = mutate()
doc.safeArea.top = 97
rejects(doc, 'safeArea.top', 'a safe-area inset over the limit')

doc = mutate()
doc.screens.home.layers[0].rect.w = 0
rejects(doc, 'screens.home.layers[0].rect.w', 'a zero-width layer')

doc = mutate()
doc.screens.home.layers[0].kind = 'hologram'
rejects(doc, 'screens.home.layers[0].kind', 'an unknown layer kind')

doc = mutate()
doc.screens.home.layers[1].id = doc.screens.home.layers[0].id
rejects(doc, 'screens.home.layers[1].id', 'a duplicate layer id')

doc = mutate()
doc.screens.home.layers[0].nodeId = 'nowhere/hero'
rejects(doc, 'screens.home.layers[0].nodeId', 'a node id on an unknown screen')

doc = mutate()
doc.screens.home.layers[0].opacity = 2
rejects(doc, 'screens.home.layers[0].opacity', 'opacity above one')

doc = mutate()
doc.screens.home.layers = Array.from({ length: LAYOUT_LIMITS.layers.max + 1 }, (_, i) => ({
  ...asymmetric.screens.home.layers[0],
  id: `layer-${i}`,
  nodeId: undefined,
}))
rejects(doc, 'screens.home.layers', 'more layers than the limit')

doc = mutate()
doc.screens.home.layers[0].props.kind = 'dock'
rejects(doc, 'screens.home.layers[0].props.kind', 'props whose kind disagrees with the layer')

doc = mutate()
delete doc.screens.lock
rejects(doc, 'screens.lock', 'a missing screen')

/* 4. Store: atomic write, last-good, recovery, newer pass-through */
const driver = memoryDriver()
const key = documentKey('cover', 'layout')
const options = { kind: 'layout', surface: 'cover', driver, validate: validateLayout }
const written = writeDocument(options, asymmetric)
check(written.ok, 'a valid layout is written')
check(driver.get(`${key}${TEMP_SUFFIX}`) === null, 'the temporary key is removed after promotion')
check(driver.get(`${key}${GOOD_SUFFIX}`) !== null, 'a last-good copy is kept')
const readBack = readDocument(options)
check(readBack.source === 'stored' && validateLayout(readBack.doc).ok, 'the stored document reads back')
check(driver.snapshot()[key]?.includes(`"v":${ENVELOPE_VERSION}`) === true, 'the stored value is a versioned envelope')

driver.set(key, '{ this is not json')
const corrupted = readDocument(options)
check(corrupted.source === 'last-good', 'a corrupt main value recovers from last good')
check(corrupted.problems.some((problem) => problem.includes('last good copy')), 'the recovery is reported, not hidden')

driver.set(key, JSON.stringify({ v: ENVELOPE_VERSION + 5, kind: 'layout', surface: 'cover', updatedAt: new Date().toISOString(), doc: { future: true } }))
const newer = readDocument(options)
check(newer.source === 'newer' && newer.envelope === ENVELOPE_VERSION + 5, 'a newer envelope is passed through untouched')
check(driver.snapshot()[key].includes('"future":true'), 'reading a newer document does not rewrite it')

const before = driver.get(key)
const refused = writeDocument(options, { v: 2, surface: 'cover', screens: {} })
check(!refused.ok && refused.errors.length > 0, 'an invalid document is refused')
check(driver.get(key) === before, 'a refused write leaves the stored document unchanged')

/* 5. L1 renderer: a document composes to a stable tree */
const tree = layoutScreenNode(asymmetric, 'home')
check(tree.kind === 'group' && tree.children.length === 6, `the asymmetric home composes to 6 layers (${tree.children.length})`)
check(tree.children[0].kind === 'text' && tree.children[0].text === 'Lumen', 'the first painted layer is the masthead text')
check(countRenderNodes(tree) === 7, 'the tree counts one group plus six layer nodes')
check(layoutScreenNode(asymmetric, 'shade').children.length === 0, 'an empty screen composes to an empty group')
check(layoutScreenNode(stress, 'home').children.length === 12, 'the 16x32 stress document composes all twelve tiles')

/* 6. The Diagnostics line is asserted, not eyeballed */
const uiDriver = memoryDriver()
const first = layoutDocumentStatus('cover', uiDriver)
check(first.source === 'seeded', 'the first diagnostics read seeds the document')
check(first.line === 'Layout document v2 · 3 home layers · seeded', `the seeded line is exact (${first.line})`)
check(first.nodes === 4, `the seeded document composes 4 nodes (${first.nodes})`)
const second = layoutDocumentStatus('cover', uiDriver)
check(second.source === 'stored', 'the second diagnostics read reports stored')
check(second.line === 'Layout document v2 · 3 home layers · stored', `the stored line is exact (${second.line})`)
check(uiDriver.get(documentKey('cover', 'layout'))?.includes('"v":1') === true, 'the diagnostics seed writes a versioned envelope')

/* The inner display seeds and writes its own key, never the cover's. */
const mainDriver = memoryDriver()
const mainStatus = layoutDocumentStatus('main', mainDriver)
check(mainStatus.source === 'seeded' && mainStatus.doc?.surface === 'main', 'the inner display seeds a document for its own surface')
check(mainDriver.get(documentKey('main', 'layout'))?.includes('"surface":"main"') === true, 'the inner display writes the main layout key')
check(mainDriver.get(documentKey('cover', 'layout')) === null, 'seeding the inner layout never writes the cover key')

/* A cover-seeded document under the main key is not main's document. */
const mixedDriver = memoryDriver()
writeDocument({ kind: 'layout', surface: 'main', driver: mixedDriver, validate: validateLayout }, layoutDefaults('cover'))
const mixed = layoutDocumentStatus('main', mixedDriver)
check(mixed.source === 'seeded' && mixed.doc?.surface === 'main', 'a document written for the other surface is reseeded, not painted')

uiDriver.set(documentKey('cover', 'layout'), 'not json at all')
const recovered = layoutDocumentStatus('cover', uiDriver)
check(recovered.source === 'last-good' && recovered.doc !== null, 'a corrupt layout still renders from the last good copy')
check(recovered.line.endsWith('last-good'), `the diagnostics line names the recovery (${recovered.line})`)

/* 7. L1 canvas editing: drag/resize survive a write-then-read */
const editDriver = memoryDriver()
const editOptions = { kind: 'layout', surface: 'cover', driver: editDriver, validate: validateLayout }
const base = layoutDefaults('cover')
check(writeDocument(editOptions, base).ok, 'the editable base layout is stored')
const targetId = base.screens.home.layers[0].nodeId ?? base.screens.home.layers[0].id
const baseRect = layerFor(base, 'home', targetId).rect
const dragged = moveLayer(base, 'home', targetId, 7, 5)
const draggedRect = layerFor(dragged, 'home', targetId).rect
check(draggedRect.x === clampRect({ ...baseRect, x: baseRect.x + 7, y: baseRect.y + 5 }).x, 'a drag moves the layer by the pointer delta')
check(writeDocument(editOptions, dragged).ok, 'the dragged document is accepted by the validator')
const reloaded = readDocument(editOptions)
check(reloaded.doc !== null && layerFor(reloaded.doc, 'home', targetId).rect.x === draggedRect.x, 'a moved layer survives a reload through the store')
check(reloaded.source === 'stored', 'the reload reads the promoted document, not the last-good copy')
const resized = resizeLayer(reloaded.doc, 'home', targetId, -500, -500)
const resizedRect = layerFor(resized, 'home', targetId).rect
check(resizedRect.w === MIN_LAYER.w && resizedRect.h === MIN_LAYER.h, 'a resize clamps at the minimum layer size')
const shoved = moveLayer(base, 'home', targetId, -500, -500)
const shovedRect = layerFor(shoved, 'home', targetId).rect
check(shovedRect.x >= SAFE_AREA.left && shovedRect.y >= SAFE_AREA.top, 'a drag cannot push a layer out of the safe area')
let unknownLayer = ''
try {
  moveLayer(base, 'home', 'home/nope', 1, 1)
} catch (error) {
  unknownLayer = String(error.message)
}
check(unknownLayer.includes('no layer home/nope'), 'editing an unknown node names it instead of throwing silently')
check(base.screens.home.layers[0].rect.x === baseRect.x, 'editing never mutates the stored document in place')

/* 8. Widget atlas resolution, fallback only for unknown ids */
check(isAtlasWidget('weather') && !isAtlasWidget('hologram-widget'), 'the atlas knows the corpus ids and not invented ones')
const atlasWidget = resolveWidgetRef('weather')
check(atlasWidget.source === 'atlas' && atlasWidget.doc.recipe === 'metric' && atlasWidget.doc.name === 'Weather', 'an atlas id resolves its reference, recipe and name')
const unknownWidget = resolveWidgetRef('hologram-widget')
check(unknownWidget.source === 'defaults' && unknownWidget.doc.id === 'hologram-widget', 'an unknown widget id falls back to validated defaults')
const widgetLayers = asymmetric.screens.home.layers.filter((layer) => layer.props.kind === 'widget')
const composedWidget = layoutScreenNode(asymmetric, 'home').children.find((node) => node.kind === 'widget')
check(widgetLayers.length > 0 && composedWidget !== undefined && isAtlasWidget(composedWidget.widget.id), 'a widget layer composes through the atlas')

/* 9. Home/Lock choose the document when their flag is on */
const store = new Map()
globalThis.window = {
  /* `composeEntry` reads the shell's explicit rollback from the URL, so the
     stub starts without it and each alias case sets it deliberately. */
  location: { search: '' },
  localStorage: {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  },
}
registerCompositionRenderer('layout-document', { surfaces: ['main'], render: (layout, screen) => layoutScreenNode(layout, screen) })
writeComposeFlag('cover', false)
const legacyEntry = composeEntry('cover')
check(legacyEntry.path === 'legacy' && legacyEntry.status === 'legacy', 'flag off keeps the legacy surface')
writeComposeFlag('cover', true)
const unclaimedCover = composeEntry('cover')
check(
  unclaimedCover.path === 'compose' && unclaimedCover.status === 'fallback' && unclaimedCover.renderer === null,
  `a renderer that paints only the inner display never claims the cover (${unclaimedCover.reason})`,
)
registerSurfacePainter('cover', 'cover-face')
const composedEntry = composeEntry('cover')
check(composedEntry.path === 'compose' && composedEntry.status === 'rendered' && composedEntry.renderer === 'cover-face', 'flag on resolves the cover to the face that paints it')
writeComposeFlag('main', true)
const mainEntry = composeEntry('main')
check(mainEntry.status === 'rendered' && mainEntry.renderer === 'layout-document', 'the inner display resolves to the layout renderer')
check(composeEntry('main').surface === 'main' && composeEntry('cover').surface === 'cover', 'the two surfaces read their own flags')

globalThis.window.location.search = '?legacy=1'
const aliasCover = composeEntry('cover')
check(
  aliasCover.status === 'rendered' && aliasCover.renderer === 'layout-document',
  `?legacy=1 credits the legacy screen's renderer, not the unmounted face (${aliasCover.renderer})`,
)
check(
  aliasCover.reason.includes('?legacy=1') && aliasCover.reason.includes('cover-face is not mounted'),
  `the cover row says the face is not mounted on the alias (${aliasCover.reason})`,
)
globalThis.window.location.search = ''
check(composeEntry('cover').renderer === 'cover-face', 'without the alias the cover row names the face again')

writeComposeFlag('cover', false)
writeComposeFlag('main', false)
delete globalThis.window

/* The shell imports both registrations and the editor writes the surface it is on. */
const coverRegisterSource = readFileSync(new URL('../src/os/cover/register.ts', import.meta.url), 'utf8')
const osRootSource = readFileSync(new URL('../src/os/OsRoot.tsx', import.meta.url), 'utf8')
const canvasSource = readFileSync(new URL('../src/os/layout/CanvasEditor.tsx', import.meta.url), 'utf8')
const documentSurfaceSource = readFileSync(new URL('../src/os/layout/DocumentSurface.tsx', import.meta.url), 'utf8')
const platformCheckSource = readFileSync(new URL('../src/os/components/PlatformCheck.tsx', import.meta.url), 'utf8')
check(coverRegisterSource.includes("registerSurfacePainter('cover', COVER_FACE_PAINTER_ID)"), 'the cover face declares itself the cover surface painter')
check(osRootSource.includes("import './cover/register'"), 'the shell imports the cover painter registration')
check(
  /mode !== 'face' && mode !== 'editor' && <PunchHoles \/>/.test(osRootSource),
  'the shell punch is not drawn over the face or its editor, which carry their own camera cutout',
)
check(!/surface:\s*'cover'/.test(canvasSource), 'the canvas editor writes the surface it was opened on, not the cover')
check(canvasSource.includes('layoutDocumentStatus(surface)'), 'the canvas editor reads the document for its own surface')
check(
  platformCheckSource.includes('layoutDocumentStatus(surface)') && !/layoutDocumentStatus\(\s*\)/.test(platformCheckSource),
  'the diagnostics panel reads the layout document for the surface it is showing, not the cover',
)
check(
  documentSurfaceSource.includes('surface: Surface }') && !/surface = 'cover'/.test(documentSurfaceSource),
  'DocumentSurface requires its surface instead of defaulting to the cover',
)

/* 10. LayoutApp routes Edit layout into the canvas, not a second editor */
const layoutAppSource = readFileSync(new URL('../src/os/apps/LayoutApp.tsx', import.meta.url), 'utf8')
check(layoutAppSource.includes('data-edit-layout') && layoutAppSource.includes('<CanvasEditor'), 'LayoutApp exposes an Edit layout entry that mounts the canvas editor')
check(layoutAppSource.includes('onClick={() => setCanvasOpen(true)}'), 'the Edit layout entry actually opens the canvas')
check(!/layout-stack|data-catalog-widget|layout-move-up|layout-remove/.test(layoutAppSource), 'LayoutApp keeps no parallel widget-stack editor')
check(!/homeWidgets|set\('homeWidgets'|layoutLockWidgets/.test(layoutAppSource), 'LayoutApp no longer edits widget stacks')
check(layoutAppSource.includes('<CanvasEditor'), 'the canvas editor is the only editor LayoutApp mounts')

/* 11. L2 stacks: create, nest, reorder, focus/pin/lock, unstack — persisted and painted */
const stackDriver = memoryDriver()
const stackOptions = { kind: 'layout', surface: 'cover', driver: stackDriver, validate: validateLayout }
const plain = layoutDefaults('cover')
const plainIds = plain.screens.home.layers.map((layer) => layer.nodeId ?? layer.id)
let stacked = createStack(plain, 'home', 'stack-one', [plainIds[0], plainIds[1]], { label: 'Top pair' })
check(stacks(stacked, 'home').length === 1, 'a stack container layer is created')
check(JSON.stringify(stackChildren(stacked, 'home', 'stack-one').map((layer) => layer.nodeId ?? layer.id)) === JSON.stringify([plainIds[0], plainIds[1]]), 'the stack owns its children in order')
check(stackChildren(stacked, 'home', 'stack-one').every((layer) => layer.groupId === 'stack-one'), 'children carry the container groupId')

stacked = createStack(stacked, 'home', 'stack-outer', ['stack-one', plainIds[2]], { label: 'Nested' })
check(stacks(stacked, 'home').length === 2, 'a stack can nest inside another stack')
stacked = setStackState(stacked, 'home', 'stack-one', { focus: plainIds[1], pinned: true, locked: true })
const stackWrite = writeDocument(stackOptions, stacked)
check(stackWrite.ok, `the stacked document validates and persists${stackWrite.ok ? '' : `: ${stackWrite.errors[0]}`}`)
const stackedBack = readDocument(stackOptions)
const one = stacks(stackedBack.doc, 'home').find((layer) => layer.id === 'stack-one')
check(one?.props.kind === 'stack' && one.props.focus === plainIds[1] && one.props.pinned === true && one.props.locked === true, 'focus, pin and lock survive the store round trip')

/* A broken stack model must be reported here, not thrown out of reorderStack. */
if (errors.length) {
  console.error(`layout gate failed (${errors.length}):`)
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}

const reordered = reorderStack(stackedBack.doc, 'home', 'stack-one', [plainIds[1], plainIds[0]])
check(JSON.stringify(stackChildren(reordered, 'home', 'stack-one').map((layer) => layer.nodeId ?? layer.id)) === JSON.stringify([plainIds[1], plainIds[0]]), 'reordering the stack rewrites the children z order')

let stackMarkup = renderToStaticMarkup(createElement(DocumentSurface, { doc: reordered, screen: 'home', surface: 'cover' }))
check(stackMarkup.includes('data-stack="stack-outer"') && stackMarkup.includes('data-stack="stack-one"'), 'the nested stack paints both containers')
check(stackMarkup.includes(`data-stack-focus="${plainIds[1]}"`) && stackMarkup.includes('data-stack-pinned="true"') && stackMarkup.includes('data-stack-locked="true"'), 'the painted stack carries focus, pin and lock')
check(stackMarkup.indexOf('data-stack="stack-outer"') < stackMarkup.indexOf('data-stack="stack-one"'), 'the nested stack is painted inside its parent')
check((stackMarkup.match(/>Apps</g) ?? []).length === 1, 'a stacked child is painted once, not twice')

const unstacked = unstack(reordered, 'home', 'stack-one')
const unstackedMarkup = renderToStaticMarkup(createElement(DocumentSurface, { doc: unstacked, screen: 'home', surface: 'cover' }))
check(stacks(unstacked, 'home').length === 1, 'unstack removes the container')
check(!unstackedMarkup.includes('data-stack="stack-one"') && (unstackedMarkup.match(/>Apps</g) ?? []).length === 1, 'unstacked children stay painted without a container')

/* 12. Plugin layers render through the permission-gated host */
const pluginLayer = (pluginId, id) => ({
  id,
  kind: 'plugin',
  rect: { x: 8, y: 80, w: 60, h: 10 },
  rotation: 0,
  scale: { x: 1, y: 1 },
  skew: { x: 0, y: 0 },
  opacity: 1,
  blend: 'normal',
  z: 90,
  anchor: { x: 'left', y: 'top' },
  constraints: {},
  props: { kind: 'plugin', pluginId, entry: 'main', props: { data: true }, fallback: 'Plugin refused' },
})
const pluginDoc = {
  ...plain,
  screens: { ...plain.screens, home: { ...plain.screens.home, layers: [...plain.screens.home.layers, pluginLayer('lumen.weather', 'plugin-weather'), pluginLayer('lumen.clock', 'plugin-clock')] } },
}
const pluginMarkup = renderToStaticMarkup(createElement(DocumentSurface, { doc: pluginDoc, screen: 'home', surface: 'cover' }))
check(pluginMarkup.includes('data-plugin-rendered="lumen.weather"') && pluginMarkup.includes('18°'), 'a plugin layer with host-data paints its data')
check(pluginMarkup.includes('data-plugin-refusal="permission-denied: host-data"'), 'a plugin layer without host-data paints the refusal')

/* 13. Theme documents ride the same path */
const memory = memoryDriver()
const themeOptions = { kind: 'theme', surface: 'main', driver: memory, validate: validateTheme }
const theme = themeDefaults('dark')
check(writeDocument(themeOptions, theme).ok, 'the same store accepts a theme document')
check(readDocument(themeOptions).doc?.v === 2, 'the theme document reads back through the same envelope')

if (errors.length) {
  console.error(`layout gate failed (${errors.length}):`)
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}
console.log(`OK: ${passes.length} checks — defaults, fixtures, ${ids.length} node ids, mutation set, store recovery, newer pass-through`)
