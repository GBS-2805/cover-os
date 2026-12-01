#!/usr/bin/env bun
/**
 * Gate: the capability registry is complete enough to generate Studio and the
 * coverage harness. Contract-only: no validators are required at Phase 0.
 */
import { readFileSync } from 'node:fs'
import { CAPABILITIES, CAPABILITY_AREAS, SURFACE_REASONS } from '../src/os/capabilities.ts'
import { AWAITING_BINDING, AWAITING_REASONS, BINDINGS, NOT_IMPLEMENTED, SURFACE_BINDINGS } from '../src/os/bindings.ts'
import { starterCover } from '../src/os/cover/starter.ts'
import { setBlockPlugin, setCoverBgFill } from '../src/os/cover/editor.ts'
import { COVER_PLUGIN_BLOCKS } from '../src/os/cover/pluginBlock.ts'
import { DEFAULT_SETTINGS } from '../src/os/defaults.ts'
import { REVAMP_EDITIONS } from '../src/os/revamp/editions.ts'
import { defaultBackground } from '../src/os/schema/background.ts'
import { editionLook } from '../src/os/revamp/look.ts'
import { themeFromSettings } from '../src/os/theme/migrate.ts'

const errors = []
const scopes = new Set(['global', 'surface', 'screen', 'component', 'element'])
const types = new Set(['color', 'number', 'string', 'boolean', 'enum', 'asset', 'document', 'layer', 'action', 'font'])
const phases = new Set([0, 1, 2, 3, 4, 5, 6, 7])

const areaIds = new Set()
for (const area of CAPABILITY_AREAS) {
  if (areaIds.has(area.id)) errors.push(`duplicate area: ${area.id}`)
  areaIds.add(area.id)
  if (!Number.isInteger(area.phase) || !phases.has(area.phase)) errors.push(`area ${area.id} has an invalid phase`)
}

const ids = new Set()
for (const capability of CAPABILITIES) {
  if (ids.has(capability.id)) errors.push(`duplicate capability: ${capability.id}`)
  ids.add(capability.id)
  if (!areaIds.has(capability.area)) errors.push(`${capability.id} has unknown area ${capability.area}`)
  if (!scopes.has(capability.scope)) errors.push(`${capability.id} has invalid scope`)
  if (!types.has(capability.type)) errors.push(`${capability.id} has invalid type`)
  if (!Number.isInteger(capability.phase) || !phases.has(capability.phase)) errors.push(`${capability.id} has invalid phase`)
  if (!Number.isInteger(capability.validatorPhase) || !phases.has(capability.validatorPhase)) errors.push(`${capability.id} has invalid validator phase`)
  if (!capability.renderer || !capability.inspector || !capability.a11y) errors.push(`${capability.id} is missing a hook`)
}

for (const area of CAPABILITY_AREAS) {
  if (!CAPABILITIES.some((capability) => capability.area === area.id)) errors.push(`area ${area.id} has no capability`)
}

const documents = readFileSync(new URL('../src/os/contracts/documents.ts', import.meta.url), 'utf8')
for (const name of ['ThemeDoc', 'LayoutDoc', 'WidgetDoc', 'MotionDoc', 'PackManifest']) {
  if (!new RegExp(`export (interface|type) ${name}\\b`).test(documents)) errors.push(`documents.ts does not export ${name}`)
}

// P2: every row is bound, missing an implementation, or awaiting a binding — and
// the bound ones must actually run. The binding holds the function, not its name,
// so a moved export is a typecheck failure before this gate ever starts.
const renderers = new Set(CAPABILITIES.map((capability) => capability.renderer))
for (const [surface, table] of Object.entries(SURFACE_BINDINGS)) {
  for (const [id, binding] of Object.entries(table)) {
    const capability = CAPABILITIES.find((entry) => entry.id === id)
    if (!capability) errors.push(`${surface} binding names an unknown capability: ${id}`)
    if (!binding.document) errors.push(`${surface} ${id} binding has no document`)
    if (typeof binding.read !== 'function' || typeof binding.write !== 'function') errors.push(`${surface} ${id} is not a read/write pair`)
    if (capability && !capability.surfaces.includes(surface)) errors.push(`${id} has a ${surface} binding but its row does not declare ${surface}`)
    if (capability && NOT_IMPLEMENTED[capability.renderer]) errors.push(`${id} is bound but ${capability.renderer} is listed as not implemented`)
  }
}
for (const [renderer, reason] of Object.entries(NOT_IMPLEMENTED)) {
  if (!renderers.has(renderer)) errors.push(`not-implemented entry is not a renderer id: ${renderer}`)
  if (!String(reason ?? '').trim()) errors.push(`not-implemented entry ${renderer} has no reason`)
}

/*
 * The element scope's rules, proved on a sample whose document is a map of elements: a binding must change the
 * element it was given, leave every other element alone, and do nothing at all when it is given none. A dead
 * binding fails the first rule and a root-writing binding one of the others — a no-op round-trip cannot.
 */
const ELEMENT = { id: 'p9', type: 'text' }
const OTHER_ELEMENT = { id: 'p10', type: 'text' }
const elementSample = {
  scope: 'element',
  document: 'theme',
  read: (doc, element) => doc.elements[element?.id]?.size ?? 0,
  write: (doc, value, element) =>
    element && typeof value === 'number'
      ? { ...doc, elements: { ...doc.elements, [element.id]: { size: value } } }
      : doc,
}
const sampleDoc = { elements: { p9: { size: 12 }, p10: { size: 14 } } }

/**
 * Values are compared by what they say, not by where they live: a document row may copy on write, and forcing it to
 * hand back the same object would be a rule about JavaScript references rather than about the document it stores.
 */
function sameValue(a, b) {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) return a.length === b.length && a.every((entry, index) => sameValue(entry, b[index]))
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && sameValue(a[key], b[key]))
}
/* The comparison has to be able to fail, or a round-trip check proves nothing. */
if (sameValue({ v: 1, findings: [] }, { v: 1, findings: [{ piece: 'a', detail: '' }] })) {
  errors.push('the value comparison accepted two different documents')
}

/** The three element rules applied to one binding, returned rather than thrown so a bad binding can be proved bad. */
function elementRule(label, binding, doc, element, other, next) {
  const problems = []
  const written = binding.write(doc, next, element)
  if (!sameValue(binding.read(written, element), next)) problems.push(`${label} did not take the value it was given`)
  if (!sameValue(binding.read(written, other), binding.read(doc, other))) problems.push(`${label} changed an element it was not given`)
  if (binding.write(doc, next) !== doc) problems.push(`${label} wrote with no element given`)
  return problems
}

if ((elementSample.scope ?? 'surface') !== 'element') errors.push("element binding sample does not declare scope: 'element'")
for (const problem of elementRule('element binding sample', elementSample, sampleDoc, ELEMENT, OTHER_ELEMENT, 20)) errors.push(problem)

/* The rule has to be able to fail: a binding that writes nothing must be refused, or the three rules prove nothing. */
const deadSample = { scope: 'element', document: 'theme', read: (doc) => doc.elements.p9.size, write: (doc) => doc }
if (elementRule('dead sample', deadSample, sampleDoc, ELEMENT, OTHER_ELEMENT, 20).length === 0)
  errors.push('the element rules accepted a binding that writes nothing')

/** One read/write pair through a document, with the element the row addresses when it has one. */
function trip(label, binding, doc, element) {
  const value = binding.read(doc, element)
  const next = binding.write(doc, value, element)
  if (!next) errors.push(`${label} write returned nothing`)
  else if (!sameValue(binding.read(next, element), value)) errors.push(`${label} does not round-trip through its document`)
}

const samples = {
  theme: themeFromSettings(DEFAULT_SETTINGS),
  look: editionLook(REVAMP_EDITIONS[0]),
  background: defaultBackground(),
  /* A fill with a motion, so the three cover effect rows round-trip through something real rather than
     through an absent fill that would make every write a no-op. */
  /* A real face, so an element row has a piece to address: the starter carries `p9`, the word every element
     round-trip here uses. */
  /* `p1` also hosts a plugin block, so the plugin row has a piece that is not at its default to write and read. */
  cover: setBlockPlugin(setCoverBgFill(starterCover(), { kind: 'gradient', motion: 'drift', speed: 60 }), 'p1', COVER_PLUGIN_BLOCKS[0]),
}
/* Every surface's table, not just main's: a binding counts only if the round-trip ran on its own screen. */
for (const [surface, table] of Object.entries(SURFACE_BINDINGS)) {
  for (const [id, binding] of Object.entries(table)) {
    const capability = CAPABILITIES.find((entry) => entry.id === id)
    if (!capability) continue
    const doc = samples[binding.document]
    if (!doc) {
      errors.push(`${surface} ${id} has no sample document for ${binding.document}`)
      continue
    }
    /* A row's scope and its binding's scope are the same fact; a mismatch means one of them is lying. */
    const scope = binding.scope ?? 'surface'
    const expected = capability.scope === 'element' ? 'element' : 'surface'
    if (scope !== expected) errors.push(`${surface} ${id} is a ${capability.scope}-scope row but its binding is ${scope}-scope`)
    if (scope === 'element') {
      /* Called with no element it must do nothing, rather than edit the document root behind the editor's back. */
      if (binding.write(doc, binding.read(doc, ELEMENT)) !== doc)
        errors.push(`${surface} ${id} writes the document root with no element given`)
      trip(`${surface} ${id}`, binding, doc, ELEMENT)
      /* Every piece the sample carries, not only its text one: the row must keep the value it was given on the
         addressed piece, leave every other piece alone, and actually edit at least one of them. The last rule is
         what makes a narrowed row prove its own element — a binding that only writes text pieces cannot pass by
         round-tripping a photo's untouched default. */
      let edits = 0
      for (const element of doc.blocks) {
        const written = binding.write(doc, binding.read(doc, element), element)
        if (!sameValue(binding.read(written, element), binding.read(doc, element)))
          errors.push(`${surface} ${id} did not keep its value on ${element.id}`)
        for (const other of doc.blocks) {
          if (other.id !== element.id && !sameValue(binding.read(written, other), binding.read(doc, other)))
            errors.push(`${surface} ${id} changed ${other.id}, a piece it was not given`)
        }
        if (written !== doc) edits += 1
      }
      if (edits === 0) errors.push(`${surface} ${id} writes no piece the sample carries`)
    } else trip(`${surface} ${id}`, binding, doc)
  }
}

/*
 * A row's declared type is the shape of the value its control reads and writes. Every declared type has one shape, and
 * the string-encoded ones (color, enum, action, font, asset, layer) read and write strings, so a row that declares
 * `document` while its binding reads a tween string is refused here rather than shown in a control that cannot hold it.
 */
const VALUE_SHAPES = {
  number: 'number',
  boolean: 'boolean',
  string: 'string',
  color: 'string',
  enum: 'string',
  action: 'string',
  font: 'string',
  asset: 'string',
  layer: 'string',
  document: 'object',
}
for (const type of types) {
  if (!(type in VALUE_SHAPES)) errors.push(`the gate has no value shape for declared type ${type}`)
}
const shapeOf = (value) => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value)

/** What a row earns when its binding reads a shape its declared type cannot hold; undefined when the two agree. */
function declaredTypeProblem(surface, id, capability, binding, doc) {
  const element = capability.scope === 'element' ? doc.blocks?.[0] : undefined
  const shape = shapeOf(binding.read(doc, element))
  const expected = VALUE_SHAPES[capability.type]
  if (!expected || shape === expected) return undefined
  return `${surface} ${id} declares ${capability.type} but its binding reads a ${shape}`
}

for (const [surface, table] of Object.entries(SURFACE_BINDINGS)) {
  for (const [id, binding] of Object.entries(table)) {
    const capability = CAPABILITIES.find((entry) => entry.id === id)
    if (!capability) continue
    const problem = declaredTypeProblem(surface, id, capability, binding, samples[binding.document])
    if (problem) errors.push(problem)
  }
}

/*
 * The rule has to be able to fail, and only for the reason it names. A stand-in row declaring a document while its
 * binding reads a tween string must be refused, and the same row declaring a string must pass — so a rule that
 * accepted everything, or refused everything, fails here rather than certifying nothing.
 */
const stringReadingSample = { scope: 'surface', document: 'cover', read: () => '7000 ease-in-out', write: (doc) => doc }
const asDocument = { ...CAPABILITIES[0], type: 'document' }
const asString = { ...CAPABILITIES[0], type: 'string' }
if (!declaredTypeProblem('sample', 'sample.mismatch', asDocument, stringReadingSample, samples.cover))
  errors.push('the declared-type rule accepted a document row that reads a string')
if (declaredTypeProblem('sample', 'sample.match', asString, stringReadingSample, samples.cover))
  errors.push('the declared-type rule refused a string row that reads a string')

// Row-level surfaces: every row says which screens can carry it, and a row one
// screen cannot have must say why. Both directions are enforced, so a screen
// dropped from a row is a failure rather than a silence.
const SCREENS = ['cover', 'main']
const surfaceRows = { both: 0, cover: 0, main: 0 }
for (const capability of CAPABILITIES) {
  const declared = capability.surfaces ?? []
  if (declared.length === 0) {
    errors.push(`${capability.id} declares no surface`)
    continue
  }
  for (const surface of declared) {
    if (!SCREENS.includes(surface)) errors.push(`${capability.id} names an unknown surface: ${surface}`)
  }
  if (new Set(declared).size !== declared.length) errors.push(`${capability.id} repeats a surface`)
  if (declared.length === 1) {
    surfaceRows[declared[0]] += 1
    if (!String(SURFACE_REASONS[capability.id] ?? '').trim())
      errors.push(`${capability.id} is ${declared[0]}-only with no reason for the other screen`)
  } else {
    surfaceRows.both += 1
    if (SURFACE_REASONS[capability.id]) errors.push(`${capability.id} has a reason but both screens can carry it`)
  }
}
for (const id of Object.keys(SURFACE_REASONS)) {
  if (!CAPABILITIES.some((capability) => capability.id === id)) errors.push(`surface reason names an unknown capability: ${id}`)
}

const parity = { both: 0, cover: 0, main: 0, awaitingCover: 0, awaitingMain: 0 }
let openAwaiting = 0
for (const capability of CAPABILITIES) {
  const declared = capability.surfaces ?? []
  const bound = SCREENS.filter((surface) => Boolean(SURFACE_BINDINGS[surface][capability.id]))
  if (bound.length === 2) parity.both += 1
  else if (bound.length === 1) parity[bound[0]] += 1
  if (declared.includes('cover') && !bound.includes('cover')) parity.awaitingCover += 1
  if (declared.includes('main') && !bound.includes('main')) parity.awaitingMain += 1
  if (!bound.length && !NOT_IMPLEMENTED[capability.renderer] && !AWAITING_REASONS[capability.id]) openAwaiting += 1
}

/* A reason is a design statement with a trigger, not a binding: it may only name a row that is unbound on
   every screen, and every composition row must be bound or reasoned, so neither can be skipped quietly. */
for (const [id, reason] of Object.entries(AWAITING_REASONS)) {
  const capability = CAPABILITIES.find((entry) => entry.id === id)
  if (!capability) errors.push(`awaiting reason names an unknown capability: ${id}`)
  if (!String(reason ?? '').trim()) errors.push(`awaiting reason ${id} is empty`)
  if (SCREENS.some((surface) => SURFACE_BINDINGS[surface][id])) errors.push(`${id} has a reason but is bound`)
}
for (const capability of CAPABILITIES.filter((entry) => entry.area === 'composition')) {
  const bound = SCREENS.some((surface) => SURFACE_BINDINGS[surface][capability.id])
  if (!bound && !AWAITING_REASONS[capability.id]) errors.push(`${capability.id} is unbound with no written reason`)
}

/* 1 December: 19 element rows narrowed to the cover by route 2 of the parity design, which is why `bothRows`
   falls by 19 and `coverRows` rises by the same — a recorded decision, not a drifting guard. 2 December: the two
   authoring rows (`referenceOverlay`, `multiSelect`) bound on the cover raised its bound floor 14 → 16, and the
   three expensive rows (`authoring.critique`, `a11y.contrast`, `plugins.block`) raise it 16 → 19. */
const PARITY_FLOOR = { bothRows: 71, coverRows: 21, mainRows: 5, boundBoth: 7, boundCover: 19, boundMain: 2, maxOpenAwaiting: 64 }
if (surfaceRows.both < PARITY_FLOOR.bothRows) errors.push(`both-screen rows fell to ${surfaceRows.both} (floor ${PARITY_FLOOR.bothRows})`)
if (surfaceRows.cover < PARITY_FLOOR.coverRows) errors.push(`cover-only rows fell to ${surfaceRows.cover} (floor ${PARITY_FLOOR.coverRows})`)
if (surfaceRows.main < PARITY_FLOOR.mainRows) errors.push(`main-only rows fell to ${surfaceRows.main} (floor ${PARITY_FLOOR.mainRows})`)
if (parity.both < PARITY_FLOOR.boundBoth) errors.push(`rows bound on both screens fell to ${parity.both} (floor ${PARITY_FLOOR.boundBoth})`)
if (parity.cover < PARITY_FLOOR.boundCover) errors.push(`rows bound on the cover fell to ${parity.cover} (floor ${PARITY_FLOOR.boundCover})`)
if (parity.main < PARITY_FLOOR.boundMain) errors.push(`rows bound on main fell to ${parity.main} (floor ${PARITY_FLOOR.boundMain})`)
if (openAwaiting > PARITY_FLOOR.maxOpenAwaiting) errors.push(`unreasoned awaiting rows rose to ${openAwaiting} (ceiling ${PARITY_FLOOR.maxOpenAwaiting})`)

const buckets = { bound: 0, missing: 0, awaiting: 0, reasoned: 0 }
const perArea = new Map(CAPABILITY_AREAS.map((area) => [area.id, { rows: 0, bound: 0, missing: 0, awaiting: 0 }]))
for (const capability of CAPABILITIES) {
  const boundAnywhere = SCREENS.some((surface) => SURFACE_BINDINGS[surface][capability.id])
  const bucket = boundAnywhere
    ? 'bound'
    : NOT_IMPLEMENTED[capability.renderer]
      ? 'missing'
      : AWAITING_REASONS[capability.id]
        ? 'reasoned'
        : 'awaiting'
  buckets[bucket] += 1
  const row = perArea.get(capability.area)
  if (row) {
    row.rows += 1
    row[bucket] += 1
  }
}
if (buckets.bound + buckets.missing + buckets.awaiting + buckets.reasoned !== CAPABILITIES.length) {
  errors.push('a capability fell outside the bound / missing / awaiting / reasoned buckets')
}

if (errors.length) {
  console.error('capability coverage failed:')
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}

const width = Math.max(...[...perArea.keys()].map((id) => id.length))
for (const [id, row] of perArea) {
  console.log(
    `${id.padEnd(width)}  ${String(row.rows).padStart(2)} rows · ${row.bound} bound · ${row.missing} missing · ${row.awaiting} awaiting`,
  )
}
console.log('')
console.log(`surfaces: both ${surfaceRows.both} · cover ${surfaceRows.cover} · main ${surfaceRows.main}`)
console.log(
  `parity: both ${parity.both} · main ${parity.main} · cover ${parity.cover} · awaiting cover ${parity.awaitingCover} · main ${parity.awaitingMain}`,
)
console.log(`awaiting: open ${buckets.awaiting} · reasoned ${buckets.reasoned}`)
console.log(`awaiting = ${AWAITING_BINDING}`)
console.log(
  `OK: ${CAPABILITY_AREAS.length} areas, ${CAPABILITIES.length} capabilities, ${buckets.bound} bound, ${buckets.missing} rows with no implementation, ${buckets.awaiting} awaiting a binding, ${buckets.reasoned} reasoned`,
)
