#!/usr/bin/env bun
/**
 * Gate: the Cover OS port's numbers and its storage rule.
 *
 * The port replaces the shell with a face whose geometry the prototype pins, and
 * whose saved document moves from the prototype's key to the repo's. Both are the
 * kind of thing that drifts silently — a rounded cell size, a lens moved two
 * pixels, a second read of the legacy key — so they are asserted here rather than
 * trusted to review.
 *
 * What this proves:
 *   1. the cell is derived from the 876 × 764 grid, and the grid lands on 912/800;
 *   2. the dock clears the lens box at x 500, and the lenses are where the phone has them;
 *   3. no grid cell can touch a lens, so the invariant holds before placement runs;
 *   4. the cover tokens are the prototype's values, emitted as `--cover-*`;
 *   5. the v7 export has the nesting `save()` writes, and only that nesting migrates;
 *   6. `lumen.cover.v1` is the repo's only cover key, and `coveros.editor.v7` is read-only;
 *   7. the real export migrates once — blocks, background and dock — the legacy value is
 *      byte-identical afterwards, a second boot does not read it again, and a bad v7
 *      leaves it untouched;
 *   8. `CoverFace` paints that document: the background, one tile per block, the four
 *      dock slots and the two lenses, with the fonts and inks the bundle already has;
 *   9. `props` is a paint-data carrier: a v1 document upgrades in memory without being
 *      rewritten, a v2 block requires it, oversized or non-JSON props are refused, and
 *      the v7 import carries only the allowlisted field per type;
 *  10. the face composes to nodes: every block's node rect is its `blockRect` over `FACE`,
 *      the type table decides the kind, and the ring/dots variants paint through `paintNode`;
 *  11. `style.paint` is migrated and painted: a rect's fill, a text's ink, the ring's arc, with an
 *      unpainted rect transparent instead of `currentColor`;
 *  12. text paints at the piece's own size and weight, and an assetless image paints the bundled photo;
 *  13. a piece's `style.radius`/`style.opacity` and a text `va` are carried and painted — Ink's 34 px block
 *      corner, the piece's own corner, its alpha, the edge a line sits on, and the ring's faint track;
 *  14. the cell editor moves and resizes blocks by whole cells, clamps to the grid, writes `lumen.cover.v1`
 *      only, and reads back the cell a drag landed on;
 *  15. the cell editor's dock adds a piece of the picked type — the library's own sizes, props and fills,
 *      each of which paints and validates — at the first clear slot, and removes the selected block,
 *      through the same store, with the dock row and `lumen.layout.v1` untouched;
 *  16. the library is the painter's only source of a type's defaults, so the two cannot drift;
 *  17. the cover paints the face with no flag, and `?legacy=1` still reaches the old launcher;
 *  18. a fresh profile opens the starter, its dock opens real apps, the launcher and its editor are
 *      separate surfaces, the shelf adds a previewed type, a block links to an app, and an app opened
 *      from the cover has a visible way back;
 *  19. every edit is one undo step and can be redone, with the branches an undo abandons dropped and the
 *      stack bounded.
 */
import { existsSync, readFileSync } from 'node:fs'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { COVER_IMAGE_IDS } from '../src/os/cover/assets.ts'
import { surfaceMode } from '../src/os/compose.ts'
import { DOCUMENT_KEYS } from '../src/os/contracts/persist.ts'
import { memoryDriver } from '../src/os/persist/documentStore.ts'
import {
  CAMERA,
  DOCK,
  DOCK_SLOTS,
  FACE,
  GRID,
  blockRect,
  bottomInset,
  cellAt,
  cellRect,
  cellSize,
  clearCamera,
  dockPanelHeight,
  dockPanelTop,
  dockRowsFilled,
  dockSlotHeight,
  dockSlotRect,
  dockSlotWidth,
  fitScale,
  gridInset,
  gridSpan,
  touchesCamera,
} from '../src/os/cover/geometry.ts'
import {
  COVER_BLOCK_RADIUS,
  COVER_COLOURS,
  COVER_FONTS,
  COVER_RADII,
  coverCssVariables,
  coverFaceInk,
  coverQuiet,
} from '../src/os/cover/tokens.ts'
import { CoverFace } from '../src/os/cover/Face.tsx'
import { CoverLauncher } from '../src/os/cover/Launcher.tsx'
import { CoverAppBack } from '../src/os/cover/AppBack.tsx'
import { EditPanel, FacePanel, Studio } from '../src/os/cover/Studio.tsx'
import { EMPTY_FACE_STATE, applyCoverAct, initialFaceState, resolveFace, withHidden } from '../src/os/cover/actions.ts'
import { evaluateRules, ruleMatches, ruleSentence, ruleValue } from '../src/os/cover/rules.ts'
import {
  addRule,
  nextRuleId,
  removeRule,
  setBlockAct,
  setBlockMotion,
  setBlockMotionSpec,
  setBlockPlugin,
  setCoverCritique,
  setMotionSpeed,
} from '../src/os/cover/editor.ts'
import { critiqueCover, isCoverCritique } from '../src/os/cover/critique.ts'
import { COVER_PLUGIN_BLOCKS, isCoverPluginBlock } from '../src/os/cover/pluginBlock.ts'
import {
  COVER_ACT_EFFECTS,
  COVER_ACT_NAMES,
  COVER_ACT_TARGET,
  COVER_GESTURES,
  COVER_MOTION_DUR,
  COVER_MOTION_SPEED,
  COVER_MOTIONS,
  COVER_RULE_MAX,
  COVER_RULE_OPS,
  COVER_RULE_SOURCES,
  isCoverAct,
  isCoverMotion,
  isCoverRule,
} from '../src/os/cover/storage.ts'
import {
  addBlock,
  bindBlock,
  linkBlock,
  moveBlock,
  removeBlock,
  resizeBlock,
  setBlockPaint,
  setBlockProp,
  setBlockStyle,
  setCoverBg,
  setCoverBgFill,
  setCoverEffectBudget,
  setCoverFrameBudget,
  setCoverTargets,
  setCoverTextArt,
  setCoverTheme,
  setDockSlot,
  setFullAt,
  spareCell,
} from '../src/os/cover/editor.ts'
import {
  COVER_SOURCES,
  coverLive,
  fullAtFor,
  isCoverSourceId,
  livePercent,
  liveText,
  sourceById,
  sourcesFor,
} from '../src/os/cover/live.ts'
import { EMPTY_HISTORY, HISTORY_LIMIT, remember, redo, undo } from '../src/os/cover/history.ts'
import { ADD_TILES, addTile, shufflePaint } from '../src/os/cover/pieces.ts'
import { acceptanceFaces } from '../src/os/cover/fixtures/acceptance.ts'
import { resolveCoverApp } from '../src/os/cover/apps.ts'
import { STARTER_DOCK, starterCover } from '../src/os/cover/starter.ts'
import { BLOCK_LIBRARY, COVER_TEXT_MAX, RING_THICKNESS, TEXT_METRICS, blockTemplate } from '../src/os/cover/library.ts'
import { COVER_IMAGE_FALLBACK, coverImageUrl } from '../src/os/cover/assets.ts'
import {
  coverBlockNode,
  coverFaceColourAt,
  coverFaceFill,
  coverFaceStops,
  coverFaceTheme,
  coverThermalStops,
  coverPaintBackground,
  coverPaintColour,
  coverPaintNoise,
  coverPaintShadow,
  coverPaintTextShadow,
  coverScreenNode,
  facePercent,
} from '../src/os/cover/render.ts'
import * as storage from '../src/os/cover/storage.ts'
import { NodeSurface } from '../src/os/layout/DocumentSurface.tsx'
import {
  COVER_DOC_VERSION,
  COVER_KEY,
  COVER_PAINT_TOKENS,
  LEGACY_GUARD_KEY,
  LEGACY_KEY,
  documentFromLegacy,
  migrateFromCoverOs,
  openCover,
  isCoverTap,
  readCover,
  validateCover,
  writeCover,
} from '../src/os/cover/storage.ts'
import { COVER_FULL_AT_MAX } from '../src/os/cover/storage.ts'
import { contrastRatio, luminance } from '../src/os/lib/contrast.ts'
import { COVER_THEMES, COVER_THEME_IDS, coverThemeOn, coverThemeOnStops, isCoverThemeId } from '../src/os/cover/themes.ts'
import { V7_EXPORT } from '../src/os/cover/fixtures/v7.ts'

const passes = []
const errors = []

function check(ok, name) {
  if (ok) passes.push(name)
  else errors.push(name)
}

const near = (a, b, epsilon = 1e-9) => Math.abs(a - b) < epsilon
const solid = (value) => ({ kind: 'solid', value })

/* 1. Grid arithmetic */
const cell = cellSize()
check(near(cell.width, 806 / 6) && near(cell.height, 694 / 6), 'the cell is derived from the 876 × 764 grid, not a rounded 134 × 116')
check(near(gridSpan().width, 876) && near(gridSpan().height, 764), 'the grid span equals the declared 876 × 764')
check(gridInset() === 36, 'the grid sits 36 px in from the face edge')
const last = cellRect(GRID.cols - 1, GRID.rows - 1)
check(near(last.left + last.width, 912) && near(last.top + last.height, 800), 'the grid ends at x 912 and y 800')
check(near(bottomInset(), 40) && near(FACE.height - (DOCK.y + DOCK.height), 40), 'the band below the two-row dock is 40 px, inside the 78 px corner radius')
check(FACE.width === 948 && FACE.height === 1048, 'the face is 948 × 1048')

/* 2. Dock and lens positions */
check(DOCK.width === 446 && DOCK.y === 826 && DOCK.height === 182, 'the dock is the sheet’s 446 × 182 box at y 826')
check(DOCK.x + DOCK.width === 482, 'the dock stops at x 482, clear of the lens box at x 500')
check(DOCK.cols === 4 && DOCK.rows === 2 && DOCK_SLOTS === 8, 'the dock defaults to eight apps in two rows of four')
check(
  CAMERA.lenses.length === 2 &&
    CAMERA.lenses[0].x === 640 &&
    CAMERA.lenses[1].x === 800 &&
    CAMERA.lenses.every((lens) => lens.y === 918 && lens.radius === 58.5),
  'both lenses sit at y 918 with radius 58.5, at x 640 and x 800 — measured from the sheet',
)
check(CAMERA.box.x === 500 && CAMERA.box.y === 815, 'the coarse keep-out box is x 500, y 815')
check(!touchesCamera({ left: DOCK.x, top: DOCK.y, width: DOCK.width, height: DOCK.height }), 'the dock does not touch a lens')

/* 3. The invariant, over every cell — not a sample */
let touching = 0
let pastBox = 0
for (let row = 0; row < GRID.rows; row++) {
  for (let col = 0; col < GRID.cols; col++) {
    const rect = cellRect(col, row)
    if (touchesCamera(rect)) touching++
    if (rect.left > CAMERA.box.x && rect.top > CAMERA.box.y) pastBox++
  }
}
check(touching === 0, 'no cell of the 6 × 6 grid overlaps a lens')
check(pastBox === 0, 'no cell begins inside the keep-out box, which is why the box is a guarantee rather than a filter')

/* 4. Rect helpers */
const whole = blockRect(0, 0, GRID.cols, GRID.rows)
check(near(whole.left, 36) && near(whole.top, 36) && near(whole.width, 876) && near(whole.height, 764), 'a 6 × 6 block covers the grid exactly')
const clamped = cellRect(-4, 99)
check(clamped.left === 36 && clamped.top === cellRect(0, GRID.rows - 1).top, 'cell coordinates are clamped rather than extrapolated')
const overlapping = blockRect(4, 4, GRID.cols, GRID.rows)
check(near(overlapping.left + overlapping.width, 912), 'an oversized block is clamped to the grid edge')
const free = { left: 700, top: 900, width: 100, height: 100 }
check(clearCamera(free) !== free && !touchesCamera(clearCamera(free)), 'a block under a lens is moved clear')
const clear = blockRect(0, 0)
check(clearCamera(clear) === clear, 'a clear block is returned by identity, so a no-op stays a no-op')
check(fitScale(474, 524) === 0.5 && fitScale(0, 0) === 0, 'the stage scale fits the face and refuses a zero stage')

/* 5. Tokens */
const vars = coverCssVariables()
check(Object.keys(vars).length === 23, 'the cover token set emits 23 custom properties')
check(Object.keys(vars).every((name) => name.startsWith('--cover-')), 'every cover property is namespaced, so a theme cannot collide with it')
check(vars['--cover-paper'] === COVER_COLOURS.paper && vars['--cover-paper'] === '#ECEAE2', 'the face paper is the prototype’s most-used colour')
check(vars['--cover-accent'] === '#FF5C30', 'the accent is the prototype’s orange')
check(
  COVER_RADII.small === 8 && COVER_RADII.medium === 14 && COVER_RADII.large === 22 && COVER_RADII.pill === 999,
  'the corner scale is the four steps the port adopts: 8 / 14 / 22 / 999',
)
check(
  COVER_FONTS.sans.startsWith("'Inter Variable'") && COVER_FONTS.mono.startsWith("'IBM Plex Mono'"),
  'the cover reads Inter and IBM Plex Mono — the two families the bundle actually ships',
)
check(!COVER_FONTS.sans.includes('Space Mono') && !COVER_FONTS.mono.includes('Space Mono'), 'the prototype’s Space Mono is not shipped here, so the face does not name it')
check(COVER_FONTS.sans.includes('system-ui') && COVER_FONTS.mono.includes('monospace'), 'both font stacks keep a system fallback')
const stylesCss = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
check(
  stylesCss.includes("font-family: 'Inter Variable'") &&
    stylesCss.includes('inter-latin.woff2') &&
    existsSync(new URL('../src/assets/library/fonts/inter-latin.woff2', import.meta.url)) &&
    stylesCss.includes("font-family: 'IBM Plex Mono'") &&
    stylesCss.includes('ibm-plex-mono.woff2') &&
    existsSync(new URL('../src/assets/library/fonts/ibm-plex-mono.woff2', import.meta.url)),
  'styles.css declares both families and both files are committed, so the face fetches no webfont',
)
check(vars['--cover-lens'] === '#070708' && vars['--cover-lens-ring'] === '#1C1C20', 'the lens glass and its ring are the prototype’s .cutout values')

/* 6. Storage: one cover key, and it exists on the cover surface only */
check(COVER_KEY === 'lumen.cover.v1', 'the repo key is lumen.cover.v1')
check(LEGACY_KEY === 'coveros.editor.v7', 'the legacy key is the prototype’s v7 key')
check(LEGACY_GUARD_KEY === 'lumen.cover.migratedFrom', 'the migration guard is namespaced with the repo’s keys')
check(!('cover' in DOCUMENT_KEYS.main), 'the cover kind is absent from the main surface, so no lumen.cover.main.v1 exists')
check(!('LEGACY_KEYS_OLDER' in storage), 'the older prototype keys stay out of the storage module')

/* 7. The real v7 export, and its exact nesting */
const v7 = JSON.parse(V7_EXPORT)
check(
  Object.keys(v7).join(',') === 'v,theme,layouts,recent,grid,px,tune',
  'the export has the seven top-level keys the prototype’s save() writes',
)
check(Object.keys(v7.layouts).join(',') === 'cover,main', 'layouts carries exactly the cover and main screens')
check(Object.keys(v7.layouts.cover).join(',') === 'bg,pieces,dock', 'the cover layout is bg, pieces and dock — not a bare piece array')
check(
  Object.keys(v7.layouts.cover.pieces[0]).join(',') === 'id,type,parent,order,col,row,w,h,props,style,bind,rules,act,motion,hidden',
  'a piece is the fifteen fields the prototype’s mk() writes',
)
check(v7.layouts.cover.pieces.length === 11 && v7.layouts.main.pieces.length === 5, 'the export holds the ink face’s 11 blocks and the main layout’s 5')
check(v7.layouts.cover.bg === '#121212', 'the export carries the face background')
check(
  v7.layouts.cover.dock.map((slot) => `${slot.name}:${slot.kind}`).join(',') === 'Me:app,Map:app,Fit:app,Tune:toggle',
  'the export carries the dock’s four slots, in draw order',
)
check(
  v7.layouts.cover.pieces.find((piece) => piece.id === 'p9')?.props.text === 'Remember the sea.' &&
    v7.layouts.cover.pieces.find((piece) => piece.id === 'p1')?.motion === 'tick',
  'the export carries the props and motion the face is drawn with, so it is a real save and not a shape stub',
)

const goodLegacy = V7_EXPORT
const driver = memoryDriver()
driver.set(LEGACY_KEY, goodLegacy)
const first = migrateFromCoverOs(driver, new Date('2026-11-26T00:00:00Z'))
check(first.status === 'migrated' && first.doc?.blocks.length === 11, 'the real export migrates into the repo document')
check(driver.get(LEGACY_KEY) === goodLegacy, 'the legacy value is byte-identical after migrating')
check(driver.get(COVER_KEY) !== null, 'the migration writes the repo key')
check(
  readCover(driver).doc?.blocks.map((block) => block.id).join(',') === 'p6,p2,p4,p3,p8,p5,p1,p7,p9,p10,p11',
  'block ids and order survive the migration',
)
check(
  readCover(driver).doc?.blocks.every((block) => block.col >= 0 && block.col + block.w <= 6 && block.row >= 0 && block.row + block.h <= 6),
  'every migrated block sits inside the 6 × 6 grid',
)
check(migrateFromCoverOs(driver).status === 'present', 'a second boot reads the repo document and reports it present')
check(readCover(driver).doc?.bg === v7.layouts.cover.bg, 'the background migrates with the blocks')
check(
  readCover(driver).doc?.dock.map((slot) => `${slot.name}:${slot.kind}`).join(',') === 'Me:app,Map:app,Fit:app,Tune:toggle' &&
    readCover(driver).doc?.dock.every((slot) => slot.on === false),
  'the dock row migrates with its names, kinds and on states',
)

const guarded = memoryDriver()
guarded.set(LEGACY_KEY, goodLegacy)
migrateFromCoverOs(guarded)
guarded.remove(COVER_KEY)
guarded.remove('lumen.cover.v1::last-good')
guarded.remove('lumen.cover.v1::tmp')
const second = migrateFromCoverOs(guarded)
check(second.status === 'guard' && second.doc === null, 'clearing the repo document does not re-import an abandoned face')

const badDriver = memoryDriver()
const badLegacy = goodLegacy.replace('"col":0,"row":0,"w":4,"h":3', '"col":4,"row":0,"w":4,"h":3')
check(badLegacy !== goodLegacy, 'the tampered fixture really differs')
badDriver.set(LEGACY_KEY, badLegacy)
const bad = migrateFromCoverOs(badDriver)
check(bad.status === 'invalid' && badDriver.get(LEGACY_KEY) === badLegacy, 'a piece that runs off the grid fails the migration and leaves the legacy value alone')
check(badDriver.get(COVER_KEY) === null, 'a failed migration writes nothing')

const empty = migrateFromCoverOs(memoryDriver())
check(empty.status === 'absent', 'no legacy document is reported, not invented')

/* 8. Only the confirmed nesting is read */
const pieces = [{ id: 'a', type: 'rect', col: 0, row: 0, w: 2, h: 1 }]
const dock = [{ name: 'Me', kind: 'app', on: false }]
check(documentFromLegacy({ v: 7, layouts: { cover: { bg: '#000000', pieces, dock } } })?.blocks.length === 1, 'layouts.cover.pieces is the accepted nesting')
check(documentFromLegacy({ v: 7, layouts: {} }) === null, 'a v7 with no cover screen is refused rather than blanked')
check(documentFromLegacy({ v: 7, layouts: { cover: { bg: '#000000', dock: [] } } }) === null, 'a cover layout with no pieces is refused')
check(documentFromLegacy({ v: 7, layouts: { cover: { bg: '#000000', pieces: 'nope' } } }) === null, 'a non-array pieces field is refused')
check(documentFromLegacy({ v: 7, layouts: { main: { pieces } } }) === null, 'the main screen is not scanned for pieces')
check(documentFromLegacy({ v: 7, layouts: [pieces] }) === null, 'an array of layouts — the guess the port dropped — is refused')
check(documentFromLegacy({ v: 7, layouts: { coverScreen: { pieces } } }) === null, 'the old coverScreen alias is refused')
check(!validateCover({ bg: '#000000', blocks: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 7, h: 1 }], dock: [] }).ok, 'the validator rejects a block wider than the grid')
check(validateCover({ bg: '#000000', blocks: [], dock: [] }).ok, 'the validator accepts an empty face')
check(writeCover(memoryDriver(), { v: COVER_DOC_VERSION, bg: '#121212', blocks: [{ id: 'a', type: 'rect', col: 1, row: 2, w: 3, h: 3, props: {} }], dock: [] }).ok, 'a cover document writes through the shared store')
check(openCover(memoryDriver()).migration === 'absent', 'boot on an empty profile reports the missing legacy document')

/* 9. The rest of the face: background and dock */
const faceOf = (cover) => documentFromLegacy({ v: 7, layouts: { cover } })
check(faceOf({ pieces, dock })?.bg === '#121212', 'a background that is not a colour falls back to the prototype’s #121212 instead of losing the blocks')
const trimmed = faceOf({
  bg: '#0B0B0C',
  pieces,
  dock: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ name: `S${i}`, kind: 'app', on: false })),
})
check(trimmed?.dock.length === 8 && trimmed.dock[7].name === 'S8', 'a longer dock keeps the first eight slots, the two rows of four it draws')
const messy = faceOf({ bg: '#0B0B0C', pieces, dock: [{ name: 'Odd', kind: 'widget', on: 'yes' }] })
check(messy?.dock.length === 1 && messy.dock[0].kind === 'app' && messy.dock[0].on === false, 'an unknown slot kind reads as an app and a non-boolean on as off')
check(faceOf({ bg: '#0B0B0C', pieces })?.dock.map((slot) => slot.name).join(',') === 'Me,Map,Fit,Tune', 'a face with no dock row gets Ink’s, the default adopt() applies')
check(!validateCover({ bg: 'red', blocks: [], dock: [] }).ok, 'the validator rejects a background that is not a #rrggbb colour')
check(
  !validateCover({ bg: '#000000', blocks: [], dock: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => ({ name: `S${i}`, kind: 'app', on: false })) }).ok,
  'the validator rejects a ninth dock slot',
)
check(!validateCover({ bg: '#000000', blocks: [], dock: [{ name: 'X', kind: 'widget', on: false }] }).ok, 'the validator rejects an unknown slot kind')
check(!validateCover({ bg: '#000000', blocks: [], dock: [{ name: 'X', kind: 'app', on: 1 }] }).ok, 'the validator rejects a non-boolean on')
check(validateCover({ bg: '#0b0b0c', blocks: [], dock }).ok, 'a lowercase hex background is accepted')

/* 10. The face paints the migrated document */
const slots = Array.from({ length: DOCK_SLOTS }, (_, index) => dockSlotRect(index))
check(near(slots[0].width, 102.5) && near(slots[1].left, 114.5) && near(slots[3].left, 343.5), 'the dock row is four 102.5 slots on a 12 gap, in the spec’s 446 box')
check(
  near(dockSlotWidth(), 102.5) && slots.every((slot) => near(slot.width, dockSlotWidth())) && !('slotWidth' in DOCK),
  'the slot width is derived, and the dock carries no stale rounded literal to read instead',
)
check(
  near(dockSlotHeight(), 73) && slots.every((slot) => slot.height === 73) && slots[0].top === 12 && slots[4].top === 97,
  'two 73 px rows fill the 182 box, the fifth slot starting the second row',
)
check(
  near(slots[3].left + slots[3].width, DOCK.width) && slots.every((slot) => slot.left + slot.width <= DOCK.width) && near(slots[7].top + slots[7].height, DOCK.height - DOCK.padding),
  'the last column ends on the dock’s right edge and the last row on its bottom edge',
)
check(
  dockRowsFilled(0) === 0 && dockRowsFilled(4) === 1 && dockRowsFilled(5) === 2 && dockRowsFilled(8) === 2,
  'a dock uses one row for the first four slots and two rows from the fifth',
)
check(
  near(dockPanelHeight(4), 97) && near(dockPanelTop(4), 911) && near(dockPanelHeight(8), DOCK.height) && near(dockPanelTop(8), DOCK.y),
  'a four-slot dock is one 97 px row ending on the dock box’s bottom edge, and eight fills the 182 px box',
)
check(dockPanelHeight(0) === 0 && dockPanelTop(0) === DOCK.y + DOCK.height, 'an empty dock draws no panel')
check(
  slots.every((slot) => !touchesCamera({ left: DOCK.x + slot.left, top: DOCK.y + slot.top, width: slot.width, height: slot.height })),
  'no dock slot touches a lens',
)

/* 10c. Live data: five sources, the fit rule, the arithmetic, the document and the panel */
const pin = (over = {}) => ({ now: new Date(2026, 10, 28, 8, 5, 0), steps: 4820, battery: 0.78, ...over })
const pinned = pin()
check(
  COVER_SOURCES.length === 5 && COVER_SOURCES.map((source) => source.id).join(',') === 'time,date,steps,battery,goal',
  'the live registry carries the prototype’s five sources, in its order',
)
check(COVER_SOURCES.map((source) => source.name).join(',') === 'Time,Date,Steps,Battery,Goal %', 'the sources are named as the prototype names them')
check(
  sourceById('battery')?.can.join(',') === 'text,ring,number,seven,progress,gauge,graph,compass,level,barmeter,button,toggle,slider,stepper,chips,knob,heatmap,stacked',
  'battery fits the eighteen types the face can show — the prototype’s sixteen plus the two Bencho-inspired pieces',
)
check(
  sourceById('goal')?.can.join(',') === 'ring,number,seven,progress,gauge,graph,compass,level,barmeter,pagedots,button,toggle,slider,stepper,chips,knob,heatmap,stacked',
  'goal fits its own eighteen — pagedots in, text out',
)
check(
  sourceById('time')?.can.join(',') === 'text,dots,number,clock,seven,marquee' && sourceById('date')?.can.join(',') === 'text,marquee',
  'time and date keep the prototype’s shorter lists',
)
check(
  sourcesFor('text').map((source) => source.id).join(',') === 'time,date,steps,battery',
  'a text piece is offered time, date, steps and battery — goal reads a percentage, so it is not one',
)
check(sourcesFor('ring').map((source) => source.id).join(',') === 'battery,goal', 'a ring is offered the two sources it can fill to')
check(sourcesFor('rect').length === 0 && sourcesFor('image').length === 0, 'a shape or a photo is offered nothing, because it shows no reading')
check(isCoverSourceId('steps') && !isCoverSourceId('fold'), 'only the five ids pass, so a source this build lacks is refused')
check(liveText({ type: 'dots', bind: 'time' }, pinned) === '8:05', 'time reads 12-hour with no meridiem, as the prototype writes it')
check(liveText({ type: 'text', bind: 'date' }, pinned) === 'SAT 28 NOV', 'date reads day, number and month in the prototype’s letters')
check(liveText({ type: 'number', bind: 'steps' }, pinned) === '4,820', 'steps read with a thousands separator')
check(liveText({ type: 'text', bind: 'battery' }, pinned) === '78%', 'battery reads as a percentage of the level')
check(liveText({ type: 'number', bind: 'goal', fullAt: 8000 }, pinned) === '60', 'goal reads as its own percentage of Full at')
check(livePercent({ type: 'ring', bind: 'steps' }, { ...pinned, steps: 4000 }) === 50, 'a bound bar fills to half at 4 000 of an 8 000 goal')
check(livePercent({ type: 'ring', bind: 'steps', fullAt: 10000 }, { ...pinned, steps: 4000 }) === 40, 'Full at is the piece’s own ceiling, not the source’s default')
check(
  livePercent({ type: 'ring', bind: 'steps' }, { ...pinned, steps: 90000 }) === 100 && livePercent({ type: 'ring', bind: 'battery' }, { ...pinned, battery: 0 }) === 0,
  'a reading past its ceiling clamps to 100, and an empty one to 0',
)
check(
  livePercent({ type: 'dots', bind: 'time' }, pinned) === null && liveText({ type: 'dots' }, pinned) === null,
  'a text-only source has no percentage, and an unbound piece has no reading',
)
check(
  fullAtFor({ type: 'ring', bind: 'battery' }) === 100 && fullAtFor({ type: 'ring', bind: 'steps' }) === 8000 && fullAtFor({ type: 'ring', bind: 'steps', fullAt: 2500 }) === 2500,
  'Full at falls back to the source’s default and honours the piece’s own',
)

const boundDoc = (over) => ({
  bg: '#121212',
  blocks: [{ id: 'a', type: 'text', col: 0, row: 0, w: 2, h: 1, props: {}, ...over }],
  dock: [],
})
check(validateCover(boundDoc({ bind: 'steps' })).ok, 'the validator accepts a text piece bound to steps')
check(!validateCover(boundDoc({ bind: 'goal' })).ok, 'the validator refuses a text piece bound to goal, which it cannot show')
check(!validateCover(boundDoc({ bind: 'fold' })).ok, 'the validator refuses a source this build does not carry')
check(
  !validateCover(boundDoc({ bind: 'steps', fullAt: 0 })).ok &&
    !validateCover(boundDoc({ bind: 'steps', fullAt: 2.5 })).ok &&
    !validateCover(boundDoc({ bind: 'steps', fullAt: COVER_FULL_AT_MAX + 1 })).ok,
  'the validator refuses a Full at that is not a whole number in range',
)
check(validateCover(boundDoc({ bind: 'steps', fullAt: COVER_FULL_AT_MAX })).ok, 'the largest Full at is still a whole number the face accepts')

const liveV7 = documentFromLegacy({
  v: 7,
  layouts: {
    cover: {
      bg: '#121212',
      pieces: [
        { id: 'm1', type: 'number', col: 0, row: 0, w: 2, h: 1, props: {}, style: {}, bind: 'steps' },
        { id: 'm2', type: 'text', col: 0, row: 1, w: 2, h: 1, props: {}, style: {}, bind: 'goal' },
        { id: 'm3', type: 'dots', col: 0, row: 2, w: 3, h: 1, props: {}, style: {}, bind: 'fold' },
      ],
      dock: [],
    },
  },
})
check(liveV7?.blocks[0].bind === 'steps', 'migration keeps a v7 bind when the pair fits')
check(
  liveV7?.blocks[1].bind === undefined && liveV7?.blocks[2].bind === undefined,
  'migration drops a v7 bind the piece cannot show, and one this build does not carry',
)

const liveDoc = {
  v: COVER_DOC_VERSION,
  bg: '#121212',
  blocks: [
    { id: 't', type: 'text', col: 0, row: 0, w: 2, h: 1, props: { text: 'Thursday', size: 40, weight: 600 }, paint: { kind: 'solid', value: 'paper' }, bind: 'steps' },
    { id: 'r', type: 'ring', col: 2, row: 0, w: 2, h: 2, props: { value: 10, thickness: 9 }, paint: { kind: 'solid', value: 'accent' }, bind: 'battery' },
  ],
  dock: [],
}
const withLive = coverScreenNode(liveDoc, { t: { text: '4,820' }, r: { percent: 78 } })
const withoutLive = coverScreenNode(liveDoc)
const nodeOfBlock = (tree, id) => tree.children.find((node) => node.origin?.id === id)
check(
  nodeOfBlock(withLive, 't')?.text === '4,820' && nodeOfBlock(withoutLive, 't')?.text === 'Thursday',
  'a bound text paints the live value, and its own text when no values are supplied',
)
check(
  nodeOfBlock(withLive, 'r')?.ring?.value === 78 && nodeOfBlock(withLive, 'r')?.ring?.max === 100 && nodeOfBlock(withoutLive, 'r')?.ring?.value === 10,
  'a bound ring fills to the live percentage over a full circle, and keeps its own value without values',
)
check(
  JSON.stringify(coverScreenNode(liveDoc, { t: { text: '4,820' } })) === JSON.stringify(coverScreenNode(liveDoc, { t: { text: '4,820' } })),
  'the same document and the same values paint the same tree twice — the painter reads no clock',
)
check(
  withLive.children.find((node) => node.origin?.id === 't')?.origin?.reading === '4,820' &&
    withoutLive.children.find((node) => node.origin?.id === 't')?.origin?.reading === undefined,
  'a bound piece carries its reading on the block origin, and a face with no values carries none',
)
/* P8: the fallback a bound piece paints while its source has no reading — and only while it is bound. */
const fallbackDoc = (bind, props) => ({
  ...starterCover(),
  blocks: [{ id: 'f', type: 'text', col: 0, row: 0, w: 2, h: 1, ...(bind ? { bind } : {}), props }],
})
check(
  coverScreenNode(fallbackDoc('steps', { text: '0', fallback: 'no signal' })).children[0].text === 'no signal' &&
    coverScreenNode(fallbackDoc('steps', { text: '0', fallback: 'no signal' }), { f: { text: '4,820' } }).children[0].text === '4,820',
  'a bound piece with no reading paints its own fallback, and the reading when the tick supplies one',
)
check(
  coverScreenNode(fallbackDoc(null, { text: 'Remember the sea.', fallback: 'no signal' })).children[0].text === 'Remember the sea.',
  'an unbound piece keeps its own words: a fallback is what a missing reading paints, not a second set of words',
)
check(
  renderToStaticMarkup(createElement(CoverFace, { doc: liveDoc, live: { t: { text: '4,820' } } })).includes('data-cover-reading="4,820"'),
  'the reading reaches the DOM, so a dot matrix that paints no letters can still be read',
)
const clockOnly = coverScreenNode(
  { ...liveDoc, blocks: [{ id: 'c', type: 'clock', col: 0, row: 0, w: 4, h: 1, props: { text: '8:38' } }] },
  { c: { text: '9:41' } },
)
check(clockOnly.children[0].text === '9:41', 'a clock paints the time the tick hands it')
check(
  coverLive(starterCover(), pinned).p7?.text === '8:05' && coverLive(starterCover(), pinned).p3?.text === '4,820',
  'one instant yields every bound value, keyed by block',
)

check(bindBlock(liveDoc, 't', 'date').blocks[0].bind === 'date', 'the editor writes a bind that fits the piece')
check(bindBlock(liveDoc, 'r', 'time').blocks[1].bind === 'battery', 'the editor refuses a bind the piece cannot show, instead of writing it')
check(bindBlock(bindBlock(liveDoc, 't', 'date'), 't', null).blocks[0].bind === undefined, 'clearing a bind drops it')
check(
  setFullAt(liveDoc, 't', 2500).blocks[0].fullAt === 2500 && setFullAt(liveDoc, 't', 0).blocks[0].fullAt === 1 && setFullAt(liveDoc, 't', 1e9).blocks[0].fullAt === COVER_FULL_AT_MAX,
  'Full at is clamped to a whole number between 1 and the maximum',
)

/*
 * 10d. Every painted piece that fills to a reading fills to the live one.
 *
 * Eleven painters take the percentage. A binding the panel offers, the validator accepts and the painter then
 * ignores is a silent no-op — the piece looks bound and shows its own number — so each of the eleven is painted
 * twice, with and without a reading, and the trees must differ. A piece at `value: 10` read as 80 cannot
 * produce the same tree as one read as 10.
 */
const fitFace = (type, bind, value) => {
  const template = blockTemplate(type)
  return {
    v: COVER_DOC_VERSION,
    bg: '#121212',
    blocks: [
      {
        id: 'a',
        type,
        col: 0,
        row: 0,
        w: template.w,
        h: template.h,
        props: { ...template.props, ...(value === undefined ? {} : { value }) },
        ...(bind ? { bind } : {}),
      },
    ],
    dock: [],
  }
}
const PERCENT_PIECES = ['ring', 'progress', 'barmeter', 'graph', 'compass', 'level', 'knob', 'chips', 'stepper', 'heatmap', 'stacked']
const deafPieces = PERCENT_PIECES.filter((type) => {
  const doc = fitFace(type, sourcesFor(type).find((source) => source.raw)?.id, 10)
  return JSON.stringify(coverScreenNode(doc, { a: { percent: 80 } })) === JSON.stringify(coverScreenNode(doc))
})
check(deafPieces.length === 0, `every piece that fills to a reading paints the live percentage (${PERCENT_PIECES.length} painters, deaf: ${deafPieces.join(',') || 'none'})`)

const liveBar = coverScreenNode(fitFace('progress', 'steps', 10), { a: { percent: 80 } }).children[0]
check(
  Math.abs(liveBar.children[1].rect.w - liveBar.children[0].rect.w * 0.8) < 1e-9,
  'a progress bar bound to steps fills to 80 % of its track, not to its own 10',
)
const liveMeter = coverScreenNode(fitFace('barmeter', 'steps', 10), { a: { percent: 80 } }).children[0]
const litSegments = liveMeter.children.filter((child) => child.fill === liveMeter.children[0].fill).length
check(
  liveMeter.children.length === 10 && litSegments === 8,
  'a bar meter bound to steps lights eight of ten segments at 80 %',
)

/*
 * 10e. The fit rule, pair by pair: every source against every painted piece.
 *
 * The stage's done condition asks for the accept *and* the refuse for each pair, not a sample, so the editor
 * and the validator are both walked over the whole matrix. The document must validate either way — a refused
 * pair drops the bind rather than leaving a document that cannot be saved.
 */
const PAINTED_PIECES = ['rect', 'text', 'number', 'dots', 'ring', 'image', 'progress', 'barmeter', 'ruler', 'graph', 'compass', 'level', 'knob', 'chips', 'stepper', 'heatmap', 'stacked']
const misfitPairs = []
for (const type of PAINTED_PIECES) {
  for (const source of COVER_SOURCES) {
    const fits = source.can.includes(type)
    const bound = bindBlock(fitFace(type), 'a', source.id)
    if ((bound.blocks[0].bind === source.id) !== fits || !validateCover(bound).ok) misfitPairs.push(`${source.id}/${type}`)
  }
}
check(
  misfitPairs.length === 0,
  `the fit table, the editor and the validator agree on all ${PAINTED_PIECES.length * COVER_SOURCES.length} source and piece pairs (misfits: ${misfitPairs.join(',') || 'none'})`,
)

const panelProps = (block, sources, reading) => ({
  block,
  apps: [],
  sources,
  reading,
  onLink: () => {},
  onBind: () => {},
  onFullAt: () => {},
  onProp: () => {},
  onPaint: () => {},
  onStyle: () => {},
  onAct: () => {},
  onMotion: () => {},
  pieces: [],
  defaultRadius: COVER_BLOCK_RADIUS,
  onRemove: () => {},
  onPickPiece: () => {},
})
const textPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(liveDoc.blocks[0], sourcesFor('text'), '4,820')))
const ringPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(liveDoc.blocks[1], sourcesFor('ring'), '78%')))
const rectPanel = renderToStaticMarkup(
  createElement(EditPanel, panelProps({ id: 'x', type: 'rect', col: 0, row: 0, w: 2, h: 1, props: {} }, sourcesFor('rect'), null)),
)
check(
  textPanel.includes('Fixed') && textPanel.includes('Time') && textPanel.includes('Date') && textPanel.includes('Steps') && textPanel.includes('Battery') && !textPanel.includes('Goal %'),
  'the text piece’s Shows section offers fixed, time, date, steps and battery — never goal',
)
check(
  ringPanel.includes('Battery') && ringPanel.includes('Goal %') && !ringPanel.includes('>Time<') && ringPanel.includes('data-cover-fullat='),
  'the ring’s Shows section offers battery and goal, and the Full at field',
)
check(
  ringPanel.includes('data-cover-prop="value"') &&
    ringPanel.includes('data-cover-prop="thickness"') &&
    ringPanel.includes('Value') &&
    ringPanel.includes('Thickness') &&
    ringPanel.includes(`value="${liveDoc.blocks[1].props.value}"`),
  'the ring’s Edit panel offers Value and Thickness, so a gauge reads a chosen number with no source bound',
)
check(rectPanel.includes('data-cover-shows=') && rectPanel.includes('No live source fits this piece'), 'a shape says it has no live source, and is offered none')
check(
  textPanel.includes('data-cover-bind="steps"') && textPanel.includes('aria-pressed="true"') && textPanel.includes('data-cover-bind="fixed"'),
  'the chips carry their hooks and the bound one is pressed',
)
check(
  starterCover().blocks.find((block) => block.id === 'p7')?.bind === 'time' && starterCover().blocks.find((block) => block.id === 'p3')?.bind === 'steps',
  'the starter’s clock and step count follow live data',
)
const staticDots = coverScreenNode(starterCover()).children.find((node) => node.origin?.id === 'p7')
const liveDots = coverScreenNode(starterCover(), { p7: { text: '8:05' } }).children.find((node) => node.origin?.id === 'p7')
check(
  staticDots?.dots?.text === '8:38' && liveDots?.dots?.text === '8:05',
  'a static render keeps the starter’s own text, and the same node paints the live value when one is supplied',
)

const migratedFace = readCover(driver).doc
const faceMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: migratedFace }))
const tally = (pattern) => (faceMarkup.match(new RegExp(pattern, 'g')) ?? []).length
check(tally('data-cover-face=') === 1 && faceMarkup.includes(`data-cover-bg="${migratedFace.bg}"`), 'the face paints the migrated background')
check(/--cover-face-bg:\s*#121212/.test(faceMarkup) && faceMarkup.includes('border-radius:78px'), 'the face is the 948 × 1048 canvas with its 78 px corner radius')
check(tally('data-cover-block=') === migratedFace.blocks.length && migratedFace.blocks.length === 11, 'one tile per migrated block, all eleven of them')
check(
  migratedFace.blocks.every((block) => faceMarkup.includes(`data-cover-cell="${block.col},${block.row},${block.w},${block.h}"`)),
  'every tile carries the grid quad it was migrated with',
)
check(
  faceMarkup.includes('data-cover-block-type="text"') && faceMarkup.includes('data-cover-block-type="ring"'),
  'each block node still carries the type hook the tile carried',
)
check(
  faceMarkup.includes('data-render-text="caption"') && faceMarkup.includes('STEPS') && faceMarkup.includes('Remember the sea.'),
  'a text piece paints its own text through the shared painter, not its type',
)
check(faceMarkup.includes('data-render-shape="ring"') && faceMarkup.includes('230.4deg'), 'the ring piece paints its 64 % arc')
check(
  faceMarkup.includes('data-render-shape="dots"') && (faceMarkup.match(/<svg/g) ?? []).length === 1,
  'the dots piece paints its dot matrix',
)
check(
  !faceMarkup.includes('>number<') && !faceMarkup.includes('>image<') && !faceMarkup.includes('>dots<') && !faceMarkup.includes('>ring<'),
  'no tile prints its block type any more',
)
check(faceMarkup.includes('background:#FF5C30'), 'the composed face paints p8’s accent tile instead of cream')
check(faceMarkup.includes('background:#1B1B1D'), 'the composed face paints p2’s dark tile')
check(faceMarkup.includes('>0<') && faceMarkup.includes('font-size:43px'), 'the composed face paints the number and the reading at their own 43-unit size')
check(faceMarkup.includes('font-size:22px') && faceMarkup.includes('font-weight:400'), 'the 22-unit labels paint at their own size and weight')
check(faceMarkup.includes('color:#121212'), 'TUNE is inked by its piece, so it no longer disappears into the tile')
check(faceMarkup.includes('data-render-image="wall-great-wave"') && faceMarkup.includes('great-wave-cover.webp') && faceMarkup.includes('object-fit:cover'), 'the assetless image paints the bundled photo')
/** The inline style of the dock's panel, so a check can read the box the renderer wrote. */
const dockRowStyle = (markup) => markup.match(/data-cover-dock-row=""[^>]*style="([^"]*)"/)?.[1] ?? ''
check(tally('data-cover-dock="') === 4 && migratedFace.dock.map((slot) => slot.name).join(',') === 'Me,Map,Fit,Tune', 'the dock paints four slots, in the migrated order')
check(
  /top:\s*911px/.test(dockRowStyle(faceMarkup)) && /height:\s*97px/.test(dockRowStyle(faceMarkup)),
  'the four-slot face draws one full row, not a panel with an empty second row',
)
check(
  faceMarkup.includes('data-cover-dock-kind="toggle"') && tally('data-cover-dock-on="off"') === 4,
  'the fourth slot paints as the toggle the export ships, all four off',
)
check(
  tally('data-cover-lens="') === 2 && faceMarkup.includes('data-cover-lens-x="640"') && faceMarkup.includes('data-cover-lens-x="800"') && faceMarkup.includes('data-cover-lens-radius="58.5"'),
  'both lenses are painted where the layout sheet puts them',
)

const paperFace = renderToStaticMarkup(createElement(CoverFace, { doc: { v: COVER_DOC_VERSION, bg: '#ECEAE2', blocks: [], dock: [] } }))
check(paperFace.includes('data-cover-empty=') && paperFace.includes('>empty<'), 'a document with no blocks paints the prototype’s empty hint')
check(faceMarkup.includes('data-cover-on-face="#ECEAE2"') && paperFace.includes('data-cover-on-face="#121212"'), 'the on-face ink follows the background: light ink on ink, dark ink on paper')
check(
  faceMarkup.includes('--cover-on-face-hex:#ECEAE2') && faceMarkup.includes('background:var(--cover-on-face-hex)'),
  'a solid fill uses the ink’s hex form, not the rgba triple, which CSS would drop',
)
check(coverFaceInk('#121212').rgb === '236,234,226' && coverFaceInk('#ECEAE2').rgb === '18,18,18', 'coverFaceInk is the prototype’s own two-way choice')
check(
  vars['--cover-sans'].includes('Inter Variable') &&
    vars['--cover-mono'].includes('IBM Plex Mono') &&
    faceMarkup.includes('font-family:var(--cover-sans)') &&
    faceMarkup.includes('font-family:var(--cover-mono)'),
  'the painted face takes its type from the bundled families, through --cover-sans and --cover-mono',
)

/* 11. The props carrier: v1 upgrades on read, v2 requires props, the v7 import is allowlisted */
const v1Driver = memoryDriver()
v1Driver.set(COVER_KEY, JSON.stringify({ v: 1, kind: 'cover', surface: 'cover', doc: { bg: '#121212', blocks: [{ id: 'a', type: 'text', col: 0, row: 0, w: 2, h: 1 }], dock } }))
const v1Bytes = v1Driver.get(COVER_KEY)
const readV1 = readCover(v1Driver)
check(readV1.doc?.v === COVER_DOC_VERSION && readV1.upgraded === true, 'a v1 document reads as v2 and reports that it was upgraded')
check(
  readV1.doc?.blocks.length === 1 && readV1.doc.blocks[0].id === 'a' && readV1.doc.blocks[0].w === 2 && Object.keys(readV1.doc.blocks[0].props).length === 0,
  'the v1 block keeps its geometry and gains empty props, not a guess',
)
check(readV1.doc?.dock.length === 1 && readV1.doc.dock[0].name === 'Me', 'the v1 dock survives the upgrade')
check(v1Driver.get(COVER_KEY) === v1Bytes, 'reading a v1 document does not rewrite it')
check(readCover(v1Driver).upgraded === true && v1Driver.get(COVER_KEY) === v1Bytes, 'a second read still reports v1 and still leaves the bytes alone')

const withProps = (props) => ({
  v: COVER_DOC_VERSION,
  bg: '#000000',
  blocks: [{ id: 'a', type: 'text', col: 0, row: 0, w: 1, h: 1, props }],
  dock: [],
})
check(validateCover(withProps({})).ok, 'a v2 document with empty props is accepted')
check(validateCover(withProps({ text: 'STEPS', role: 'caption', box: { gap: [1, 'x', null] } })).ok, 'paint data up to three levels deep is accepted')
check(!validateCover({ ...withProps({}), blocks: [{ id: 'a', type: 'text', col: 0, row: 0, w: 1, h: 1 }] }).ok, 'a v2 block without props is refused')
check(!validateCover(withProps({ text: 'x'.repeat(2048) })).ok, 'a 2 KiB props blob is refused')
check(!validateCover(withProps({ deep: { a: { b: { c: 1 } } } })).ok, 'props nesting deeper than three levels is refused')
check(!validateCover(withProps(Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`k${i}`, 1])))).ok, 'props with more than 24 keys is refused')
check(!validateCover(withProps(['a'])).ok, 'props that is an array rather than an object is refused')
check(!validateCover(withProps({ n: Number.POSITIVE_INFINITY })).ok, 'props with a non-finite number is refused')
const withPaint = (paint) => ({ ...withProps({}), blocks: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 1, h: 1, props: {}, ...(paint ? { paint } : {}) }] })
check(validateCover(withPaint(solid('accent'))).ok && validateCover(withPaint(solid('#121212'))).ok, 'the validator accepts a token or a hex paint')
check(validateCover(withPaint(solid('none'))).ok, 'the validator accepts the none paint')
check(!validateCover(withPaint(solid('red'))).ok, 'the validator refuses a paint value the face cannot resolve')
check(
  validateCover(withPaint({ kind: 'gradient', value: 'accent', to: 'paper', angle: 90 })).ok &&
    validateCover(withPaint({ kind: 'mesh', value: 'accent', to: 'paper' })).ok &&
    validateCover(withPaint({ kind: 'noise', value: '#1B1B1D', grain: 60 })).ok &&
    validateCover(withPaint({ kind: 'thermal', value: 'accent', angle: 45 })).ok,
  'the validator accepts gradient, mesh, noise and thermal fills',
)
check(!validateCover(withPaint({ kind: 'stripe', value: 'accent' })).ok, 'the validator refuses a fill kind the face cannot paint')
check(
  !validateCover(withPaint({ kind: 'noise', value: 'accent', grain: 101 })).ok &&
    !validateCover(withPaint({ kind: 'gradient', value: 'accent', angle: 400 })).ok &&
    !validateCover(withPaint({ kind: 'solid', value: 'accent', depth: 'sunk' })).ok,
  'the validator refuses a grain, an angle or a depth outside the range the painter handles',
)
check(
  !validateCover(withPaint({ kind: 'solid', value: 'accent', shade: 'x' })).ok,
  'the validator refuses a paint key the painter does not read',
)
const withStyle = (extra) => ({ ...withProps({}), blocks: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 1, h: 1, props: {}, ...extra }] })
check(validateCover(withStyle({ radius: 26, opacity: 0.5 })).ok, 'the validator accepts a piece corner and an alpha')
check(validateCover(withStyle({ radius: 0, opacity: 0 })).ok, 'a square corner and a fully transparent piece are valid')
check(!validateCover(withStyle({ radius: -1 })).ok && !validateCover(withStyle({ radius: 26.5 })).ok, 'the validator refuses a negative or fractional corner')
check(!validateCover(withStyle({ radius: 1000 })).ok, 'the validator refuses a corner above the face’s pill radius')
check(!validateCover(withStyle({ opacity: 1.5 })).ok && !validateCover(withStyle({ opacity: -0.1 })).ok, 'the validator refuses an alpha outside 0–1')

const migratedProps = (id) => readCover(driver).doc?.blocks.find((block) => block.id === id)?.props ?? {}
const migratedBlock = (id) => readCover(driver).doc?.blocks.find((block) => block.id === id)
check(migratedProps('p3').text === 'STEPS' && migratedProps('p3').size === 22 && migratedProps('p3').weight === 400, 'the real text piece keeps its text and the size and weight it is drawn at')
check(migratedProps('p9').text === 'Remember the sea.', 'every text piece in the export migrates its own text')
check(migratedProps('p7').value === 64 && migratedProps('p7').thickness === 8, 'the ring carries the value and thickness the export actually gives it')
check(migratedProps('p1').text === '8:38' && !('count' in migratedProps('p1')), 'the dots piece carries its text, and no count the export does not have')
check(Object.keys(migratedProps('p6')).length === 0, 'an empty piece.props migrates as empty paint data')
check(migratedProps('p4').text === '0' && migratedProps('p4').size === 43 && migratedProps('p4').weight === 700, 'a number piece carries its digits, size and weight')

const propsOf = (type, props) =>
  documentFromLegacy({ v: 7, layouts: { cover: { bg: '#000000', pieces: [{ id: 'x', type, col: 0, row: 0, w: 1, h: 1, props }], dock: [] } } })?.blocks[0].props
const styleOf = (style) =>
  documentFromLegacy({ v: 7, layouts: { cover: { bg: '#000000', pieces: [{ id: 'x', type: 'rect', col: 0, row: 0, w: 1, h: 1, props: {}, style }], dock: [] } } })?.blocks[0]

/* 9b. Step 5: `style.paint` migrates, and only as a fill the face can resolve */
check(migratedBlock('p2').paint?.kind === 'solid' && migratedBlock('p2')?.paint.value === '#1B1B1D', 'a rect piece carries the solid paint its style names')
check(migratedBlock('p8')?.paint.value === 'accent' && migratedBlock('p5')?.paint.value === '#121212', 'a token paint and a hex ink both migrate')
check(migratedBlock('p6')?.paint === undefined, 'a piece whose paint is null carries none rather than inventing one')
check(migratedBlock('p9')?.paint.value === 'paper' && migratedProps('p9').size === 43, 'the reading migrates with its paper ink and its 43-unit size')
check(styleOf({ paint: { kind: 'stripe', value: 'accent' } }).paint === undefined, 'a paint kind the face cannot paint is not carried')
check(styleOf({ paint: { kind: 'solid', value: 'red' } }).paint === undefined, 'a paint value outside the face’s tokens and hex colours is not carried')
check(COVER_PAINT_TOKENS.join(',') === 'paper,accent,none', 'the paint tokens are the prototype’s two theme fills and its none')

const clockProps = propsOf('clock', { face: 'digital', scale: 2, zone: 'GMT' })
check(clockProps?.face === 'digital' && clockProps?.scale === 2 && !('zone' in clockProps), 'a clock piece carries only its face and scale')
const widgetProps = propsOf('widget', { widgetId: 'lumen.weather', size: 'wide', data: { secret: 1 } })
check(widgetProps?.widgetId === 'lumen.weather' && widgetProps?.size === 'wide' && !('data' in widgetProps), 'a widget piece carries its id and size, never bound data')
check(Object.keys(propsOf('starfield', { seed: 7 }) ?? { seed: 7 }).length === 0, 'an unknown type carries no props, so a newer prototype type cannot inject a field')

/* 9c. Step 5's visual pass: the piece's corner and alpha, and the edge a line sits on */
check(migratedBlock('p2')?.radius === 26 && migratedBlock('p8')?.radius === 26, 'both rect pieces carry the 26 px corner their style names')
check(
  migratedBlock('p6')?.radius === undefined && migratedBlock('p6')?.opacity === 1,
  'a piece with a null corner carries none, and its full alpha is carried as the export has it',
)
check(migratedProps('p4').va === 'bottom' && migratedProps('p3').va === 'top', 'a number and a label keep the edge they are drawn on')
const unpaintableStyle = styleOf({ radius: -4, opacity: 2 })
check(unpaintableStyle.radius === undefined && unpaintableStyle.opacity === undefined, 'a corner and an alpha the face cannot paint are not carried')
const carriedStyle = styleOf({ radius: 18, opacity: 0.6 })
check(carriedStyle.radius === 18 && carriedStyle.opacity === 0.6, 'a corner and an alpha the face can paint migrate together')
check(propsOf('text', { text: 'X', va: 'middle' })?.va === 'middle', 'an edge the face does not place is still carried as paint data, and ignored when painted')

const propsDriver = memoryDriver()
const propsDoc = withProps({ text: 'Hi', role: 'caption', box: { gap: [1, 'x', null] } })
check(writeCover(propsDriver, propsDoc).ok, 'a v2 document writes through the shared store')
const propsBack = readCover(propsDriver)
check(
  propsBack.doc?.blocks[0].props.box?.gap?.[1] === 'x' && propsBack.upgraded === false,
  'props survive the store round trip, and a v2 read is not reported as an upgrade',
)

/* 12. P5 step 3: the document composes to nodes, and the parity is recomputed here, not eyeballed */
const composedFace = coverScreenNode(migratedFace)
check(
  composedFace.kind === 'group' && composedFace.rect.x === 0 && composedFace.rect.y === 0 && composedFace.rect.w === 100 && composedFace.rect.h === 100,
  'the face composes to a group that covers the whole canvas',
)
check(
  composedFace.children.length === migratedFace.blocks.length && migratedFace.blocks.length === 11,
  'one node per block, all eleven of the migrated face',
)
const EXPECTED_KIND = {
  text: 'text',
  label: 'text',
  number: 'text',
  clock: 'text',
  ring: 'shape',
  gauge: 'shape',
  dots: 'shape',
  apps: 'apps',
  widget: 'widget',
  image: 'image',
  photo: 'image',
}
check(
  composedFace.children.map((node) => node.kind).join(',') ===
    migratedFace.blocks.map((block) => EXPECTED_KIND[block.type] ?? 'shape').join(','),
  'the composed kinds follow document order and the block-type table',
)
/* A ring squares its box on the shorter side and centres it, so a gauge paints a circle rather than the cell's
   ellipse. The gate recomputes that box rather than trusting the painter. */
const ringBoxOf = (rect) => {
  const side = Math.min(rect.width, rect.height)
  const w = (side / FACE.width) * 100
  const h = (side / FACE.height) * 100
  return {
    x: ((rect.left + rect.width / 2) / FACE.width) * 100 - w / 2,
    y: ((rect.top + rect.height / 2) / FACE.height) * 100 - h / 2,
    w,
    h,
  }
}
check(
  composedFace.children.every((node, index) => {
    const block = migratedFace.blocks[index]
    const rect = blockRect(block.col, block.row, block.w, block.h)
    const box =
      node.shape === 'ring'
        ? ringBoxOf(rect)
        : {
            x: (rect.left / FACE.width) * 100,
            y: (rect.top / FACE.height) * 100,
            w: (rect.width / FACE.width) * 100,
            h: (rect.height / FACE.height) * 100,
          }
    return (
      near(node.rect.x, box.x, 1e-6) &&
      near(node.rect.y, box.y, 1e-6) &&
      near(node.rect.w, box.w, 1e-6) &&
      near(node.rect.h, box.h, 1e-6)
    )
  }),
  'every node rect is its blockRect over the 948 × 1048 face, a gauge excepted: it squares on its shorter side so it paints a circle',
)

const oneNode = coverBlockNode({ id: 'one', type: 'text', col: 1, row: 0, w: 2, h: 1, props: { text: 'A' } })
const oneRect = blockRect(1, 0, 2, 1)
check(
  near(oneNode.rect.x, (oneRect.left / FACE.width) * 100, 1e-6) &&
    near(oneNode.rect.y, (oneRect.top / FACE.height) * 100, 1e-6) &&
    near(oneNode.rect.w, (oneRect.width / FACE.width) * 100, 1e-6) &&
    near(oneNode.rect.h, (oneRect.height / FACE.height) * 100, 1e-6),
  'a block at (1,0,2,1) composes to its grid rect in percent, not a rounded cell',
)
const cellPercent = facePercent(cellRect(0, 0))
check(
  near(cellPercent.w, (cell.width / FACE.width) * 100) && near(cellPercent.h, (cell.height / FACE.height) * 100),
  'facePercent converts a cell with the same arithmetic the gate recomputes',
)

const nodeFor = (type, props = {}, paint, style = {}) =>
  coverBlockNode({ id: `${type}-one`, type, col: 0, row: 0, w: 1, h: 1, props, ...(paint ? { paint } : {}), ...style })
const textNode = nodeFor('text', { text: 'HELLO', role: 'caption' })
check(textNode.kind === 'text' && textNode.text === 'HELLO' && textNode.role === 'caption', 'a text block composes to its own text and the role it carries')
check(nodeFor('text', { text: 'X' }).role === 'caption' && nodeFor('text', { role: 'nope' }).role === 'caption', 'a missing or unknown role reads as caption')
check(nodeFor('label', { text: 'L' }).kind === 'text', 'label composes like text, as the record’s table says')
check(nodeFor('clock').kind === 'text' && nodeFor('clock', { face: 'digital', scale: 2 }).text === '', 'a clock composes to text without inventing a time')
check(nodeFor('clock').role === 'title', 'a clock reads as the title role')
check(nodeFor('text').style?.size === 40 && nodeFor('text').style?.weight === 600, 'a text piece takes the prototype’s 40 / 600 defaults')
check(nodeFor('text', { size: 43, weight: 700 }).style?.size === 43 && nodeFor('text', { size: 43, weight: 700 }).style?.weight === 700, 'a text piece paints at the size and weight it carries')
check(nodeFor('text', { size: 0 }).style?.size === 1, 'a nonsense size is clamped instead of painted')
check(nodeFor('number', { text: '0' }).kind === 'text' && nodeFor('number', { text: '0' }).text === '0', 'a number piece composes to its digits, not the quiet tile')
check(nodeFor('number').role === 'display' && nodeFor('number').style?.size === 96, 'a number reads as display type at the prototype’s 96 default')
check(nodeFor('number', { size: 43 }).style?.size === 43 && nodeFor('number', { size: 43 }).style?.lineHeight === 0.86, 'a number takes the 43-unit size its piece carries, on the display line height')
check(nodeFor('starfield').shape === 'rect', 'a type the face still does not know composes to the quiet tile')

/* 12b. Paint becomes ink on the node */
check(coverPaintColour(solid('paper')) === '#ECEAE2' && coverPaintColour(solid('accent')) === COVER_COLOURS.orange, 'paper and accent resolve to the face’s own colours')
check(coverPaintColour(solid('none')) === 'transparent' && coverPaintColour(solid('#1B1B1D')) === '#1B1B1D', 'none paints nothing and a hex stays itself')
check(coverPaintColour(undefined) === undefined, 'a piece with no paint resolves to no colour, not a guess')
check(nodeFor('rect', {}, solid('#1B1B1D')).fill === '#1B1B1D', 'a rect paints the fill its piece carries')
check(nodeFor('rect', {}, solid('accent')).fill === COVER_COLOURS.orange, 'an accent rect paints the face’s orange')
check(nodeFor('rect').fill === 'transparent', 'an unpainted rect paints nothing, as the prototype’s shape case does')
check(nodeFor('text', { text: 'TUNE' }, solid('#121212')).style?.color === '#121212', 'a text piece is inked by its paint')
check(
  nodeFor('text', { text: 'STEPS' }).style?.color === COVER_THEMES.ink.paper,
  'a word with no paint takes the paper of the colour behind it, so a piece over a fill is not left on one root ink',
)
check(nodeFor('ring', { value: 64 }, solid('accent')).fill === COVER_COLOURS.orange, 'a ring carries its paint as its arc ink')
check(nodeFor('image').assetId === COVER_IMAGE_FALLBACK && (nodeFor('image').src ?? '').endsWith('great-wave-cover.webp'), 'an assetless image resolves to the bundled photo')
check(nodeFor('image', { assetId: 'sea' }).src === undefined, 'an asset the bundle does not ship has no URL rather than a broken one')
check(coverImageUrl('wall-great-wave') === coverImageUrl(COVER_IMAGE_FALLBACK), 'the image map is read through the one resolver')

check(COVER_BLOCK_RADIUS === 34 && coverQuiet(0.14) === 'rgba(236,234,226,0.14)', 'the block radius and the quiet channel are the prototype’s own values')
check(nodeFor('rect').radius === COVER_BLOCK_RADIUS, 'a rect with no corner of its own takes Ink’s 34 px block radius')
check(
  nodeFor('rect', {}, solid('accent'), { radius: 26 }).radius === 26 && nodeFor('image', {}, undefined, { radius: 8 }).radius === 8,
  'a piece’s own corner wins on a tile and on a photo',
)
check(nodeFor('image').radius === COVER_BLOCK_RADIUS, 'a photo with no corner takes the same block radius')
/* P8: the framing rows the registry binds to a selected photo, composed onto the node the painter draws. */
const framedPhoto = nodeFor('image', { crop: 150, focalPoint: 30, mask: 'circle', palette: '#C08A5A', textScrim: true })
check(
  framedPhoto.crop === 150 && framedPhoto.focus === 30 && framedPhoto.mask === 'circle' && framedPhoto.palette === '#C08A5A' && framedPhoto.scrim === true,
  'a photo carries the crop, focus, mask, tone and scrim its piece names',
)
const plainPhoto = nodeFor('image', { crop: 100, focalPoint: 50, mask: 'none', palette: 'not-a-colour', textScrim: false })
check(
  plainPhoto.crop === undefined && plainPhoto.focus === undefined && plainPhoto.mask === undefined && plainPhoto.palette === undefined && plainPhoto.scrim === undefined,
  'a photo at the frame’s own defaults composes exactly the node it did before the fields existed',
)
/** One photo piece on an otherwise bare starter face, painted — what a shaping mask or a scrim actually writes. */
const renderedPhoto = (props) =>
  renderToStaticMarkup(
    createElement(CoverFace, {
      doc: { ...starterCover(), blocks: [{ id: 'i', type: 'image', col: 0, row: 0, w: 2, h: 2, props }] },
    }),
  )
/** The painted photo's own tag, so a mask is read on the frame rather than on whatever else shares the face. */
const photoTag = (markup) => markup.match(/<div[^>]*data-render-image[^>]*>/)?.[0] ?? ''
/** The picture inside that frame: the crop, the fit and the focal point are its own. */
const photoImg = (markup) => markup.match(/<img[^>]*alt=""[^>]*>/)?.[0] ?? ''
const framedFace = renderedPhoto({ crop: 150, focalPoint: 30, mask: 'circle', palette: '#C08A5A', textScrim: true })
check(
  photoImg(framedFace).includes('object-fit:cover') &&
    photoImg(framedFace).includes('object-position:30% center') &&
    photoImg(framedFace).includes('transform:scale(1.5)') &&
    framedFace.includes('background:#C08A5A') &&
    framedFace.includes('mix-blend-mode:color') &&
    framedFace.includes('linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,.45) 38%, rgba(0,0,0,0) 70%)'),
  'the painter draws the framed photo as a zoomed, focused frame with its tone and scrim layered over it',
)
const circleTag = photoTag(framedFace)
const archTag = photoTag(renderedPhoto({ mask: 'arch' }))
check(
  circleTag.includes('clip-path:circle(closest-side)') &&
    !circleTag.includes('border-radius:999px') &&
    archTag.includes('border-radius:999px 999px 0 0') &&
    !archTag.includes('clip-path'),
  'a circle mask cuts a circle from a frame of any shape, and an arch keeps its rounded top and square base',
)
/* A crop must fill the frame whichever way it is shaped: `object-fit: cover` on both axes, not a background size on
   one, which left the lower half of a tall frame empty. */
/* P9: the three motion rows — the piece's own tween, the delay before it starts, and the node it moves. */
const timedFace = renderToStaticMarkup(
  createElement(CoverFace, {
    doc: {
      ...starterCover(),
      blocks: [
        { id: 't', type: 'text', col: 0, row: 0, w: 2, h: 1, props: { text: 'A' }, motion: 'breathe', motionSpec: { dur: 3000, ease: 'linear', delay: 500 } },
      ],
    },
  }),
)
check(
  timedFace.includes('animation-duration:calc(3000ms / var(--cover-motion-speed,1))') &&
    timedFace.includes('animation-timing-function:linear') &&
    timedFace.includes('animation-delay:500ms') &&
    timedFace.includes('--cover-motion-dur:4s') &&
    COVER_MOTION_DUR.breathe === 4000,
  'a motion carries the duration, easing and start its piece names, and the stylesheet takes each motion’s step from the same table',
)
const aimedFace = renderToStaticMarkup(
  createElement(CoverFace, {
    doc: {
      ...starterCover(),
      blocks: [
        { id: 'a', type: 'text', col: 0, row: 0, w: 2, h: 1, props: { text: 'A' }, motion: 'breathe', motionSpec: { target: 'b' } },
        { id: 'b', type: 'text', col: 0, row: 1, w: 2, h: 1, props: { text: 'B' } },
      ],
    },
  }),
)
const aimedTag = (id) => aimedFace.match(new RegExp(`<div[^>]*data-cover-block="${id}"[^>]*>`))?.[0] ?? ''
check(
  aimedTag('b').includes('data-cover-motion="breathe"') && !aimedTag('a').includes('data-cover-motion'),
  'a motion aimed at another piece moves that piece and leaves the piece that names it still',
)
check(
  setBlockMotionSpec(starterCover(), 'p9', { dur: 3000, target: 'p3' }).blocks.find((block) => block.id === 'p9').motionSpec.dur === 3000 &&
    !('motionSpec' in setBlockMotionSpec(starterCover(), 'p9', { dur: undefined }).blocks.find((block) => block.id === 'p9')),
  'a tween set to nothing is dropped, so a piece that names no move carries no spec',
)
/* A gauge with no reading paints the fallback its piece carries, in place of the value its own fields declare. */
const ringFace = (props, live) =>
  coverScreenNode({ v: COVER_DOC_VERSION, bg: '#121212', blocks: [{ id: 'r', type: 'ring', col: 0, row: 0, w: 2, h: 2, props }], dock: [] }, live).children[0]
check(
  ringFace({ value: 64, fallbackValue: 30 }).ring.value === 30 &&
    ringFace({ value: 64, fallbackValue: 30 }).ring.max === 100 &&
    ringFace({ value: 64 }).ring.value === 64 &&
    ringFace({ value: 64, fallbackValue: 30 }, { r: { percent: 80 } }).ring.value === 80,
  'a gauge with no reading paints its fallback, a gauge with none keeps its own value, and a reading still wins',
)
check(
  photoImg(renderedPhoto({ crop: 150 })).includes('object-fit:cover') &&
    photoImg(renderedPhoto({ crop: 150 })).includes('transform:scale(1.5)') &&
    !photoImg(renderedPhoto({ crop: 150, fit: 'contain' })).includes('transform') &&
    photoTag(renderedPhoto({ crop: 150 })).includes('overflow:hidden') &&
    !photoTag(renderedPhoto({ crop: 150 })).includes('background-size'),
  'a cropped photo fills the frame at any shape — tall or wide — with no empty band left under it',
)
check(nodeFor('text', {}, undefined, { radius: 26 }).radius === undefined, 'text keeps square corners, as the prototype’s text case does')
check(nodeFor('dots').radius === undefined && nodeFor('ring').radius === undefined, 'the dot row and the ring take no corner')
check(nodeFor('text', { va: 'bottom' }).style?.va === 'bottom' && nodeFor('text', { va: 'mid' }).style?.va === undefined, 'a text piece carries the edge it names, and mid is the centred default')
check(
  nodeFor('text', {}, undefined, { opacity: 0.5 }).opacity === 0.5 && nodeFor('rect', {}, undefined, { opacity: 1 }).opacity === 1,
  'an alpha is carried exactly as the piece has it',
)

const ringNode = nodeFor('ring', { value: 64, thickness: 8 })
check(ringNode.ring.track === coverQuiet(0.14), 'the ring carries the faint track the prototype draws under its arc')
check(
  ringNode.shape === 'ring' && ringNode.ring.value === 64 && ringNode.ring.max === 100 && ringNode.ring.thickness === 8,
  'a ring composes to the ring variant with its value, a 100 max and its thickness',
)
check(nodeFor('ring', { value: 3, max: 0 }).ring.max === 0, 'a ring keeps the max it was given rather than forcing 100')
check(
  near(((nodeFor('ring').rect.w / 100) * FACE.width), ((nodeFor('ring').rect.h / 100) * FACE.height), 1e-6),
  'a ring squares its box on the shorter side, so a gauge in a wide cell paints a circle and not the cell’s ellipse',
)
check(nodeFor('gauge', { value: 1 }).shape === 'ring', 'gauge composes to the same ring variant')
const dotsNode = nodeFor('dots', { count: 5, on: 2 })
check(dotsNode.shape === 'dots' && dotsNode.dots.count === 5 && dotsNode.dots.on === 2, 'a dots block composes to the dots variant with its count and lit count')
check(nodeFor('dots').dots.count === 0, 'a dots block with no count composes to an unlit row rather than a guessed count')
check(nodeFor('dots').fill === COVER_THEMES.ink.paper, 'an unpainted dots piece is inked with the paper behind it too')
check(nodeFor('dots', { text: '8:38' }).dots.text === '8:38', 'a dots block carries the text the prototype draws as a matrix')
check(
  composedFace.children.some((node) => node.shape === 'dots' && node.dots.text === '8:38'),
  'the migrated dots piece composes with the text it actually carries',
)
check(nodeFor('widget', { widgetId: 'lumen.weather', size: 'wide' }).kind === 'widget', 'a widget block composes to the widget its id resolves to')
check(nodeFor('widget').kind === 'shape', 'a widget block with no id composes to the quiet tile, not a nameless widget')
check(
  nodeFor('apps').kind === 'apps' && nodeFor('apps').page === 'grid' && nodeFor('apps', { page: 'list' }).page === 'list',
  'an apps block composes to apps with its page',
)
const imageNode = nodeFor('image', { assetId: 'sea', fit: 'contain' })
check(imageNode.kind === 'image' && imageNode.assetId === 'sea' && imageNode.fit === 'contain', 'an image block composes with its asset and fit')
check(nodeFor('image').assetId === 'wall-great-wave' && nodeFor('image').fit === 'cover', 'an image with no asset keeps the renderer’s existing fallback')
check(
  coverScreenNode({ v: COVER_DOC_VERSION, bg: '#121212', blocks: [], dock: [] }).children.length === 0,
  'an empty face composes to a group with no children, so Face keeps its own empty hint',
)

const paintBlock = (node) => renderToStaticMarkup(createElement(NodeSurface, { nodes: [node] }))
const ringMarkup = paintBlock(ringNode)
check(
  ringMarkup.includes('data-render-shape="ring"') && ringMarkup.includes('data-cover-ink') && ringMarkup.includes('conic-gradient') && ringMarkup.includes('230.4deg'),
  'the ring paints 64 % of the arc, through the scoped ink',
)
check(ringMarkup.includes('calc(100% - 8px)'), 'the ring’s depth is the props thickness, not a literal')
const dotsMarkup = paintBlock(dotsNode)
check(dotsMarkup.includes('data-render-shape="dots"') && (dotsMarkup.match(/<span/g) ?? []).length === 5, 'a five-dot block paints five dots')
check((dotsMarkup.match(/opacity:0\.24/g) ?? []).length === 3, 'two of the five dots are lit and three are dim')
const matrixDots = paintBlock(nodeFor('dots', { text: '8:38' }))
const matrixCircles = (matrixDots.match(/<circle/g) ?? []).length
check(
  matrixDots.includes('<svg') && matrixCircles > 20 && matrixCircles < 200,
  'dots with text paints the 5 × 7 matrix of 8:38, not an empty row',
)
check(matrixDots.includes('xMidYMid meet'), 'the matrix centres in its piece, so a clock on a pill or in a ring is not pinned left')
check(paintBlock(nodeFor('dots', { count: 3, on: 1, text: '12:00' })).includes('<svg'), 'text wins over the count row when a block carries both')
const hugeDots = paintBlock(nodeFor('dots', { count: 1e9, on: 1e9 }))
check((hugeDots.match(/<span/g) ?? []).length === 12, 'oversized paint data paints twelve dots, not a million spans')
const hugeRing = paintBlock(nodeFor('ring', { value: 1e9, max: 1, thickness: 1e9 }))
check(hugeRing.includes('360deg') && hugeRing.includes('calc(100% - 24px)'), 'an oversized ring is clamped to one full turn and the thickness ceiling')
const accentRing = paintBlock(nodeFor('ring', { value: 25 }, solid('accent')))
check(accentRing.includes('color:#FF5C30') && accentRing.includes('90deg'), 'the ring paints its arc in the paint its piece carries')
const paperDots = paintBlock(nodeFor('dots', { text: '8:38' }, solid('paper')))
check(paperDots.includes('color:#ECEAE2') && paperDots.includes('fill="currentColor"'), 'the dots matrix is inked by its piece')
const accentRect = paintBlock(nodeFor('rect', {}, solid('accent')))
check(accentRect.includes('background:#FF5C30'), 'the rect paints its accent fill')
const unpaintedRect = paintBlock(nodeFor('rect'))
check(unpaintedRect.includes('background:transparent'), 'the unpainted rect paints nothing instead of currentColor')
const sizedText = paintBlock(nodeFor('text', { text: 'GOAL 64%', size: 43, weight: 600 }, solid('#9A948B')))
check(
  sizedText.includes('font-size:43px') &&
    sizedText.includes('font-weight:600') &&
    sizedText.includes('color:#9A948B') &&
    sizedText.includes('padding:0 32px') &&
    sizedText.includes('letter-spacing:-0.02em') &&
    sizedText.includes('line-height:1.05') &&
    sizedText.includes('white-space:nowrap'),
  'the text paints at its own size, weight, ink and inset',
)
check(paintBlock(nodeFor('text', { text: 'STEPS', size: 22 })).includes('padding:0 24px'), 'a 22-unit label keeps the prototype’s 24-unit inset floor')
const defaultText = paintBlock(nodeFor('text', { text: 'X' }))
check(
  defaultText.includes('font-size:40px') && defaultText.includes('color:#ECEAE2'),
  'a text piece with no paint and no size paints the 40 default in the paper behind it',
)
check(
  paintBlock(nodeFor('image')).includes('<img') && paintBlock(nodeFor('image')).includes('object-fit:cover'),
  'the image paints its resolved URL as a picture that fills the frame',
)
check(!paintBlock(nodeFor('image', { assetId: 'sea' })).includes('<img'), 'an image with no bundled asset paints the box it always did')

/* 13. The corners, the alphas and the text edge paint */
const cornerRect = paintBlock(nodeFor('rect', {}, solid('accent'), { radius: 26 }))
check(cornerRect.includes('border-radius:26px'), 'the accent tile paints the 26 px corner its piece carries')
check(paintBlock(nodeFor('rect', {}, solid('#1B1B1D'))).includes('border-radius:34px'), 'a tile with no corner paints the 34 px block radius, not the painter’s 12')
check(paintBlock(nodeFor('image')).includes('border-radius:34px'), 'the photo tile paints the block radius')
check(paintBlock(nodeFor('rect', {}, solid('accent'), { opacity: 0.5 })).includes('opacity:0.5'), 'a tile paints the alpha its piece carries')
const bottomNumber = paintBlock(nodeFor('number', { text: '0', size: 43, va: 'bottom' }))
check(
  bottomNumber.includes('align-items:flex-end') && bottomNumber.includes('padding:24px 32px'),
  'a bottom-aligned reading sits on its block’s bottom edge inside the 24 px floor',
)
check(paintBlock(nodeFor('text', { text: 'STEPS', size: 22, va: 'top' })).includes('align-items:flex-start'), 'a top-aligned label sits on the top edge')
check(!paintBlock(nodeFor('number', { text: '0', size: 43 })).includes('align-items:flex-end'), 'a reading with no edge stays centred')
check(ringMarkup.includes('background-color:rgba(236,234,226,0.14)'), 'the ring paints its faint track beneath the arc')

/* 14. P5 step 6: the cell editor's arithmetic, its one key, and the drag that persists by cell */
const firstCell = cellRect(0, 0)
const insideCell = cellAt(firstCell.left + 1, firstCell.top + 1)
check(insideCell.col === 0 && insideCell.row === 0, 'a point inside a cell maps back to that cell')
const middleCell = cellRect(4, 2)
const insideMiddle = cellAt(middleCell.left + middleCell.width / 2, middleCell.top + middleCell.height / 2)
check(insideMiddle.col === 4 && insideMiddle.row === 2, 'the middle of a cell maps back to the same cell, not a neighbour')
const inGap = cellAt(firstCell.left + firstCell.width + GRID.gap / 2, firstCell.top + 1)
check(inGap.col === 1 && inGap.row === 0, 'a point in the 14 px gap rounds to the nearer cell, so a drag never falls between cells')
const offGrid = cellAt(-100, -100)
const pastGrid = cellAt(FACE.width, FACE.height)
check(
  offGrid.col === 0 && offGrid.row === 0 && pastGrid.col === GRID.cols - 1 && pastGrid.row === GRID.rows - 1,
  'a point outside the grid is clamped to the nearest edge cell',
)

const dragFace = readCover(driver).doc
const blockOf = (doc, id) => doc.blocks.find((block) => block.id === id)
const movedOne = moveBlock(dragFace, 'p6', 1, 0)
check(blockOf(movedOne, 'p6').col === 1 && blockOf(movedOne, 'p6').row === 0, 'a block moves by the whole cells a drag asks for')
check(blockOf(dragFace, 'p6').col === 0, 'the document a gesture started from is not mutated')
check(
  blockOf(movedOne, 'p6').w === 4 && blockOf(movedOne, 'p6').h === 3 && blockOf(movedOne, 'p6').props === blockOf(dragFace, 'p6').props,
  'a move keeps the block’s span and its paint data',
)
const movedPast = moveBlock(dragFace, 'p6', 9, 9)
check(blockOf(movedPast, 'p6').col === 2 && blockOf(movedPast, 'p6').row === 3, 'a drag past the edge stops at the last cell the block fits in')
const movedBack = moveBlock(dragFace, 'p6', -9, -9)
check(blockOf(movedBack, 'p6').col === 0 && blockOf(movedBack, 'p6').row === 0, 'a drag past the top-left stops at cell 0,0')
const grownPast = resizeBlock(dragFace, 'p6', 9, 9)
check(blockOf(grownPast, 'p6').w === 6 && blockOf(grownPast, 'p6').h === 6, 'a resize stops at the grid edge')
const shrunkPast = resizeBlock(dragFace, 'p9', -9, -9)
check(blockOf(shrunkPast, 'p9').w === 1 && blockOf(shrunkPast, 'p9').h === 1, 'a resize keeps at least one cell')
check(blockOf(shrunkPast, 'p9').col === blockOf(dragFace, 'p9').col, 'a resize grows from the block’s own top-left corner')
const refusesEdit = (run) => {
  try {
    run()
    return false
  } catch {
    return true
  }
}
check(
  refusesEdit(() => moveBlock(dragFace, 'nope', 1, 1)) && refusesEdit(() => resizeBlock(dragFace, 'nope', 1, 1)),
  'an unknown block is refused rather than silently ignored',
)

const editorDriver = memoryDriver()
const layoutKey = 'lumen.layout.v1'
const layoutBytes = JSON.stringify({ v: 1, kind: 'layout', surface: 'cover', doc: { screens: { home: { layers: [] } } } })
editorDriver.set(layoutKey, layoutBytes)
check(writeCover(editorDriver, movedOne).ok, 'the edited face writes through the cover store')
check(blockOf(readCover(editorDriver).doc, 'p6').col === 1, 'the block reads back at the cell it was dragged to, through the store')
check(editorDriver.get(layoutKey) === layoutBytes, 'a face edit leaves lumen.layout.v1 byte-identical')

/* 14a. The studio shell, which is step 1 of the brief in docs/agents/cover-os.md */
const studioMarkup = renderToStaticMarkup(
  createElement(Studio, { initial: migratedFace, save: () => ({ ok: true, errors: [] }), onOpenApp: () => {}, onDone: () => {} }),
)
check(
  (studioMarkup.match(/data-cover-hit=/g) ?? []).length === migratedFace.blocks.length &&
    (studioMarkup.match(/tabindex="0"/g) ?? []).length === migratedFace.blocks.length + 1,
  'the preview lays one focusable hit rect per piece, and the tablist keeps exactly one tab in the tab order',
)
check(
  studioMarkup.includes('data-cover-topbar') &&
    studioMarkup.includes('data-cover-back=""') &&
    studioMarkup.includes('data-cover-switch="cover" aria-pressed="true"') &&
    /data-cover-switch="main"[^>]*aria-disabled="true"/.test(studioMarkup) &&
    studioMarkup.includes('data-cover-play=""'),
  'the top bar carries Back, the Cover / Main switch and Play, and a render with no surface handler keeps Main inert',
)
const switchedMarkup = renderToStaticMarkup(
  createElement(Studio, {
    initial: migratedFace,
    save: () => ({ ok: true, errors: [] }),
    onOpenApp: () => {},
    onDone: () => {},
    onSurface: () => {},
  }),
)
check(
  /data-cover-switch="cover"[^>]*aria-pressed="true"/.test(switchedMarkup) &&
    /data-cover-switch="main"[^>]*aria-pressed="false"/.test(switchedMarkup) &&
    !/data-cover-switch="main"[^>]*disabled=/.test(switchedMarkup) &&
    (switchedMarkup.match(/data-surface-switch=/g) ?? []).length === 1 &&
    (switchedMarkup.match(/data-cover-switch=/g) ?? []).length === 2,
  'with a surface handler both sides of the one switch are live, exactly two, and only the screen being edited is pressed',
)
check(
  studioMarkup.includes('data-cover-preview') &&
    studioMarkup.includes('data-cover-face') &&
    /data-cover-safe=""[^>]*border:1px dashed/.test(studioMarkup),
  'the preview paints the real face inside the editor, with the 36 px safe margin drawn on it',
)
check(
  studioMarkup.includes('data-cover-sheet="open"') &&
    studioMarkup.includes('data-cover-grab') &&
    ['face', 'layers', 'edit', 'add'].every((id) => studioMarkup.includes(`data-cover-tab="${id}"`)),
  'the sheet is part of the layout and carries the four tabs b87 has — Face, Layers, Edit and +',
)
check(
  (studioMarkup.match(/role="tab"[^>]*aria-selected="/g) ?? []).length === 4 &&
    studioMarkup.includes('role="tabpanel"') &&
    !/data-cover-tab="[a-z]+"[^>]*aria-pressed/.test(studioMarkup),
  'the strip is a real tablist: aria-selected on every tab, a panel they control, and no aria-pressed on a tab',
)
check(
  /data-cover-status="[^"]*" role="status"[^>]*aria-live="polite"/.test(studioMarkup) &&
    studioMarkup.includes('class="cover-skip"') &&
    studioMarkup.includes('role="main"'),
  'the save line is a live region in the grab strip, the screen is the main landmark, and the preview can be skipped',
)
check(
  ['shuffle', 'undo', 'redo', 'done'].every((id) => studioMarkup.includes(`data-cover-${id}=""`)) &&
    /data-cover-undo=""[^>]*disabled=""/.test(studioMarkup) &&
    /data-cover-redo=""[^>]*disabled=""/.test(studioMarkup),
  'the bottom bar carries Shuffle, Undo, Redo and Done, and the history buttons start disabled',
)
check(
  ADD_TILES.every((tile) => studioMarkup.includes(`data-cover-piece="${tile.id}"`)) &&
    studioMarkup.includes(`${ADD_TILES.length} of 40`),
  'the + tab offers a tile for every piece the library adds, and counts them against the 40',
)
check(
  !studioMarkup.includes('data-cover-shelf') && !studioMarkup.includes('data-cover-editor-bar'),
  'the toolbar and its shelf are gone, so nothing covers the chrome the sheet now owns',
)
const editorSource = readFileSync(new URL('../src/os/cover/Studio.tsx', import.meta.url), 'utf8')
check(
  editorSource.includes('data-cover-theme={id}') &&
    editorSource.includes('COVER_THEME_IDS.map') &&
    editorSource.includes('onClick={() => onTheme(id)}') &&
    editorSource.includes('data-cover-layer=') &&
    editorSource.includes('data-cover-tap=""') &&
    editorSource.includes('>No app<') &&
    editorSource.includes('Paper, Sea and Bloom come with a later step.'),
  'the Face tab offers every theme this build carries — Ink and Clay — and Layers and Edit still do their jobs',
)
check(
  /preview\.current\?\.getBoundingClientRect\(\)[\s\S]{0,160}cellAt\(/.test(editorSource) &&
    editorSource.includes('moveBlock(active.base, active.id, dCol, dRow)') &&
    editorSource.includes('resizeBlock(active.base, active.id, dCol, dRow)') &&
    editorSource.includes('inset: 36 * fit'),
  'a drag reads the cell under the pointer and moves in whole cells, and the safe margin is the face’s own 36 px at the preview’s scale',
)
check(
  /data-cover-handle=\{selectedBlock\.id\}\s+aria-hidden/.test(editorSource) &&
    !/data-cover-handle=\{block\.id\}\s+role=/.test(editorSource) &&
    editorSource.includes('event.shiftKey ? resizeBlock(doc, block.id, delta[0], delta[1])'),
  'the resize handle is a pointer-only sibling of the piece, and Shift with the arrow keys resizes from the piece itself',
)
/* The face's corners are a 78 px arc: at h from the edge the arc's x is r - sqrt(r² - (r - h)²). Both
   bars hold their controls inside 40 px, clear of the arc at the controls' own edges. */
const cornerArcX = (r, h) => r - Math.sqrt(r * r - (r - h) * (r - h))
check(
  (studioMarkup.match(/padding:0 40px/g) ?? []).length >= 2 &&
    cornerArcX(FACE.cornerRadius, 10) < 40 &&
    cornerArcX(FACE.cornerRadius, 14) < 40,
  `both bars clear the face’s ${FACE.cornerRadius} px corners: the arc is at x ${cornerArcX(FACE.cornerRadius, 10).toFixed(1)} at the top controls’ line and ${cornerArcX(FACE.cornerRadius, 14).toFixed(1)} at the bottom buttons’`,
)

/* The editor's undo history, exercised as arithmetic rather than read as source. */
const histBase = starterCover()
const histMoved = moveBlock(histBase, 'p9', 1, 0)
const afterEdit = remember(EMPTY_HISTORY, histBase)
const backToIt = undo(afterEdit, histMoved)
check(
  backToIt?.doc === histBase && backToIt.history.past.length === 0 && backToIt.history.future.length === 1,
  'undo hands back the document the edit replaced, and the edited one becomes the redo step',
)
const forwardAgain = backToIt && redo(backToIt.history, backToIt.doc)
check(
  forwardAgain?.doc === histMoved && forwardAgain.history.past.length === 1 && forwardAgain.history.future.length === 0,
  'redo hands the edited document back and returns it to the undo side',
)
check(
  undo(EMPTY_HISTORY, histBase) === null && redo(EMPTY_HISTORY, histBase) === null,
  'nothing to undo or redo answers null instead of an empty document',
)
check(
  backToIt !== null && remember(backToIt.history, backToIt.doc).future.length === 0,
  'an edit after an undo drops the steps it branched away from',
)

/* The five edits the request names, each one step, back to the start and forward again. */
const histEdits = [
  (doc) => moveBlock(doc, 'p9', 1, 0),
  (doc) => moveBlock(doc, 'p9', 0, 1),
  (doc) => addBlock(doc, 'ring').doc,
  (doc) => linkBlock(doc, 'p9', 'notes'),
  (doc) => removeBlock(doc, 'p9'),
]
let histStack = EMPTY_HISTORY
let histDoc = starterCover()
const histSnapshots = []
for (const edit of histEdits) {
  histStack = remember(histStack, histDoc)
  histDoc = edit(histDoc)
  histSnapshots.push(histDoc)
}
let histRewound = histDoc
let histBack = 0
for (let step = undo(histStack, histRewound); step; step = undo(step.history, step.doc)) {
  histStack = step.history
  histRewound = step.doc
  histBack += 1
}
check(
  histBack === histEdits.length && JSON.stringify(histRewound) === JSON.stringify(starterCover()),
  'a move, a nudge, an add, a link and a remove are five steps that undo back to the document they started from',
)
let histForward = histRewound
let histAhead = 0
for (let step = redo(histStack, histForward); step; step = redo(step.history, step.doc)) {
  histStack = step.history
  histForward = step.doc
  histAhead += 1
}
check(
  histAhead === histEdits.length && JSON.stringify(histForward) === JSON.stringify(histSnapshots[histSnapshots.length - 1]),
  'redo walks the same steps forward to the document the last edit produced',
)
const histCapped = Array.from({ length: HISTORY_LIMIT + 10 }, () => starterCover()).reduce((stack, doc) => remember(stack, doc), EMPTY_HISTORY)
check(histCapped.past.length === HISTORY_LIMIT, `the history keeps the last ${HISTORY_LIMIT} steps and no more`)
check(
  (editorSource.match(/remember\(stack, /g) ?? []).length === 29 && editorSource.includes('remember(stack, active.base)'),
  'every edit records the document it replaces — a drag its gesture start, and a nudge, an add, a shuffle, a remove, a link, a bind, a Full at, a piece’s own prop, its paint and its More corner and alpha, the face’s theme, its background, its fill, its type art, its multi-select, its reference, its tap floor, its frame and effect budgets, a dock slot, a gesture, a motion and its tween, a rule, the one speed, a critique and a plugin slot, at the document before them',
)
check(
  /event\.metaKey \|\| event\.ctrlKey/.test(editorSource) &&
    editorSource.includes("key === 'z'") &&
    editorSource.includes('event.shiftKey') &&
    editorSource.includes("key === 'y'"),
  'Ctrl/Cmd+Z undoes and Shift+Ctrl/Cmd+Z or Ctrl+Y redoes, and a text field keeps its own history',
)
check(
  editorSource.includes('data-cover-undo=""') &&
    editorSource.includes('data-cover-redo=""') &&
    /disabled=\{!history\.past\.length\}/.test(editorSource) &&
    /disabled=\{!history\.future\.length\}/.test(editorSource) &&
    editorSource.includes("onClick={() => step('back')}") &&
    editorSource.includes("onClick={() => step('forward')}") &&
    editorSource.includes("direction === 'back' ? 'Undone' : 'Redone'"),
  'the toolbar’s two arrows undo and redo through one step, disable at the ends of the history, and say which way the document moved',
)
check(
  /const step = useCallback\(\s*\(direction: 'back' \| 'forward'\)[\s\S]{0,420}undo\(history, doc\)[\s\S]{0,90}redo\(history, doc\)/.test(
    editorSource,
  ),
  'undo and redo are one handler over the two stack operations, not two copies of the same body',
)
check(
  editorSource.includes('const SHEET_OPEN = 420') &&
    editorSource.includes('const SHEET_PEEK = 70') &&
    /const pick = useCallback[\s\S]{0,260}setSheet\('peek'\)/.test(editorSource) &&
    (editorSource.match(/setSheet\('open'\)/g) ?? []).length >= 2 &&
    editorSource.includes("setSheet(sheet === 'open' ? 'peek' : 'open')"),
  'the sheet opens at 420 px, a tab brings it up, a picked piece drops it to the 70 px peek, and the grab toggles both',
)
check(
  !editorSource.includes('setShelf') &&
    !editorSource.includes("event.key !== 'Tab'") &&
    !editorSource.includes('aria-modal'),
  'the sheet is part of the layout, not a modal: nothing traps Tab, because nothing covers the chrome',
)
check(
  /if \(event\.key === 'Escape' && playing\)[\s\S]{0,200}setPlaying\(false\)/.test(editorSource) &&
    editorSource.includes("window.addEventListener('keydown', onKey, playing)"),
  'Play is the one modal moment, and Esc leaves it; the listener only captures keys while it is on',
)
check(
  (editorSource.match(/onClick=\{onDone\}/g) ?? []).length === 2 && editorSource.includes('data-cover-done=""'),
  'Back and Done are the two ways out of the studio, and both go to the cover',
)
check(
  studioMarkup.includes('data-cover-lens=') && studioMarkup.includes('data-cover-dock='),
  'the preview paints the real face, lenses and dock included',
)

/* 15. P5 step 6b: the dock adds and removes blocks, through the same store */
const plainFace = { v: COVER_DOC_VERSION, bg: '#121212', blocks: [], dock: [] }
const sharesCell = (a, b) => !(a.col + a.w <= b.col || b.col + b.w <= a.col || a.row + a.h <= b.row || b.row + b.h <= a.row)
const emptySpot = spareCell(plainFace, 2, 1)
check(emptySpot.col === 0 && emptySpot.row === 0 && emptySpot.clear, 'an empty face takes a new 2 × 1 block in its first cell')
const takenCorner = { ...plainFace, blocks: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 2, h: 1, props: {} }] }
const nextSpot = spareCell(takenCorner, 2, 1)
check(nextSpot.col === 2 && nextSpot.row === 0 && nextSpot.clear, 'a new block takes the first slot the grid still has clear, not the first cell')
const fullFace = { ...plainFace, blocks: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 6, h: 6, props: {} }] }
const tightSpot = spareCell(fullFace, 2, 1)
check(
  tightSpot.clear === false && tightSpot.col === 0 && tightSpot.row === 0,
  'a full grid reports no clear slot instead of failing, and the block lands on the emptiest cell',
)

const beforeAdd = readCover(driver).doc
const fullSpot = spareCell(beforeAdd, 2, 1)
check(
  fullSpot.clear === false && fullSpot.col === 0 && fullSpot.row === 0,
  'the fixture’s face fills the grid, so the dock reports no clear slot and takes the emptiest cell',
)
const added = addBlock(beforeAdd)
const addedBlock = blockOf(added.doc, added.id)
check(
  added.doc.blocks.length === beforeAdd.blocks.length + 1 && added.clear === false,
  'the dock adds a block even on a full grid, as the prototype’s findSpot does',
)
check(
  addedBlock?.type === 'rect' && addedBlock.w === 2 && addedBlock.h === 1 && addedBlock.paint?.value === 'paper',
  'the added block is the prototype’s default piece: a 2 × 1 paper rectangle',
)
check(
  addedBlock.col === 0 && addedBlock.row === 0 && added.doc.blocks.filter((block) => sharesCell(addedBlock, block)).length === 2,
  'the added block lands on the emptiest cell and overlaps only the block it was put on',
)
check(
  added.id === 'p12' && new Set(added.doc.blocks.map((block) => block.id)).size === added.doc.blocks.length,
  'the new id continues the p-numbering and repeats none',
)
const vacated = removeBlock(beforeAdd, 'p10')
const clearSpot = spareCell(vacated, 2, 1)
check(
  clearSpot.clear && clearSpot.col === 0 && clearSpot.row === 5,
  'removing a block leaves a clear 2 × 1 slot, and the dock takes it before an occupied one',
)
const readded = addBlock(vacated)
check(
  readded.clear && readded.doc.blocks.filter((block) => sharesCell(blockOf(readded.doc, readded.id), block)).length === 1,
  'an added block in a clear slot overlaps nothing, itself aside',
)
check(readded.id === 'p12', 'the id still follows the highest numbered block the face holds')
check(
  added.doc.blocks.slice(0, -1).every((block, index) => block === beforeAdd.blocks[index]),
  'adding leaves every existing block as the same object, so none is rewritten',
)
check(added.doc.bg === beforeAdd.bg && added.doc.dock === beforeAdd.dock, 'adding leaves the background and the dock row alone')

const afterRemove = removeBlock(added.doc, added.id)
check(
  afterRemove.blocks.map((block) => block.id).join(',') === beforeAdd.blocks.map((block) => block.id).join(','),
  'removing the added block restores the face’s blocks and their order',
)
check(blockOf(readded.doc, readded.id).col === 0 && blockOf(readded.doc, readded.id).row === 5, 'the added block takes the slot the removal cleared, not the first occupied one')
check(afterRemove.dock === beforeAdd.dock && afterRemove.bg === beforeAdd.bg, 'removing a block leaves the dock row alone')
check(refusesEdit(() => removeBlock(beforeAdd, 'nope')), 'removing an unknown block is refused rather than silently ignored')
const removedMiddle = removeBlock(beforeAdd, 'p5')
check(
  blockOf(removedMiddle, 'p5') === undefined && removedMiddle.blocks.length === beforeAdd.blocks.length - 1 && blockOf(removedMiddle, 'p8')?.id === 'p8',
  'removing a selected block takes only that block, not the block it overlaps',
)

const dockDriver = memoryDriver()
dockDriver.set(layoutKey, layoutBytes)
check(writeCover(dockDriver, added.doc).ok && readCover(dockDriver).doc?.blocks.length === 12, 'an added block writes through the cover store and reads back')
check(
  writeCover(dockDriver, afterRemove).ok &&
    readCover(dockDriver).doc?.blocks.map((block) => block.id).join(',') === beforeAdd.blocks.map((block) => block.id).join(','),
  'a removal writes through the cover store and reads back',
)
check(dockDriver.get(layoutKey) === layoutBytes, 'adding and removing leave lumen.layout.v1 byte-identical')
check(coverScreenNode(added.doc).children.length === added.doc.blocks.length, 'the added block composes to a node the face paints')

/* 15b. The library itself: every entry paints, validates, and lands at its own size */
check(
  BLOCK_LIBRARY.map((entry) => `${entry.type}:${entry.w}x${entry.h}`).join(',') ===
    'rect:2x1,text:2x1,number:2x1,dots:3x1,ring:2x2,image:2x2,progress:4x1,barmeter:3x2,ruler:6x1,graph:4x2,compass:2x2,level:4x1,knob:2x2,chips:4x1,stepper:4x1,toggle:2x1,slider:4x1,button:1x1,heatmap:3x2,stacked:3x2',
  'the library carries the sizes the prototype’s BLOCKS table declares, not one shape for every type',
)
const libraryFace = (type) => addBlock(plainFace, type)
const libraryKinds = BLOCK_LIBRARY.map((entry) => {
  const result = libraryFace(entry.type)
  const block = blockOf(result.doc, result.id)
  const node = coverScreenNode(result.doc).children[0]
  return `${entry.type}:${node.kind}${node.shape ? `/${node.shape}` : ''}:${validateCover(result.doc).ok}`
})
check(
  libraryKinds.join(',') ===
    'rect:shape/rect:true,text:text:true,number:text:true,dots:shape/dots:true,ring:shape/ring:true,image:image:true,progress:group:true,barmeter:group:true,ruler:group:true,graph:group:true,compass:group:true,level:group:true,knob:group:true,chips:group:true,stepper:group:true,toggle:group:true,slider:group:true,button:group:true,heatmap:group:true,stacked:group:true',
  'every library type composes to the kind the face paints it with, and validates as a document',
)
/* 15b-2. The two pieces built from the Bencho reference: a heat map and stacked bars */
const heatAdd = libraryFace('heatmap')
const heatBlock = blockOf(heatAdd.doc, heatAdd.id)
const heatCells = (doc) => coverScreenNode(doc).children[0].children.map((cell) => cell.fill)
check(
  heatBlock.type === 'heatmap' && heatBlock.w === 3 && heatBlock.h === 2 && heatBlock.props.cols === 8 && heatBlock.props.rows === 4 && heatBlock.paint?.value === 'accent',
  'a heat map lands at 3 × 2 with its columns, its rows and the accent ramp',
)
check(coverScreenNode(heatAdd.doc).children[0].children.length === 32, 'an 8 × 4 heat map paints 32 cells')
check(
  JSON.stringify(heatCells(setBlockProp(heatAdd.doc, heatAdd.id, 'value', 10))) !== JSON.stringify(heatCells(setBlockProp(heatAdd.doc, heatAdd.id, 'value', 90))),
  'a heat map at 10 % paints a different picture from one at 90 %, because the hot centre moved',
)
check(setBlockProp(heatAdd.doc, heatAdd.id, 'cols', 4).blocks[0].props.cols === 4 && setBlockProp(heatAdd.doc, heatAdd.id, 'rows', 20).blocks[0].props.rows === 8, 'the heat map’s columns and rows clamp to the range its fields declare')
check(refusesEdit(() => setBlockProp(heatAdd.doc, heatAdd.id, 'ticks', 4)), 'a prop the heat map does not declare is refused rather than stored')
const stackAdd = libraryFace('stacked')
const stackBars = (doc) => coverScreenNode(doc).children[0].children.filter((_, index) => index % 2 === 1).map((bar) => bar.rect.w)
check(
  blockOf(stackAdd.doc, stackAdd.id).props.count === 5 && coverScreenNode(stackAdd.doc).children[0].children.length === 10,
  'a five-bar stack paints a track and a bar for each of its five rows',
)
const stackWidths = stackBars(stackAdd.doc)
check(stackWidths.every((width, index) => index === 0 || width < (stackWidths[index - 1] ?? 0)), 'the stack steps down from its reading rather than repeating it')
check(
  JSON.stringify(stackBars(setBlockProp(stackAdd.doc, stackAdd.id, 'value', 30))) !== JSON.stringify(stackBars(setBlockProp(stackAdd.doc, stackAdd.id, 'value', 90))),
  'a stack at 30 % paints shorter bars than one at 90 %',
)
check(refusesEdit(() => setBlockProp(stackAdd.doc, stackAdd.id, 'rows', 4)), 'a prop the stack does not declare is refused rather than stored')
const ringAdd = libraryFace('ring')
const ringBlock = blockOf(ringAdd.doc, ringAdd.id)
check(
  ringBlock.type === 'ring' && ringBlock.w === 2 && ringBlock.h === 2 && ringBlock.props.value === 64 && ringBlock.props.thickness === 9 && ringBlock.paint?.value === 'accent',
  'a ring lands at the library’s 2 × 2 with its value, thickness and accent arc',
)
const textAdd = libraryFace('text')
check(blockOf(textAdd.doc, textAdd.id).props.text === 'Thursday' && blockOf(textAdd.doc, textAdd.id).props.size === 40, 'a text piece lands with the words and size the library gives it, not an empty tile')
check(Object.keys(libraryFace('rect').doc.blocks[0].props).length === 0 && libraryFace('image').doc.blocks[0].paint === undefined, 'a rectangle and a photo carry the empty props and the missing paint the library declares')
check(addBlock(plainFace, 'rect').doc.blocks[0].props !== BLOCK_LIBRARY[0].props, 'an added piece gets its own props object, so an edit cannot write through to the library')
check(refusesEdit(() => addBlock(plainFace, 'starfield')), 'a type the library does not carry is refused rather than added as a blank tile')
check(addBlock(plainFace).doc.blocks[0].type === BLOCK_LIBRARY[0].type, 'Add with no choice adds the library’s first type, as the dock did before the picker')
const twoByTwo = spareCell(takenCorner, 2, 2)
check(twoByTwo.col === 2 && twoByTwo.row === 0 && twoByTwo.clear, 'a 2 × 2 piece asks for a 2 × 2 slot, not the first one a 2 × 1 would fit')

/* 15c. Stage 1’s three display pieces: a progress bar, a bar meter and a ruler */
const progressAdd = libraryFace('progress')
const progressBlock = blockOf(progressAdd.doc, progressAdd.id)
check(
  progressBlock.w === 4 && progressBlock.h === 1 && progressBlock.props.value === 64 && progressBlock.props.thickness === 54 && progressBlock.props.ends === 'round',
  'a progress bar lands at the prototype’s 4 × 1 with its progress, thickness and round ends',
)
const progressNode = coverScreenNode(progressAdd.doc).children[0]
const progressTrack = progressNode.children?.[0]
const progressFill = progressNode.children?.[1]
check(
  progressNode.kind === 'group' && progressNode.children.length === 2 && progressTrack.shape === 'rect' && progressFill.shape === 'rect',
  'a progress bar composes to a track and a fill, not the quiet tile',
)
check(
  Math.abs(progressFill.rect.w - progressNode.rect.w * 0.64) < 1e-9 &&
    Math.abs(progressFill.rect.y - progressTrack.rect.y) < 1e-9 &&
    progressFill.rect.h === progressTrack.rect.h,
  'the fill is 64 % of the track’s width, on the same line and at the same thickness',
)
const squareBar = coverScreenNode(setBlockProp(progressAdd.doc, progressAdd.id, 'ends', 'square'))
check(progressFill.radius > 0 && squareBar.children[0].children[1].radius === 0, 'round ends are a pill radius and square ends are none')

const meterAdd = libraryFace('barmeter')
const meterBlock = blockOf(meterAdd.doc, meterAdd.id)
check(
  meterBlock.w === 3 && meterBlock.h === 2 && meterBlock.props.value === 64 && meterBlock.props.count === 10 && meterBlock.props.vertical === true,
  'a bar meter lands at 3 × 2 with ten segments and a vertical reading',
)
const meterNode = coverScreenNode(meterAdd.doc).children[0]
check(meterNode.kind === 'group' && meterNode.children.length === 10, 'a bar meter composes to one rect per segment')
check(
  meterNode.children.slice(0, 6).every((child) => child.fill === meterNode.children[0].fill) &&
    meterNode.children[6].fill !== meterNode.children[0].fill,
  'at 64 % six of ten segments are lit, and the rest stay on the track',
)
check(
  meterNode.children[1].rect.y > meterNode.children[0].rect.y && meterNode.children[1].rect.x === meterNode.children[0].rect.x,
  'a vertical meter stacks its segments down the piece',
)
const flatMeter = coverScreenNode(setBlockProp(meterAdd.doc, meterAdd.id, 'vertical', false)).children[0]
check(
  flatMeter.children[1].rect.x > flatMeter.children[0].rect.x && flatMeter.children[1].rect.y === flatMeter.children[0].rect.y,
  'a horizontal meter lays them across it',
)

const rulerAdd = libraryFace('ruler')
const rulerBlock = blockOf(rulerAdd.doc, rulerAdd.id)
check(
  rulerBlock.w === 6 && rulerBlock.h === 1 && rulerBlock.props.count === 24 && rulerBlock.props.major === 6 && rulerBlock.props.thick === 2,
  'a ruler lands at 6 × 1 with 24 ticks, every sixth major and two pixels thick',
)
const rulerNode = coverScreenNode(rulerAdd.doc).children[0]
check(rulerNode.kind === 'group' && rulerNode.children.length === 26, 'a ruler composes to a baseline and count + 1 ticks, so the scale closes on both edges')
check(
  Math.abs(rulerNode.children[1].rect.h + rulerNode.children[0].rect.h - rulerNode.rect.h) < 1e-9 &&
    rulerNode.children[2].rect.h < rulerNode.children[1].rect.h &&
    rulerNode.children[2].fill !== rulerNode.children[1].fill,
  'the first tick is major — full height in the piece’s ink — and the next is half height in a quiet one',
)
check(
  rulerNode.children[1].rect.w === rulerNode.children[2].rect.w && rulerNode.children[1].rect.w < 0.5,
  'every tick is the field’s weight in face pixels wide, not a share of the piece',
)

check(blockOf(setBlockProp(progressAdd.doc, progressAdd.id, 'value', 140), progressAdd.id).props.value === 100, 'a progress above 100 is clamped, not stored')
check(blockOf(setBlockProp(progressAdd.doc, progressAdd.id, 'thickness', 55), progressAdd.id).props.thickness === 56, 'thickness rounds to its step of 2')
check(blockOf(setBlockProp(rulerAdd.doc, rulerAdd.id, 'count', 99), rulerAdd.id).props.count === 48, 'a tick count above the range is clamped to 48')
check(refusesEdit(() => setBlockProp(progressAdd.doc, progressAdd.id, 'glow', 1)), 'a prop the type does not declare is refused rather than stored')
check(refusesEdit(() => setBlockProp(progressAdd.doc, progressAdd.id, 'ends', 'pointed')), 'a choice outside the field’s options is refused')

const progressPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(progressBlock, sourcesFor('progress'), null)))
const meterPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(meterBlock, sourcesFor('barmeter'), null)))
check(
  progressPanel.includes('data-cover-fields=') &&
    progressPanel.includes('data-cover-prop="value"') &&
    progressPanel.includes('data-cover-prop="thickness"') &&
    progressPanel.includes('data-cover-prop="ends"') &&
    progressPanel.includes('Progress') &&
    progressPanel.includes('Round'),
  'the progress bar’s Edit tab renders its own Progress, Thickness and Ends controls',
)
check(
  meterPanel.includes('data-cover-prop="vertical"') && meterPanel.includes('<option value="off">Off</option>'),
  'the bar meter’s Vertical is an on/off control, not a printed value',
)
check(!rectPanel.includes('data-cover-fields='), 'a rectangle, which declares no fields, renders none of them')
const wordsAdd = addTile(plainFace, 'text')
const wordsPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(blockOf(wordsAdd.doc, wordsAdd.id), sourcesFor('text'), null)))
check(
  wordsPanel.includes('data-cover-prop="text"') && wordsPanel.includes('Words') && wordsPanel.includes('value="Thursday"'),
  'a text piece’s Words are editable, so a pill can carry the label it is for',
)
const dotsAdd = addTile(plainFace, 'dots')
const dotsPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(blockOf(dotsAdd.doc, dotsAdd.id), sourcesFor('dots'), null)))
check(
  dotsPanel.includes('data-cover-prop="count"') &&
    dotsPanel.includes('data-cover-prop="on"') &&
    dotsPanel.includes('Dots (no words)') &&
    dotsPanel.includes('Lit dots'),
  'a dot piece can paint a row of lit dots once its words are empty, which is what Sound as dots needs',
)
check(
  blockOf(setBlockProp(wordsAdd.doc, wordsAdd.id, 'text', 'Music'), wordsAdd.id).props.text === 'Music' &&
    blockOf(setBlockProp(wordsAdd.doc, wordsAdd.id, 'text', 'x'.repeat(200)), wordsAdd.id).props.text.length === COVER_TEXT_MAX &&
    refusesEdit(() => setBlockProp(wordsAdd.doc, wordsAdd.id, 'text', 42)),
  `the Words field stores the label, cuts it to the ${COVER_TEXT_MAX} a face label holds, and refuses a non-string`,
)

/* 15d. Stage 1’s second display batch: a graph, a compass and a level */
const graphAdd = addTile(plainFace, 'graph')
const graphBlock = blockOf(graphAdd.doc, graphAdd.id)
check(
  graphBlock.w === 4 && graphBlock.h === 2 && graphBlock.props.value === 64 && graphBlock.props.count === 10 && graphBlock.paint?.value === 'accent',
  'a graph lands at 4 × 2 with a 64 % reading in ten columns, in the accent',
)
const graphNode = coverScreenNode(graphAdd.doc).children[0]
check(graphNode.kind === 'group' && graphNode.children.length === 11, 'a graph composes to a baseline and one column per count')
const graphColumns = graphNode.children.slice(1)
const graphBaseline = graphNode.children[0]
check(
  graphColumns.every((child) => Math.abs(child.rect.y + child.rect.h - graphBaseline.rect.y) < 1e-9),
  'every column stands on the baseline, whatever its height',
)
check(
  new Set(graphColumns.map((child) => child.rect.h)).size > 1 &&
    Math.max(...graphColumns.map((child) => child.rect.h)) <= graphNode.rect.h * 0.64 + 1e-9,
  'the columns follow a fixed sequence, and the tallest stops at the piece’s reading',
)
const tallerGraph = coverScreenNode(setBlockProp(graphAdd.doc, graphAdd.id, 'value', 100)).children[0]
check(
  Math.max(...tallerGraph.children.slice(1).map((child) => child.rect.h)) > Math.max(...graphColumns.map((child) => child.rect.h)),
  'raising the reading raises the columns',
)
check(
  Math.abs(Math.max(...coverScreenNode(graphAdd.doc, { [graphAdd.id]: { percent: 32 } }).children[0].children.slice(1).map((child) => child.rect.h)) - graphNode.rect.h * 0.92 * 0.32) < 1e-9,
  'a bound graph reads the live percentage instead of its own value',
)
const compassAdd = addTile(plainFace, 'compass')
const compassBlock = blockOf(compassAdd.doc, compassAdd.id)
check(
  compassBlock.w === 2 && compassBlock.h === 2 && compassBlock.props.value === 64 && compassBlock.props.bearing === 45 && compassBlock.props.thickness === 9,
  'a compass lands at 2 × 2 with a 64 % arc, a 45° bearing and the ring’s 9 px thickness',
)
const compassNode = coverScreenNode(compassAdd.doc).children[0]
const compassArc = compassNode.children[0]
check(
  compassNode.kind === 'group' && compassNode.children.length === 2 && compassArc.shape === 'ring' &&
    compassArc.ring.value === 64 && compassArc.ring.max === 100 && typeof compassArc.ring.track === 'string',
  'a compass composes to the ring arc and its faint track, plus the needle',
)
const needleOf = (bearing) => coverScreenNode(setBlockProp(compassAdd.doc, compassAdd.id, 'bearing', bearing)).children[0].children[1]
const north = needleOf(0)
const east = needleOf(90)
check(
  Math.abs(north.rect.x + north.rect.w / 2 - (compassNode.rect.x + compassNode.rect.w / 2)) < 1e-6 &&   north.rect.y < compassNode.rect.y + compassNode.rect.h * 0.15,
  'bearing 0 puts the needle at the top of the ring',
)
check(
  east.rect.x > compassNode.rect.x + compassNode.rect.w / 2 &&
    Math.abs(east.rect.y + east.rect.h / 2 - (compassNode.rect.y + compassNode.rect.h / 2)) < 1e-6,
  'bearing 90 puts it on the right, clockwise from the top',
)
check(
  north.rect.y > compassNode.rect.y && north.rect.x + north.rect.w / 2 < compassNode.rect.x + compassNode.rect.w / 2 + 1,
  'the needle sits inside the ring rather than on the arc, so the bearing reads apart from the reading',
)
check(blockOf(setBlockProp(compassAdd.doc, compassAdd.id, 'bearing', 360), compassAdd.id).props.bearing === 359, 'a bearing past the circle is clamped to 359')
check(
  blockOf(setBlockProp(compassAdd.doc, compassAdd.id, 'thickness', 40), compassAdd.id).props.thickness === 24,
  'a compass thickness stops at the 24 px the painter draws, not a wider number the face would clamp anyway',
)
const ringFieldAdd = addTile(plainFace, 'ring')
const ringValueNode = coverScreenNode(setBlockProp(ringFieldAdd.doc, ringFieldAdd.id, 'value', 88)).children[0]
const ringThickNode = coverScreenNode(setBlockProp(ringFieldAdd.doc, ringFieldAdd.id, 'thickness', 14)).children[0]
check(
  ringValueNode.ring.value === 88 &&
    ringThickNode.ring.thickness === 14 &&
    blockOf(setBlockProp(ringFieldAdd.doc, ringFieldAdd.id, 'value', 140), ringFieldAdd.id).props.value === 100 &&
    blockOf(setBlockProp(ringFieldAdd.doc, ringFieldAdd.id, 'thickness', 99), ringFieldAdd.id).props.thickness === 24,
  'a ring reads the Value and Thickness written in its panel, clamped to the arc the paint can draw',
)
check(
  Math.abs(coverScreenNode(compassAdd.doc, { [compassAdd.id]: { percent: 78 } }).children[0].children[0].ring.value - 78) < 1e-9,
  'a bound compass fills its arc to the live percentage',
)
const levelAdd = addTile(plainFace, 'level')
const levelBlock = blockOf(levelAdd.doc, levelAdd.id)
check(
  levelBlock.w === 4 && levelBlock.h === 1 && levelBlock.props.value === 50 && levelBlock.props.size === 18,
  'a level lands at 4 × 1, reading 50 with an 18 % bubble',
)
const levelNode = coverScreenNode(levelAdd.doc).children[0]
const bubbleOf = (node) => node.children[3]
check(levelNode.kind === 'group' && levelNode.children.length === 4, 'a level composes to a vial, two centre marks and a bubble')
check(
  Math.abs(bubbleOf(levelNode).rect.x + bubbleOf(levelNode).rect.w / 2 - (levelNode.rect.x + levelNode.rect.w / 2)) < 1e-9,
  'at 50 the bubble sits between the marks',
)
const emptyLevel = coverScreenNode(setBlockProp(levelAdd.doc, levelAdd.id, 'value', 0)).children[0]
const fullLevel = coverScreenNode(setBlockProp(levelAdd.doc, levelAdd.id, 'value', 100)).children[0]
check(
  Math.abs(bubbleOf(emptyLevel).rect.x - levelNode.rect.x) < 1e-9 &&
    Math.abs(bubbleOf(fullLevel).rect.x + bubbleOf(fullLevel).rect.w - (levelNode.rect.x + levelNode.rect.w)) < 1e-9,
  'at 0 and at 100 the bubble meets the vial’s ends',
)
check(
  bubbleOf(coverScreenNode(levelAdd.doc, { [levelAdd.id]: { percent: 78 } }).children[0]).rect.x > bubbleOf(levelNode).rect.x,
  'a bound level slides its bubble to the live percentage',
)
check(
  blockOf(setBlockProp(levelAdd.doc, levelAdd.id, 'size', 4), levelAdd.id).props.size === 8 &&
    blockOf(setBlockProp(graphAdd.doc, graphAdd.id, 'count', 99), graphAdd.id).props.count === 40,
  'a bubble below the range clamps to 8, and a column count above it to 40',
)
check(refusesEdit(() => setBlockProp(compassAdd.doc, compassAdd.id, 'heading', 10)), 'a prop the compass does not declare is refused rather than stored')
const graphPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(graphBlock, sourcesFor('graph'), null)))
const compassPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(compassBlock, sourcesFor('compass'), null)))
const levelPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(levelBlock, sourcesFor('level'), null)))
check(
  graphPanel.includes('data-cover-prop="value"') && graphPanel.includes('data-cover-prop="count"') && graphPanel.includes('Columns'),
  'the graph’s Edit tab renders its own Reading and Columns controls',
)
check(
  compassPanel.includes('data-cover-prop="bearing"') && compassPanel.includes('data-cover-prop="thickness"') && compassPanel.includes('Bearing'),
  'the compass’s Edit tab renders its own Bearing and Thickness controls',
)
check(
  levelPanel.includes('data-cover-prop="size"') && levelPanel.includes('Bubble') && sourcesFor('level').length > 0,
  'the level’s Edit tab renders its Bubble control, and the piece is offered a live source',
)
const levelDriver = memoryDriver()
check(
  writeCover(levelDriver, levelAdd.doc).ok && readCover(levelDriver).doc?.blocks.some((block) => block.type === 'level' && block.props.size === 18),
  'a level placed by hand survives the store round trip',
)

/* 15e. Stage 1’s control batch: a knob, chips and a stepper */
const knobAdd = addTile(plainFace, 'knob')
const knobBlock = blockOf(knobAdd.doc, knobAdd.id)
check(
  knobBlock.w === 2 && knobBlock.h === 2 && knobBlock.props.value === 64 && knobBlock.props.count === 24 &&
    knobBlock.props.major === 6 && knobBlock.props.thick === 6 && knobBlock.paint?.value === 'accent',
  'a knob lands at 2 × 2 with a 64 % reading, 24 ticks, every sixth major and 6 px thick',
)
const knobNode = coverScreenNode(knobAdd.doc).children[0]
check(
  knobNode.kind === 'group' && knobNode.children.filter((child) => child.kind === 'shape').length === 24,
  'a knob composes to one tick per count, not the quiet tile',
)
check(
  knobNode.children[24]?.kind === 'text' && knobNode.children[24].text === '64' && knobNode.children[24].rect.y > knobNode.rect.y + knobNode.rect.h / 2,
  'the knob reads its value in the dial, below the centre as the prototype’s does',
)
const knobInk = knobNode.children[0].fill
check(
  knobNode.children.filter((child) => child.fill === knobInk).length === 15,
  'at 64 % fifteen of the twenty-four ticks are lit',
)
check(knobNode.children[0].rect.w > knobNode.children[1].rect.w, 'every sixth tick is larger than the ones between it')
check(
  knobNode.children[0].rect.x < knobNode.rect.x + knobNode.rect.w / 2 &&
    knobNode.children[0].rect.y > knobNode.rect.y + knobNode.rect.h / 2 &&
    knobNode.children[12].rect.y < knobNode.rect.y + knobNode.rect.h / 2,
  'the sweep starts at the lower left and runs clockwise over the top',
)
check(
  coverScreenNode(setBlockProp(knobAdd.doc, knobAdd.id, 'value', 0)).children[0].children.filter((child) => child.fill === knobInk).length === 0 &&
    coverScreenNode(knobAdd.doc, { [knobAdd.id]: { percent: 100 } }).children[0].children.filter((child) => child.fill === knobInk).length === 24,
  'at 0 no tick is lit, and a bound knob at 100 % lights every one',
)
const dottedKnob = coverScreenNode(setBlockProp(knobAdd.doc, knobAdd.id, 'dotted', true)).children[0]
const dottedTicks = dottedKnob.kind === 'group' ? dottedKnob.children.filter((child) => child.kind === 'shape') : []
check(
  dottedTicks.length === 24 &&
    dottedTicks.filter((child) => child.fill === dottedTicks[0]?.fill).length === 15 &&
    dottedTicks.every((child) => Math.abs(child.rect.w - dottedTicks[0].rect.w) < 1e-9),
  'a dotted knob lights 64 % of its ring the same way, every dot one size rather than every sixth larger',
)
const tickCentre = (child) => ({ x: child.rect.x + child.rect.w / 2, y: child.rect.y + child.rect.h / 2 })
const knobCentre = (node) => ({ x: node.rect.x + node.rect.w / 2, y: node.rect.y + node.rect.h / 2 })
check(
  dottedTicks.length === 24 &&
    Math.abs(tickCentre(dottedTicks[0]).x - knobCentre(dottedKnob).x) < 1e-9 &&
    tickCentre(dottedTicks[0]).y < knobCentre(dottedKnob).y &&
    tickCentre(dottedTicks[12]).y > knobCentre(dottedKnob).y &&
    Math.abs(tickCentre(dottedTicks[12]).x - knobCentre(dottedKnob).x) < 1e-9,
  'the dotted ring closes into a full circle: the first dot at twelve o’clock, the twelfth at six, so the gap the dial leaves at the bottom is gone',
)
const chipsAdd = addTile(plainFace, 'chips')
const chipsBlock = blockOf(chipsAdd.doc, chipsAdd.id)
check(
  chipsBlock.w === 4 && chipsBlock.h === 1 && chipsBlock.props.value === 64 && chipsBlock.props.count === 4 && chipsBlock.props.vertical === false,
  'chips land at 4 × 1 with four chips and a 64 % reading, across the piece',
)
const chipsNode = coverScreenNode(chipsAdd.doc).children[0]
check(chipsNode.kind === 'group' && chipsNode.children.length === 4, 'chips compose to one pill per count')
check(
  chipsNode.children.every((child) => child.radius === chipsNode.children[0].radius) && chipsNode.children[0].radius >= 20,
  'every chip is a pill — its corner is half its own side',
)
const chipsInk = chipsNode.children[0].fill
check(chipsNode.children.filter((child) => child.fill === chipsInk).length === 3, 'at 64 % three of the four chips are lit')
check(
  chipsNode.children[1].rect.x > chipsNode.children[0].rect.x && chipsNode.children[1].rect.y === chipsNode.children[0].rect.y,
  'the chips sit in a row by default',
)
const chipsColumn = coverScreenNode(setBlockProp(chipsAdd.doc, chipsAdd.id, 'vertical', true)).children[0]
check(
  chipsColumn.children[1].rect.y > chipsColumn.children[0].rect.y && chipsColumn.children[1].rect.x === chipsColumn.children[0].rect.x,
  'Vertical stacks them in a column',
)
const stepperAdd = addTile(plainFace, 'stepper')
const stepperBlock = blockOf(stepperAdd.doc, stepperAdd.id)
check(
  stepperBlock.w === 4 && stepperBlock.h === 1 && stepperBlock.props.value === 64 && !('cap' in stepperBlock.props),
  'a stepper lands at 4 × 1 with a 64 % reading and no invented cap prop',
)
const stepperNode = coverScreenNode(stepperAdd.doc).children[0]
check(stepperNode.kind === 'group' && stepperNode.children.length === 4, 'a stepper composes to two caps, a track and the value filling it')
const [stepperLeft, stepperRight, stepperTrack, stepperFill] = stepperNode.children
check(
  stepperLeft.rect.x === stepperNode.rect.x &&
    Math.abs(stepperRight.rect.x + stepperRight.rect.w - (stepperNode.rect.x + stepperNode.rect.w)) < 1e-9,
  'a cap sits at each end of the piece',
)
check(
  stepperTrack.rect.x > stepperLeft.rect.x + stepperLeft.rect.w &&
    stepperTrack.rect.x + stepperTrack.rect.w < stepperRight.rect.x,
  'the track sits between the caps, not under them',
)
check(
  stepperFill.rect.x === stepperTrack.rect.x &&
    Math.abs(stepperFill.rect.w - stepperTrack.rect.w * 0.64) < 1e-9 &&
    stepperFill.rect.h === stepperTrack.rect.h,
  'the value fills the track to the reading',
)
check(
  Math.abs(coverScreenNode(setBlockProp(stepperAdd.doc, stepperAdd.id, 'value', 100)).children[0].children[3].rect.w - stepperTrack.rect.w) < 1e-9 &&
    Math.abs(coverScreenNode(stepperAdd.doc, { [stepperAdd.id]: { percent: 32 } }).children[0].children[3].rect.w - stepperTrack.rect.w * 0.32) < 1e-9,
  'at 100 the value fills the whole track, and a bound stepper follows the live percentage',
)
check(
  blockOf(setBlockProp(knobAdd.doc, knobAdd.id, 'count', 99), knobAdd.id).props.count === 48 &&
    blockOf(setBlockProp(chipsAdd.doc, chipsAdd.id, 'count', 9), chipsAdd.id).props.count === 6 &&
    blockOf(setBlockProp(knobAdd.doc, knobAdd.id, 'thick', 99), knobAdd.id).props.thick === 12,
  'a tick count clamps to 48, a chip count to 6 and a tick weight to 12',
)
check(refusesEdit(() => setBlockProp(stepperAdd.doc, stepperAdd.id, 'steps', 2)), 'a prop the stepper does not declare is refused rather than stored')
const knobPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(knobBlock, sourcesFor('knob'), null)))
const chipsPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(chipsBlock, sourcesFor('chips'), null)))
const stepperPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(stepperBlock, sourcesFor('stepper'), null)))
check(
  knobPanel.includes('data-cover-prop="major"') && knobPanel.includes('data-cover-prop="thick"') && sourcesFor('knob').length > 0,
  'the knob’s Edit tab renders its Every and Weight controls, and it is offered a live source',
)
check(
  chipsPanel.includes('data-cover-prop="count"') && chipsPanel.includes('data-cover-prop="vertical"'),
  'the chips’ Edit tab renders its Chips and Vertical controls',
)
check(stepperPanel.includes('data-cover-prop="value"') && stepperPanel.includes('Reading'), 'the stepper’s Edit tab renders its Reading control')
const knobDriver = memoryDriver()
check(
  writeCover(knobDriver, knobAdd.doc).ok && readCover(knobDriver).doc?.blocks.some((block) => block.type === 'knob' && block.props.count === 24),
  'a knob placed by hand survives the store round trip',
)

/* 15b. Every tile the library offers, and Shuffle */
const plusTab = studioMarkup.match(/<button[^>]*data-cover-tab="add"[^>]*>/)?.[0] ?? ''
check(
  plusTab.includes('aria-label="+ Add a piece"') && plusTab.includes('aria-selected="true"'),
  'the sheet’s + tab is the add control, is named with its visible +, and is the one the studio opens on',
)
check(
  ADD_TILES.map((tile) => tile.id).join(',') ===
    'rect,pill,text,number,dots,ring,image,progress,barmeter,ruler,graph,compass,level,knob,chips,stepper,toggle,slider,button,heatmap,stacked' &&
    ADD_TILES.every((tile) => blockTemplate(tile.type) !== undefined),
  'the sheet carries one tile per library type, with Pill beside the Rectangle it is a variant of',
)
check(
  BLOCK_LIBRARY.every((entry) => ADD_TILES.some((tile) => tile.type === entry.type)),
  'every type the library adds is one the sheet can place, so no built piece is reachable only from a fixture',
)
const placeable = ADD_TILES.map((tile) => {
  const result = addTile(plainFace, tile.id)
  return `${tile.id}:${blockOf(result.doc, result.id).type}:${validateCover(result.doc).ok}`
})
check(
  placeable.length === 21 && placeable.every((entry) => entry.endsWith(':true')),
  'all twenty-one tiles add through the editor as a document the validator accepts',
)
const placedProgress = addTile(plainFace, 'progress')
const placedNumber = addTile(plainFace, 'number')
check(
  blockOf(placedProgress.doc, placedProgress.id).w === 4 && blockOf(placedProgress.doc, placedProgress.id).props.value === 64,
  'the sheet places a progress bar at the library’s 4 × 1 with its 64 % reading',
)
check(
  blockOf(placedNumber.doc, placedNumber.id).props.text === '0' && blockOf(placedNumber.doc, placedNumber.id).props.size === 96,
  'the sheet places a number with the library’s own 0 and size',
)
const pill = addTile(plainFace, 'pill')
check(
  blockOf(pill.doc, pill.id).type === 'rect' &&
    blockOf(pill.doc, pill.id).radius === 999 &&
    blockOf(pill.doc, pill.id).paint?.value === 'paper',
  'a Pill is the library’s rectangle with the prototype’s pill corner, so the painter needs no new type',
)
const dotPiece = addTile(plainFace, 'dots')
check(
  blockOf(dotPiece.doc, dotPiece.id).type === 'dots' && blockOf(dotPiece.doc, dotPiece.id).props.text === '8:38',
  'a Dot text piece lands with the library’s dot-matrix words, not an empty tile',
)
check(refusesEdit(() => addTile(plainFace, 'starfield')), 'a tile the sheet does not offer is refused instead of added blank')

const shufflable = starterCover()
const beforeShuffle = JSON.stringify(shufflable)
const shuffled = shufflePaint(shufflable, () => 0)
const paintBag = (doc) => doc.blocks.map((block) => block.paint?.value ?? 'paper').sort().join(',')
check(
  JSON.stringify(shufflable) === beforeShuffle &&
    shuffled.blocks.every((block, index) => block.id === shufflable.blocks[index].id && block.col === shufflable.blocks[index].col && block.type === shufflable.blocks[index].type),
  'Shuffle returns a new document, leaving the source untouched and every piece in its own cell',
)
check(paintBag(shuffled) === paintBag(starterCover()), 'the shuffled face holds exactly the paint values it started with — the theme’s palette and nothing else')
check(
  shuffled.blocks.every((block) => block.paint !== undefined),
  'Shuffle writes a paint value onto every piece, so a piece that had none stops falling back to the default',
)

/* 16. The library is the painter's one source for a type's defaults */
const libraryNumber = (type, key) => {
  const value = blockTemplate(type)?.props[key]
  return typeof value === 'number' ? value : undefined
}
const bareNode = (type) => {
  const { doc, id } = addBlock(plainFace, type)
  const block = blockOf(doc, id)
  return coverScreenNode({ ...doc, blocks: [{ ...block, props: {} }] }).children[0]
}
check(
  bareNode('text').style?.size === libraryNumber('text', 'size') &&
    bareNode('text').style?.weight === libraryNumber('text', 'weight') &&
    libraryNumber('text', 'size') === TEXT_METRICS.size,
  'a text piece that names no size paints the library’s own metrics, not a copy the painter keeps',
)
check(
  bareNode('number').style?.size === libraryNumber('number', 'size') && bareNode('number').style?.weight === libraryNumber('number', 'weight'),
  'a number piece that names no size paints the library’s number metrics',
)
check(
  bareNode('ring').ring.thickness === libraryNumber('ring', 'thickness') && libraryNumber('ring', 'thickness') === RING_THICKNESS,
  'a ring that names no thickness paints the library’s 9, where the painter used to keep its own 8',
)
check(
  blockTemplate('label')?.type === 'text' && blockTemplate('gauge')?.type === 'ring' && blockTemplate('photo')?.type === 'image',
  'the prototype’s synonyms paint at their library entry, so a label and a gauge inherit its defaults',
)
check(
  blockTemplate('starfield') === undefined && bareNode('label').style?.size === TEXT_METRICS.size && bareNode('label').style?.weight === TEXT_METRICS.weight,
  'a type outside the library has no entry, and the aliases still paint at the library’s numbers',
)

/* 17. The cover's default is its launcher, its editor is its own surface, ?legacy=1 is the old launcher */
const osRootSource = readFileSync(new URL('../src/os/OsRoot.tsx', import.meta.url), 'utf8')
check(surfaceMode('cover') === 'face', 'the cover paints its launcher with no flag and no ?compose=1')
check(surfaceMode('cover', { editing: true }) === 'editor', 'the editor is a surface of its own, not a sheet laid over the launcher')
check(
  surfaceMode('cover', { legacy: true }) === 'legacy' && surfaceMode('cover', { legacy: true, editing: true }) === 'legacy',
  '?legacy=1 still reaches the old launcher and wins over the editor',
)
check(surfaceMode('main') === 'editorial' && surfaceMode('main', { editing: true }) === 'editorial', 'the inner display keeps its editorial default, editor flag or not')
check(surfaceMode('main', { legacy: true }) === 'legacy', 'the alias reaches the old launcher on the inner display too')
check(
  osRootSource.includes('surfaceMode(surface') &&
    osRootSource.includes("get('edit') === '1'") &&
    osRootSource.includes('<CoverLauncher') &&
    osRootSource.includes('<Studio') &&
    !osRootSource.includes("get('compose')"),
  'the shell mounts launcher or editor through the one mode function, and reads ?edit=1 for the deep link',
)
check(
  osRootSource.includes("mode !== 'face' && mode !== 'editor') return null"),
  'the editor opens the cover document too, instead of falling through to Folio',
)
check(
  editorSource.includes('SHEET_SHARE') && editorSource.includes('box.height * SHEET_SHARE') && editorSource.includes('Math.min(SHEET_OPEN'),
  'the sheet is 420 device px or 52 % of the window, whichever is shorter, so it fits a short screen',
)
check(
  osRootSource.includes('cover-studio-fill') && osRootSource.includes('canvas.height * scale < EDITOR_MIN_HEIGHT'),
  'the editor takes the viewport when the phone mock is shorter than a phone',
)

/* 18. A fresh profile, a live dock, a launcher apart from its editor, the shelf, links and a way back */
const editorApps = [
  { id: 'clock', name: 'Clock' },
  { id: 'photos', name: 'Photos' },
  { id: 'notes', name: 'Notes' },
  { id: 'settings', name: 'Settings' },
  { id: 'camera', name: 'Camera' },
  { id: 'music', name: 'Music' },
  { id: 'calculator', name: 'Calculator' },
  { id: 'studio', name: 'Studio' },
]
const starter = starterCover()
check(validateCover(starter).ok && starter.blocks.length === 11, 'a fresh profile opens an authored 11-block starter that validates')
check(
  starter.dock.map((slot) => slot.name).join(',') === STARTER_DOCK.join(','),
  'the starter dock names the apps this build ships, not the prototype’s absent Me/Map/Fit/Tune',
)
check(
  coverScreenNode(starter).children.length === starter.blocks.length && starter.blocks.some((block) => block.type === 'image'),
  'the starter composes every block through the one painter',
)
check(starter.blocks.filter((block) => block.tap).length === 2, 'two starter blocks are linked, so the face does something before it is edited')
check(
  starterCover().blocks !== starter.blocks && starterCover().blocks[0] !== starter.blocks[0],
  'each call hands out a fresh document, so an edit cannot write back into the starter',
)
check(
  resolveCoverApp('Clock', editorApps)?.id === 'clock' &&
    resolveCoverApp('clock', editorApps)?.id === 'clock' &&
    resolveCoverApp('  SETTINGS ', editorApps)?.id === 'settings' &&
    resolveCoverApp('Map', editorApps) === undefined &&
    resolveCoverApp('', editorApps) === undefined,
  'a dock slot resolves by app id or label and refuses a name this build does not ship',
)
const dockMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: starter, apps: editorApps, onOpenApp: () => {} }))
check(
  (dockMarkup.match(/data-cover-dock-open="/g) ?? []).length === DOCK_SLOTS && dockMarkup.includes('data-cover-dock-open="clock"'),
  'all eight starter dock slots are real buttons that open their app',
)
check(
  /top:\s*826px/.test(dockRowStyle(dockMarkup)) && /height:\s*182px/.test(dockRowStyle(dockMarkup)),
  'the eight-slot face fills the whole 182 px dock box from y 826',
)
check(dockMarkup.includes('font-size:11px'), 'a real app name fits its dock label, where the prototype’s 26 px could not')
const migratedDock = renderToStaticMarkup(createElement(CoverFace, { doc: migratedFace, apps: editorApps, onOpenApp: () => {} }))
check(
  !migratedDock.includes('data-cover-dock-open=') && migratedDock.includes('aria-disabled="true"'),
  'a migrated prototype dock (Me/Map/Fit/Tune) stays drawn but inert, not a dead button',
)
const studioStarter = renderToStaticMarkup(createElement(Studio, { initial: starter, apps: editorApps, onOpenApp: () => {}, onDone: () => {} }))
const launcherMarkup = renderToStaticMarkup(createElement(CoverLauncher, { doc: starter, apps: editorApps, onOpenApp: () => {}, onEdit: () => {} }))
check(
  (launcherMarkup.match(/data-cover-launch="/g) ?? []).length === 2 && launcherMarkup.includes('data-cover-launch-app="photos"'),
  'the launcher turns each linked block into a button that opens its app',
)
check(
  launcherMarkup.includes('data-cover-edit') && !launcherMarkup.includes('data-cover-hit') && !launcherMarkup.includes('data-cover-editor-bar'),
  'the launcher carries one way into the editor and none of the editor’s drag layer',
)
check(
  studioStarter.includes('data-cover-back') && studioStarter.includes('data-cover-sheet="open"') && studioStarter.includes('data-cover-done'),
  'the studio is its own surface: a way back, a sheet that is part of the layout, and Done',
)
const appBack = renderToStaticMarkup(createElement(CoverAppBack, { onBack: () => {} }))
check(
  appBack.includes('data-cover-app-back') &&
    appBack.includes('height:44px') &&
    appBack.includes('top:34px') &&
    appBack.includes('translateX(-50%)') &&
    appBack.includes('z-index:40') &&
    appBack.includes('Back to cover'),
  'an app opened on the cover carries a 44 px way back in its status strip, above the strip’s own layer',
)
check(
  /data-cover-app=\{appId\}[\s\S]{0,900}<Wallpaper/.test(osRootSource),
  'an opened app paints the wallpaper over the face instead of floating on the cover’s blocks',
)
check(
  launcherMarkup.includes('data-cover-launch-app="photos"') &&
    studioStarter.includes('data-cover-piece="ring"') &&
    studioStarter.includes('conic-gradient') &&
    studioStarter.includes('8:38'),
  'a linked piece names its app on the launcher, and every + tile paints its own preview',
)

const linked = linkBlock(starter, 'p9', 'notes')
const linkedBlock = blockOf(linked, 'p9')
check(linkedBlock.tap === 'notes' && blockOf(starter, 'p9').tap === undefined, 'linking a block records the app without mutating the source')
const unlinked = linkBlock(linked, 'p9', null)
check(
  !('tap' in blockOf(unlinked, 'p9')) && blockOf(unlinked, 'p9').props === blockOf(starter, 'p9').props,
  'clearing a link removes the key and leaves the block’s paint alone',
)
check(refusesEdit(() => linkBlock(starter, 'nope', 'clock')), 'linking an unknown block is refused rather than silently ignored')
check(
  isCoverTap('clock') && isCoverTap('pkg:com.example.app') && !isCoverTap('') && !isCoverTap('has space') && !isCoverTap('x'.repeat(97)) && !isCoverTap(7),
  'a stored link must be an app id, not arbitrary text',
)
check(
  validateCover({ ...starter, blocks: [{ ...starter.blocks[0], tap: 'not an id' }] }).ok === false,
  'the validator refuses a block whose link is not an app id',
)
const tapDriver = memoryDriver()
check(
  writeCover(tapDriver, linked).ok && readCover(tapDriver).doc?.blocks.find((block) => block.id === 'p9')?.tap === 'notes',
  'a link survives the store round trip',
)

/* 17. Fills and depth: each fill paints a rect, a text and a ring, and each depth its own shadow */
const fillMarkup = (paint) => {
  const paintOne = (type, props) => {
    const doc = { v: COVER_DOC_VERSION, bg: '#121212', dock: [], blocks: [{ id: `f-${type}`, type, col: 0, row: 0, w: 2, h: 2, props, paint }] }
    return paintBlock(coverScreenNode(doc).children[0])
  }
  return {
    rect: paintOne('rect', {}),
    text: paintOne('text', { text: 'Fill', size: 40, weight: 600 }),
    ring: paintOne('ring', { value: 64, thickness: 9 }),
  }
}
const solidFills = fillMarkup(solid('accent'))
check(
  solidFills.rect.includes('background:#FF5C30') && solidFills.text.includes('color:#FF5C30') && solidFills.ring.includes('color:#FF5C30'),
  'a solid fill paints a rect’s background, a text’s ink and a ring’s arc the same colour',
)
const gradientFill = { kind: 'gradient', value: 'accent', to: 'paper', angle: 90 }
const gradientFills = fillMarkup(gradientFill)
check(
  gradientFills.rect.includes('background:linear-gradient(90deg, #FF5C30, #ECEAE2'),
  'a gradient fill paints its angle and both of its colours on a rect',
)
check(
  gradientFills.text.includes('color:#FF5C30') && gradientFills.ring.includes('color:#FF5C30'),
  'a gradient still inks a text and draws a ring with its base colour',
)
const meshFills = fillMarkup({ kind: 'mesh', value: 'accent', to: 'paper' })
check(
  meshFills.rect.includes('background:radial-gradient(at 18% 22%, #ECEAE2') && meshFills.rect.includes('radial-gradient(at 82% 74%, #FF5C30'),
  'a mesh fill paints two radial washes over its base colour on a rect',
)
check(
  meshFills.text.includes('color:#FF5C30') && meshFills.ring.includes('color:#FF5C30'),
  'a mesh inks a text and a ring with its base colour',
)
const thermalFill = { kind: 'thermal', value: 'accent', angle: 90 }
const thermalFills = fillMarkup(thermalFill)
const thermalStops = coverThermalStops('#FF5C30')
check(
  thermalStops.length === 5 &&
    thermalFills.rect.includes('background:linear-gradient(90deg') &&
    thermalFills.rect.toLowerCase().includes(thermalStops[0].toLowerCase()) &&
    thermalFills.rect.toLowerCase().includes(thermalStops[4].toLowerCase()),
  'a thermal fill paints its five-stop ramp at its own angle on a rect',
)
check(
  thermalFills.text.includes('color:#FF5C30') && thermalFills.ring.includes('color:#FF5C30'),
  'a thermal fill still inks a text and draws a ring with its base colour',
)
const thermalFace = setCoverBgFill({ v: COVER_DOC_VERSION, bg: '#121212', blocks: [], dock: [] }, { kind: 'thermal', angle: 90 })
const thermalFaceStops = coverFaceStops(thermalFace)
check(
  thermalFace.bgFill?.kind === 'thermal' && thermalFaceStops.length === 5 && new Set(thermalFaceStops.map((stop) => stop.toLowerCase())).size === 5,
  'a face wears the thermal ramp as five distinct stops, and the editor keeps the fill',
)
const thermalAt = (left) => coverFaceColourAt(thermalFace, { left, top: 0, width: 100, height: 100 })
check(thermalAt(0) !== thermalAt(800), 'the thermal face paints a different colour at two places on it, so a word resolves against the stop behind it')
const noiseFills = fillMarkup({ kind: 'noise', value: '#1B1B1D', grain: 60 })
check(
  noiseFills.rect.includes('url(&quot;data:image/svg+xml') &&
    noiseFills.rect.includes('feTurbulence') &&
    noiseFills.rect.includes('opacity%3D&#x27;0.30&#x27;') &&
    noiseFills.rect.includes('&quot;) #1B1B1D') &&
    !noiseFills.rect.includes(', #1B1B1D'),
  'a noise fill paints its turbulence grain over its base colour in one layer, at the grain it was given',
)
check(
  noiseFills.text.includes('color:#1B1B1D') && noiseFills.ring.includes('color:#1B1B1D'),
  'noise inks a text and a ring with its base colour',
)
check(
  coverPaintBackground(solid('none')) === 'transparent' && coverPaintNoise(0).startsWith('data:image/svg+xml') && coverPaintNoise(500) !== coverPaintNoise(40),
  'every fill resolves to a background, and none paints nothing',
)
const raisedFills = fillMarkup({ ...solid('accent'), depth: 'raised', amount: 8, softness: 16, light: 90 })
check(
  raisedFills.rect.includes('box-shadow:8px 0px 16px rgba(0,0,0,.55)') &&
    raisedFills.rect.includes('inset 0 1px 0 rgba(255,255,255,.28)') &&
    raisedFills.rect.includes('inset 0 -1px 0 rgba(0,0,0,.35)'),
  'a raised fill casts a shadow away from a 90° light, and takes a light top edge and a dark bottom one',
)
check(
  raisedFills.text.includes('text-shadow:8px 0px 16px rgba(0,0,0,0.45), -8px 0px 16px rgba(255,255,255,.12)'),
  'a raised text casts the same shadow as a text shadow, with a light edge on the far side',
)
const pressedFills = fillMarkup({ ...solid('accent'), depth: 'pressed', amount: 8, softness: 16, light: 270 })
check(
  pressedFills.rect.includes('box-shadow:inset -8px 0px 16px rgba(0,0,0,.65)') &&
    pressedFills.rect.includes('inset 0 -1px 0 rgba(255,255,255,.12)'),
  'a pressed fill shadows inward from the other side of the light, and takes a light bottom edge',
)
check(
  pressedFills.text.includes('text-shadow:-8px 0px 16px rgba(0,0,0,0.55), 8px 0px 16px rgba(255,255,255,.12)'),
  'a pressed text presses its shadow inward too, keeping the light edge',
)
check(!solidFills.rect.includes('box-shadow') && !solidFills.text.includes('text-shadow'), 'a flat fill casts no shadow at all')
check(
  coverPaintShadow(undefined) === undefined && coverPaintShadow({ ...solid('accent'), depth: 'flat' }) === undefined && coverPaintTextShadow(undefined) === undefined,
  'a piece with no depth, or no paint, casts no shadow',
)
const paintedBlock = { id: 'px', type: 'text', col: 0, row: 0, w: 2, h: 1, props: { text: 'Hi', size: 40, weight: 600 } }
const gradientPanel = renderToStaticMarkup(
  createElement(
    EditPanel,
    panelProps({ ...paintedBlock, paint: { ...gradientFill, depth: 'raised', amount: 4, softness: 8, light: 45 } }, sourcesFor('text'), null),
  ),
)
check(
  gradientPanel.includes('data-cover-paint-kind=') && gradientPanel.includes('>Gradient<') && gradientPanel.includes('>Mesh<') && gradientPanel.includes('>Noise<'),
  'the Edit panel offers all four fills by name',
)
check(
  gradientPanel.includes('data-cover-paint-to=') && gradientPanel.includes('data-cover-paint-angle='),
  'a gradient offers its second colour and its angle',
)
// A piece painted a colour the palette does not list must still read back as itself: a select whose value is not one
// of its options shows the first one instead, which made every fixture piece painted a hex claim to be painted paper.
const customColourPanel = renderToStaticMarkup(
  createElement(EditPanel, panelProps({ ...paintedBlock, paint: { kind: 'solid', value: '#1B1B1D' } }, sourcesFor('text'), null)),
)
check(
  customColourPanel.includes('<option value="#1B1B1D" selected="">Custom #1B1B1D</option>'),
  'the Edit panel offers the colour a piece already carries, even when the palette does not list it',
)
const customPartnerPanel = renderToStaticMarkup(
  createElement(EditPanel, panelProps({ ...paintedBlock, paint: { kind: 'mesh', value: '#1B1B1D', to: '#B83418' } }, sourcesFor('text'), null)),
)
check(
  customPartnerPanel.includes('<option value="#B83418" selected="">Custom #B83418</option>'),
  'a second colour accepts a custom hex the same way',
)
check(
  gradientPanel.includes('data-cover-surface=') && gradientPanel.includes('>Raised<') && gradientPanel.includes('>Pressed<') &&
    gradientPanel.includes('data-cover-depth-amount=') && gradientPanel.includes('data-cover-depth-softness=') && gradientPanel.includes('data-cover-depth-light='),
  'a piece offers a Surface, and a Depth, Softness and Light while it is raised or pressed',
)
check(
  gradientPanel.includes('>Surface<') && (gradientPanel.match(/>Depth</g) ?? []).length === 1,
  'only the offset is called Depth; the raised/pressed choice is the piece’s Surface',
)
check(
  gradientPanel.includes('data-cover-paint-note=') && gradientPanel.includes('base colour'),
  'a text piece says its fill shows as its base colour',
)
const ringNotePanel = renderToStaticMarkup(
  createElement(
    EditPanel,
    panelProps({ id: 'rn', type: 'ring', col: 0, row: 0, w: 2, h: 2, props: { value: 64, thickness: 9 }, paint: gradientFill }, sourcesFor('ring'), null),
  ),
)
check(ringNotePanel.includes('data-cover-paint-note='), 'a ring piece says the same thing')
const dottedRingNode = coverBlockNode({ id: 'dr', type: 'ring', col: 0, row: 0, w: 3, h: 2, props: { value: 72, thickness: 10, dotted: true } })
const plainRingNode = coverBlockNode({ id: 'pr', type: 'ring', col: 0, row: 0, w: 3, h: 2, props: { value: 72, thickness: 10 } })
check(
  dottedRingNode.ring?.dotted === true && plainRingNode.ring?.dotted === undefined,
  'a ring draws its arc in dots when asked, and a ring with the field off carries no such flag',
)
check(
  paintBlock(dottedRingNode).includes('repeating-conic-gradient(from -90deg') &&
    paintBlock(dottedRingNode).includes('mask-composite:intersect') &&
    !paintBlock(plainRingNode).includes('repeating-conic-gradient'),
  'a dotted ring cuts its band into dots with a dash mask, while a plain one paints one solid band',
)
check(!rectPanel.includes('data-cover-paint-note='), 'a filled rect, which paints the whole fill, carries no such note')
const flatPanel = renderToStaticMarkup(createElement(EditPanel, panelProps(paintedBlock, sourcesFor('text'), null)))
check(!flatPanel.includes('data-cover-depth-amount='), 'a flat piece keeps the depth numbers out of the way')
const repainted = setBlockPaint(starter, starter.blocks[0].id, gradientFill)
check(
  blockOf(repainted, starter.blocks[0].id).paint.kind === 'gradient' && blockOf(starter, starter.blocks[0].id).paint?.kind !== 'gradient',
  'setBlockPaint writes a fill without mutating the document it was given',
)
check(refusesEdit(() => setBlockPaint(starter, starter.blocks[0].id, { value: 'red' })), 'setBlockPaint refuses a fill the face cannot paint')

/* 17b. The More panel: a piece's own corner and alpha, folded behind one disclosure */
check(
  gradientPanel.includes('data-cover-more=""') &&
    gradientPanel.includes('>More<') &&
    gradientPanel.includes('data-cover-more-corners=""') &&
    gradientPanel.includes('data-cover-more-opacity=""'),
  'the Edit panel folds the piece’s remaining appearance behind More: its corner and its alpha',
)
check(
  /<details[^>]*data-cover-more=""/.test(gradientPanel) && !/<details[^>]*data-cover-more=""[^>]*\bopen/.test(gradientPanel),
  'More is a closed disclosure until it is asked for',
)
check(rectPanel.includes('data-cover-more=""'), 'a shape gets More too, not only a text piece')
const moreBlockId = starter.blocks[0].id
const styledBlock = setBlockStyle(starter, moreBlockId, { radius: 20, opacity: 0.5 })
check(
  blockOf(styledBlock, moreBlockId).radius === 20 &&
    blockOf(styledBlock, moreBlockId).opacity === 0.5 &&
    blockOf(starter, moreBlockId).radius === undefined &&
    !('opacity' in blockOf(starter, moreBlockId) && blockOf(starter, moreBlockId).opacity !== 1),
  'More’s corner and alpha write to the piece without mutating the document it was given',
)
const clearedCorner = setBlockStyle(styledBlock, moreBlockId, { radius: undefined })
check(
  !('radius' in blockOf(clearedCorner, moreBlockId)) && blockOf(clearedCorner, moreBlockId).opacity === 0.5,
  'clearing a corner drops the field and leaves the alpha alone',
)
check(
  refusesEdit(() => setBlockStyle(starter, moreBlockId, { radius: -1 })) &&
    refusesEdit(() => setBlockStyle(starter, moreBlockId, { radius: 9.5 })) &&
    refusesEdit(() => setBlockStyle(starter, moreBlockId, { radius: 1000 })) &&
    refusesEdit(() => setBlockStyle(starter, moreBlockId, { opacity: 2 })) &&
    refusesEdit(() => setBlockStyle(starter, 'nope', { opacity: 0.5 })),
  'the editor refuses a corner or an alpha the face cannot paint, and an unknown piece',
)
const styledFace = paintBlock(
  coverScreenNode({
    v: COVER_DOC_VERSION,
    bg: '#121212',
    dock: [],
    blocks: [{ id: 's', type: 'rect', col: 0, row: 0, w: 2, h: 2, props: {}, paint: solid('accent'), radius: 20, opacity: 0.5 }],
  }).children[0],
)
check(
  styledFace.includes('border-radius:20px') && styledFace.includes('opacity:0.5'),
  'the face paints the corner and the alpha More wrote',
)
const styledStore = memoryDriver()
check(
  writeCover(styledStore, styledBlock).ok && readCover(styledStore).doc?.blocks[0].radius === 20,
  'a More edit survives the store round trip',
)

/* 17c. Clay: a theme a face can wear, whose paper, ink, track and surface all follow it */
check(
  isCoverThemeId('ink') &&
    isCoverThemeId('clay') &&
    !isCoverThemeId('sea') &&
    COVER_THEME_IDS.length === 2 &&
    COVER_THEMES.ink.face === '#121212' &&
    COVER_THEMES.ink.depth === 'flat' &&
    COVER_THEMES.clay.face === '#E2E2E0' &&
    COVER_THEMES.clay.paper === '#3A3A3C' &&
    COVER_THEMES.clay.accent === '#B83418' &&
    COVER_THEMES.clay.radius === 26 &&
    COVER_THEMES.clay.depth === 'raised',
  'Clay is the prototype’s soft light grey with charcoal paper, a brick accent, 26 px corners and raised surfaces; Ink keeps its dark face and flat pieces',
)
const themeDoc = (theme) => ({
  v: COVER_DOC_VERSION,
  bg: COVER_THEMES[theme].face,
  theme,
  dock: [],
  blocks: [
    { id: 't', type: 'rect', col: 0, row: 0, w: 2, h: 2, props: {}, paint: solid('paper') },
    { id: 'r', type: 'ring', col: 0, row: 2, w: 2, h: 2, props: { value: 64, thickness: 9 }, paint: solid('accent') },
    { id: 'x', type: 'text', col: 2, row: 0, w: 2, h: 1, props: { text: 'Clay', size: 40, weight: 600 }, paint: solid('paper') },
  ],
})
const clayNodes = coverScreenNode(themeDoc('clay')).children
const inkNodes = coverScreenNode(themeDoc('ink')).children
const clayRect = paintBlock(clayNodes[0])
const inkRect = paintBlock(inkNodes[0])
check(
  clayRect.includes('background:#3A3A3C') && inkRect.includes('background:#ECEAE2'),
  'the paper token follows the theme: Clay’s charcoal on Clay, the paper on Ink',
)
check(
  clayRect.includes('box-shadow:') && clayRect.includes('data-render-shadow') && !inkRect.includes('box-shadow'),
  'a Clay fill is a raised surface without saying so; the same fill on Ink stays flat',
)
check(
  clayNodes[1].ring.track === 'rgba(58,58,60,0.14)' && inkNodes[1].ring.track === 'rgba(236,234,226,0.14)',
  'the faint track follows the theme’s ink, so a ring still reads on Clay’s light face',
)
check(
  paintBlock(clayNodes[2]).includes('color:#3A3A3C') && paintBlock(inkNodes[2]).includes('color:#ECEAE2'),
  'a text piece takes the theme’s paper too, since text draws with its base colour',
)
check(
  clayNodes[0].radius === 26 && inkNodes[0].radius === 34,
  'a piece starts at its theme’s corner: Clay’s 26 px, Ink’s 34',
)
const clayFaceMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: themeDoc('clay') }))
const inkFaceMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: themeDoc('ink') }))
check(
  clayFaceMarkup.includes('background-image:radial-gradient(130% 76% at 50% -12%') &&
    !inkFaceMarkup.includes('radial-gradient(130% 76% at 50% -12%'),
  'the Clay face carries its soft top light, and Ink carries none',
)
const repaintedClay = renderToStaticMarkup(
  createElement(CoverFace, { doc: { ...themeDoc('clay'), bg: '#101012' } }),
)
check(
  !repaintedClay.includes('radial-gradient(130% 76% at 50% -12%'),
  'a face repainted away from the theme’s background drops the wash, as the prototype does',
)

/* 17d. A theme’s ink follows the face it is painted on, so no theme and background pairing can hide a piece */
const clayOnInkDoc = { ...themeDoc('clay'), bg: '#121212' }
const inkOnClayDoc = { ...themeDoc('ink'), bg: '#E2E2E0' }
const clayOnInk = coverScreenNode(clayOnInkDoc).children
const inkOnClay = coverScreenNode(inkOnClayDoc).children
check(
  coverThemeOn(COVER_THEMES.clay, COVER_THEMES.clay.face) === COVER_THEMES.clay &&
    coverThemeOn(COVER_THEMES.ink, COVER_THEMES.ink.face) === COVER_THEMES.ink,
  'a theme on its own background resolves to itself, so nothing a face already paints moves',
)
const mixedPairings = COVER_THEME_IDS.flatMap((themeId) =>
  COVER_THEME_IDS.map((bgId) => ({ ink: coverThemeOn(COVER_THEMES[themeId], COVER_THEMES[bgId].face), bg: COVER_THEMES[bgId].face })),
)
check(
  mixedPairings.length === 4 &&
    mixedPairings.every(
      ({ ink, bg }) => (contrastRatio(ink.paper, bg) ?? 0) >= 4.5 && (contrastRatio(ink.accent, bg) ?? 0) >= 3,
    ),
  'all four theme and background pairings keep the face’s paper at 4.5:1 and its accent at the 3:1 graphical floor',
)
check(
  paintBlock(clayOnInk[0]).includes('background:#ECEAE2') &&
    paintBlock(clayOnInk[2]).includes('color:#ECEAE2') &&
    clayOnInk[0].radius === 26 &&
    paintBlock(clayOnInk[0]).includes('box-shadow:'),
  'Clay on an Ink background inks its pieces with the light paper, and keeps its 26 px corner and raised surface',
)
check(
  paintBlock(inkOnClay[0]).includes('background:#3A3A3C') &&
    paintBlock(inkOnClay[2]).includes('color:#3A3A3C') &&
    inkOnClay[0].radius === 34 &&
    !paintBlock(inkOnClay[0]).includes('box-shadow'),
  'Ink on a Clay background inks its pieces with the charcoal, and stays flat with its 34 px corner',
)
check(
  clayOnInk[1].ring.track === 'rgba(236,234,226,0.14)' && inkOnClay[1].ring.track === 'rgba(58,58,60,0.14)',
  'a ring’s faint track follows the resolved ink rather than the theme’s own face',
)
check(
  clayOnInk[1].fill === COVER_THEMES.ink.accent && inkOnClay[1].fill === COVER_THEMES.clay.accent,
  'the accent follows the face too: the orange on near-black, the brick on soft grey',
)
const flatClay = {
  ...themeDoc('clay'),
  blocks: [{ ...themeDoc('clay').blocks[0], paint: { ...solid('paper'), depth: 'flat' } }],
}
check(
  !paintBlock(coverScreenNode(flatClay).children[0]).includes('box-shadow'),
  'a piece that names its own flat surface stays flat on Clay: the theme is a default, not a cage',
)
const clayWearer = setCoverTheme(starter, 'clay')
check(
  clayWearer.theme === 'clay' && clayWearer.bg === '#E2E2E0' && starter.theme === undefined && starter.bg === '#121212',
  'picking Clay writes the theme and the face colour in one edit, without touching the document it came from',
)
check(refusesEdit(() => setCoverTheme(starter, 'sea')), 'a theme this build does not carry is refused')
check(
  setCoverBg(starter, '#E2E2E0').bg === '#E2E2E0' &&
    setCoverBg(starter, '#E2E2E0').theme === starter.theme &&
    refusesEdit(() => setCoverBg(starter, 'chartreuse')),
  'the background is painted on its own, leaving the palette alone; a value that is not a colour is refused',
)

/* 17e. The face's own fill: a gradient, a mesh or a noise over the colour it wears, and Solid again in one tap */
const noiseFace = setCoverBgFill(setCoverTheme(starter, 'clay'), { kind: 'noise', grain: 64 })
const noiseMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: noiseFace }))
check(
  noiseFace.bg === '#E2E2E0' &&
    noiseFace.bgFill?.kind === 'noise' &&
    noiseFace.bgFill.grain === 64 &&
    noiseFace.blocks.length === starter.blocks.length &&
    setCoverBgFill(noiseFace, null).bgFill === undefined,
  'a fill is painted over the colour without moving it or a single piece, and Solid drops the field',
)
check(
  refusesEdit(() => setCoverBgFill(starter, { kind: 'plaid' })) &&
    refusesEdit(() => setCoverBgFill(starter, { kind: 'gradient', to: 'chartreuse' })) &&
    validateCover(noiseFace).ok &&
    !validateCover({ ...noiseFace, bgFill: { kind: 'plaid' } }).ok,
  'a fill the face cannot paint is refused by the editor and by the validator',
)
const outlinedFace = setCoverTextArt(starter, 'outline')
check(
  outlinedFace.textArt === 'outline' &&
    setCoverTextArt(outlinedFace, 'gradient').textArt === 'gradient' &&
    setCoverTextArt(outlinedFace, 'fill').textArt === undefined,
  'the face keeps the art its words wear, and Fill drops the field rather than storing the default',
)
check(
  refusesEdit(() => setCoverTextArt(starter, 'plaid')) &&
    validateCover({ ...starter, textArt: 'plaid' }).errors.some((error) => error.includes('textArt')) &&
    validateCover({ ...starter, textArt: 'gradient' }).ok,
  'an art the face does not paint is refused by the editor and named by the validator',
)
/* P9: the tap-target floor the face audits its own controls against — stored like the art above, and held to
   the range a control could have written. */
const flooredFace = setCoverTargets(starter, 52)
check(
  flooredFace.targets === 52 &&
    setCoverTargets(flooredFace, 44).targets === undefined &&
    setCoverTargets(starter, 12).targets === 32 &&
    setCoverTargets(starter, 240).targets === 64,
  'the face keeps the tap floor it audits against, drops the shipped 44, and clamps what the range cannot hold',
)
check(
  refusesEdit(() => setCoverTargets(starter, Number.NaN)) &&
    validateCover({ ...starter, targets: 52 }).ok &&
    !validateCover({ ...starter, targets: 20 }).ok &&
    !validateCover({ ...starter, targets: 44.5 }).ok,
  'a floor the face cannot audit against is refused by the editor and by the validator',
)
check(
  renderToStaticMarkup(createElement(CoverFace, { doc: flooredFace })).includes('data-target-floor="52"') &&
    renderToStaticMarkup(createElement(CoverFace, { doc: starter })).includes('data-target-audit=""') &&
    renderToStaticMarkup(createElement(CoverFace, { doc: starter })).includes('data-frame-budget="16"'),
  'the painted face is an audit root, carries the floor it was given, and starts on the shipped frame budget',
)
/* P9: the frame budget the face measures its own drawing against. */
const budgetedFace = setCoverFrameBudget(starter, 24)
check(
  budgetedFace.frameBudget === 24 &&
    setCoverFrameBudget(budgetedFace, 16).frameBudget === undefined &&
    setCoverFrameBudget(starter, 2).frameBudget === 4 &&
    setCoverFrameBudget(starter, 64).frameBudget === 32,
  'the face keeps the frame budget it measures against, drops the shipped 16, and clamps what the range cannot hold',
)
check(
  refusesEdit(() => setCoverFrameBudget(starter, Number.NaN)) &&
    validateCover({ ...starter, frameBudget: 24 }).ok &&
    !validateCover({ ...starter, frameBudget: 2 }).ok &&
    !validateCover({ ...starter, frameBudget: 20.5 }).ok,
  'a budget the face cannot measure against is refused by the editor and named by the validator',
)
/* P9: the cap on the effects the face may run at once. */
const effectedFace = setCoverEffectBudget(starter, 4)
check(
  effectedFace.effects === 4 &&
    setCoverEffectBudget(effectedFace, 2).effects === undefined &&
    setCoverEffectBudget(starter, -1).effects === 0 &&
    setCoverEffectBudget(starter, 20).effects === 12,
  'the face keeps the effects cap it runs under, drops the shipped 2, and clamps what the range cannot hold',
)
check(
  refusesEdit(() => setCoverEffectBudget(starter, Number.NaN)) &&
    validateCover({ ...starter, effects: 4 }).ok &&
    !validateCover({ ...starter, effects: 13 }).ok &&
    !validateCover({ ...starter, effects: 2.5 }).ok,
  'a cap the face cannot count against is refused by the editor and named by the validator',
)
check(
  renderToStaticMarkup(createElement(CoverFace, { doc: starter })).includes('data-effect-budget="2"') &&
    renderToStaticMarkup(createElement(CoverFace, { doc: effectedFace })).includes('data-effect-budget="4"'),
  'the painted face carries the effects cap it was given, and starts on the shipped 2',
)
const outlinedNode = coverScreenNode(outlinedFace).children.find((node) => node.kind === 'text')
check(
  outlinedNode?.style?.art === 'outline' &&
    !coverScreenNode(starter).children.some((node) => node.kind === 'text' && node.style?.art),
  'every text piece on an outlined face carries the art, and a filled face carries none',
)
check(
  renderToStaticMarkup(createElement(CoverFace, { doc: outlinedFace })).includes('data-render-text-art="outline"') &&
    renderToStaticMarkup(createElement(CoverFace, { doc: starter })).includes('data-render-text-art="fill"'),
  'the painted face says which art each word wears, so the stylesheet rule and a gate read the same attribute',
)
const switchedFill = setCoverBgFill(noiseFace, { kind: 'gradient' })
check(
  setCoverBgFill(starter, { kind: 'noise', grain: 400 }).bgFill?.grain === 100 &&
    setCoverBgFill(starter, { kind: 'noise', grain: 40 }).bgFill?.grain === undefined &&
    setCoverBgFill(starter, { kind: 'gradient', angle: 400 }).bgFill?.angle === 359 &&
    setCoverBgFill(starter, { kind: 'gradient', angle: 30 }).bgFill?.angle === 30 &&
    switchedFill.bgFill?.kind === 'gradient' &&
    switchedFill.bgFill.grain === undefined &&
    switchedFill.bgFill.angle === undefined,
  'a fill keeps only what its kind paints and clamps its numbers like every other field, so switching kind leaves nothing behind',
)
check(
  noiseMarkup.includes('data-cover-fill="noise"') &&
    noiseMarkup.includes('cover-face-noise') &&
    noiseMarkup.includes('feTurbulence') &&
    noiseMarkup.includes('data-cover-fill-css=') &&
    noiseMarkup.includes('to{background-position:120px 120px}') &&
    /* The grain is the raster node's now, and the face paints its colour only: two layers of the same
       turbulence would be twice the grain. The root's own tag must carry the colour and no texture, and the
       shader wrapper must carry the seeded still. */
    /background:var\(--cover-face-bg\)/.test(
      noiseMarkup.slice(noiseMarkup.indexOf('class="cover-face cover-face-noise"'), noiseMarkup.indexOf('>', noiseMarkup.indexOf('class="cover-face cover-face-noise"'))),
    ) &&
    !/url\(/.test(
      noiseMarkup.slice(noiseMarkup.indexOf('class="cover-face cover-face-noise"'), noiseMarkup.indexOf('>', noiseMarkup.indexOf('class="cover-face cover-face-noise"'))),
    ) &&
    !noiseMarkup.includes('radial-gradient(130% 76% at 50% -12%'),
  'a noise face paints its colour on the face, drifts its grain, and drops the theme wash it no longer wears',
)
/* The raster node: the noise fill is a shader with a seeded still, and the tree keeps children = blocks. */
const noiseNodes = coverScreenNode(noiseFace)
const raster = noiseNodes.background
check(
  raster?.kind === 'raster' &&
    raster.shader === 'noise' &&
    raster.params.grain === 64 &&
    raster.params.seed === 0 &&
    raster.still === coverPaintNoise(64) &&
    noiseNodes.children.length === noiseFace.blocks.length,
  'a noise face composes a raster node behind the blocks, with the grain and the pinned seed its still uses',
)
check(
  noiseMarkup.includes(`data-shader="noise"`) &&
    noiseMarkup.includes(`data-shader-seed="0"`) &&
    noiseMarkup.includes(`data-shader-grain="64"`) &&
    noiseMarkup.includes('data-shader-still="seeded"') &&
    String(raster?.still).includes("seed%3D'0") &&
    noiseMarkup.includes('seed%3D'),
  'the raster node renders as a canvas over its deterministic still, and the still names its seed',
)
check(
  coverScreenNode(starter).background === undefined &&
    coverScreenNode(setCoverBgFill(starter, { kind: 'gradient', angle: 30 })).background === undefined &&
    coverScreenNode(setCoverBgFill(starter, { kind: 'mesh' })).background === undefined,
  'only a shader-backed fill composes a raster node: Solid, Gradient and Mesh stay CSS',
)
const gradientFace = setCoverBgFill(starter, { kind: 'gradient', angle: 30 })
const gradientMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: gradientFace }))
check(
  gradientMarkup.includes('linear-gradient(30deg, #121212, rgba(236,234,226,0.25)) #121212') &&
    gradientMarkup.includes('data-cover-fill="gradient"') &&
    !/class="cover-face cover-face-noise"/.test(gradientMarkup) &&
    (gradientMarkup.match(/data-cover-block=/g) ?? []).length === starter.blocks.length,
  'a gradient face paints its angle over the colour and keeps every piece',
)
check(
  coverFaceFill(starter) === undefined && coverFaceFill(gradientFace)?.startsWith('linear-gradient(30deg'),
  'a face with no fill carries no background image, and one with a fill gets the image the painter writes',
)
/* The fill's motion: the same five modes and 0–100 speed main carries, painted on the fill's own layer so the
   pieces never move with it. */
const pulsingFace = setCoverBgFill(starter, { kind: 'gradient', motion: 'pulse', speed: 60 })
const pulsingMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: pulsingFace }))
check(
  pulsingFace.bgFill?.motion === 'pulse' &&
    pulsingFace.bgFill.speed === 60 &&
    pulsingMarkup.includes('data-cover-bg-motion="pulse"') &&
    pulsingMarkup.includes('data-cover-bg-fill=""') &&
    pulsingMarkup.includes('animation-duration:30s') &&
    !/data-cover-bg-fill=""[^>]*animation-name:cover-fill-pulse[^>]*>/.test(noiseMarkup),
  'a fill carries main\'s motion vocabulary on its own layer: pulse at speed 60 is a 30 s loop',
)
check(
  refusesEdit(() => setCoverBgFill(starter, { kind: 'gradient', motion: 'wobble' })) &&
    setCoverBgFill(pulsingFace, { ...pulsingFace.bgFill, motion: 'none' }).bgFill?.motion === undefined &&
    setCoverBgFill(pulsingFace, { ...pulsingFace.bgFill, speed: 40 }).bgFill?.speed === undefined &&
    validateCover(pulsingFace).ok,
  'an unknown motion is refused, and none or the default speed drops the field rather than storing it',
)
const fillDriver = memoryDriver()
check(writeCover(fillDriver, noiseFace).ok, 'a noise face writes through the shared store')
check(
  readCover(fillDriver).doc?.bgFill?.kind === 'noise' && readCover(fillDriver).doc.bgFill.grain === 64,
  'a saved fill comes back from storage, so a noise face is not flat on the next load',
)
check(
  validateCover({ ...starter, theme: 'clay' }).ok && !validateCover({ ...starter, theme: 'sea' }).ok,
  'the validator carries a theme it knows and refuses one it does not',
)
const themeStore = memoryDriver()
check(
  writeCover(themeStore, clayWearer).ok && readCover(themeStore).doc?.theme === 'clay',
  'a theme survives the store round trip',
)
const legacyClay = JSON.parse(V7_EXPORT)
legacyClay.theme = 'clay'
const legacySea = JSON.parse(V7_EXPORT)
legacySea.theme = 'sea'
check(
  documentFromLegacy(JSON.parse(V7_EXPORT))?.theme === 'ink' && documentFromLegacy(legacyClay)?.theme === 'clay',
  'a face migrated from the prototype keeps the theme it wore',
)
check(documentFromLegacy(legacySea)?.theme === undefined, 'a theme this build dropped is not carried into the document')

/* 17f. A fill's ink follows the colours it paints: both halves of a gradient that crosses light and dark get paper */
const splitFillDoc = {
  v: COVER_DOC_VERSION,
  bg: '#121212',
  bgFill: { kind: 'gradient', to: '#ECEAE2', angle: 90 },
  blocks: [
    { id: 'left', type: 'text', col: 0, row: 0, w: 2, h: 1, props: { text: 'LEFT' } },
    { id: 'right', type: 'text', col: 4, row: 0, w: 2, h: 1, props: { text: 'RIGHT' } },
    { id: 'chip', type: 'rect', col: 0, row: 2, w: 2, h: 1, props: {}, paint: { kind: 'solid', value: 'paper' } },
  ],
  dock: [],
}
const leftColour = coverFaceColourAt(splitFillDoc, blockRect(0, 0, 2, 1))
const rightColour = coverFaceColourAt(splitFillDoc, blockRect(4, 0, 2, 1))
const splitNodes = coverScreenNode(splitFillDoc).children
check(
  coverFaceStops(splitFillDoc).join(',') === '#121212,#ECEAE2' &&
    (luminance(leftColour) ?? 1) < 0.2 &&
    (luminance(rightColour) ?? 0) > 0.3,
  'a face fill reports the two colours it paints, and a gradient reports the colour behind any box on it',
)
check(
  splitNodes[0].style.color === COVER_THEMES.ink.paper &&
    splitNodes[1].style.color === COVER_THEMES.clay.paper &&
    splitNodes[2].fill === COVER_THEMES.ink.paper,
  'a gradient that crosses from dark to light inks each half’s words and pieces with the paper that reads there',
)
const worstOf = (entry) => Math.min(contrastRatio('#121212', entry.paper) ?? 0, contrastRatio('#ECEAE2', entry.paper) ?? 0)
const splitInk = coverThemeOnStops(COVER_THEMES.clay, ['#121212', '#ECEAE2'])
check(
  COVER_THEME_IDS.every((id) => worstOf(splitInk) >= worstOf(COVER_THEMES[id]) - 1e-9),
  'a theme over a light-to-dark fill takes the paper whose worst stop reads best, rather than betting on one end',
)
check(
  coverFaceTheme({ ...splitFillDoc, bgFill: { kind: 'gradient' } }).paper === COVER_THEMES.ink.paper &&
    coverFaceTheme(splitFillDoc, { left: 36, top: 826, width: 446, height: 182 }).paper === COVER_THEMES.ink.paper,
  'a one-tap gradient keeps the ink the face was resolved for, and the dock reads the fill at its own corner',
)

/*
 * 19. Stage 4: taps, motion and rules.
 *
 * Three things are pinned here. The vocabulary, so an effect or a gesture cannot be added by accident. The
 * runtime, so a step that names something missing is an error with a sentence rather than a tap that looks
 * like it worked — the requirement this stage is judged on. And the panels, so the controls the sheet shows
 * are the ones the editor and the painter actually read.
 */
const tapApps = [
  { id: 'photos', name: 'Photos' },
  { id: 'settings', name: 'Settings' },
]
const actDoc = (act, over = {}) => ({
  v: COVER_DOC_VERSION,
  bg: '#121212',
  blocks: [{ id: 'a', type: 'progress', col: 0, row: 0, w: 4, h: 1, props: { value: 10, thickness: 54, ends: 'round' }, ...(act ? { act } : {}), ...over }],
  dock: [],
})
const actFace = {
  v: COVER_DOC_VERSION,
  bg: '#121212',
  blocks: [
    {
      id: 'a',
      type: 'progress',
      col: 0,
      row: 0,
      w: 4,
      h: 1,
      props: { value: 10, thickness: 54, ends: 'round' },
      act: { tap: { eff: 'plusOne' }, hold: { eff: 'showhide', to: 'b' }, swipe: { eff: 'openApp', to: 'photos' } },
    },
    { id: 'b', type: 'rect', col: 0, row: 1, w: 2, h: 1, props: {} },
    { id: 'c', type: 'text', col: 2, row: 1, w: 2, h: 1, props: { text: 'Fade', size: 40, weight: 600 }, motion: 'fade' },
  ],
  dock: [],
}

check(
  COVER_ACT_EFFECTS.join(',') === 'openApp,showhide,haptic,flashlight,plusOne,reset' &&
    COVER_GESTURES.join(',') === 'tap,hold,swipe' &&
    COVER_ACT_EFFECTS.every((eff) => COVER_ACT_NAMES[eff]),
  'the brief’s six effects and three gestures, each with the name the sheet prints',
)
check(
  COVER_ACT_TARGET.openApp === 'app' && COVER_ACT_TARGET.plusOne === 'piece' && COVER_ACT_TARGET.flashlight === 'none',
  'every effect says what it names, so a step can be checked before it is stored',
)
check(
  isCoverAct({ tap: { eff: 'showhide', to: 'b' } }) &&
    !isCoverAct({ tap: { eff: 'explode', to: 'b' } }) &&
    !isCoverAct({ tap: { eff: 'openApp' } }) &&
    !isCoverAct({ pinch: { eff: 'haptic' } }) &&
    isCoverAct({ tap: { eff: 'haptic' } }),
  'an act is a gesture the face knows, with a target when the effect needs one and none when it does not',
)

const openStep = applyCoverAct(actFace, EMPTY_FACE_STATE, 'a', 'swipe', tapApps)
check(openStep.open === 'photos' && openStep.error === undefined, 'a swipe naming an app the shell has opens it')
const missingApp = applyCoverAct(actDoc({ tap: { eff: 'openApp', to: 'maps' } }), EMPTY_FACE_STATE, 'a', 'tap', tapApps)
check(
  /No app called “maps”/.test(missingApp.error ?? '') && missingApp.state === EMPTY_FACE_STATE,
  'a tap naming an app that is not there says so, and changes nothing',
)
const hidden = applyCoverAct(actFace, EMPTY_FACE_STATE, 'a', 'hold', tapApps)
check(
  hidden.state.hidden.join(',') === 'b' && resolveFace(actFace, hidden.state).blocks.length === 2,
  'a hold that hides another piece puts it away, and the painter stops painting it',
)
const shownAgain = applyCoverAct(actFace, hidden.state, 'a', 'hold', tapApps)
check(shownAgain.state.hidden.length === 0 && resolveFace(actFace, shownAgain.state).blocks.length === 3, 'the same hold brings it back')
const missingPiece = applyCoverAct(actDoc({ tap: { eff: 'showhide', to: 'p9' } }), EMPTY_FACE_STATE, 'a', 'tap', tapApps)
check(/No piece called “p9”/.test(missingPiece.error ?? ''), 'a tap naming a piece the face does not hold says so')
const plus = applyCoverAct(actDoc({ tap: { eff: 'plusOne' } }), EMPTY_FACE_STATE, 'a', 'tap', tapApps)
check(resolveFace(actDoc(null), plus.state).blocks[0].props.value === 11, 'a +1 tap moves the piece’s own reading by one')
const atCeiling = applyCoverAct(actDoc({ tap: { eff: 'plusOne' } }, { props: { value: 100, thickness: 54, ends: 'round' } }), EMPTY_FACE_STATE, 'a', 'tap', tapApps)
check(resolveFace(actDoc(null, { props: { value: 100, thickness: 54, ends: 'round' } }), atCeiling.state).blocks[0].props.value === 100, '+1 stops at 100 instead of wrapping')
const reset = applyCoverAct(actDoc({ tap: { eff: 'reset' } }), { hidden: [], values: { a: 42 } }, 'a', 'tap', tapApps)
check(reset.state.values.a === 0, 'reset puts the count back to zero')
const noValue = applyCoverAct(
  { v: COVER_DOC_VERSION, bg: '#121212', blocks: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 2, h: 1, props: {}, act: { tap: { eff: 'plusOne' } } }], dock: [] },
  EMPTY_FACE_STATE,
  'a',
  'tap',
  tapApps,
)
check(/has no reading to count/.test(noValue.error ?? ''), 'a +1 on a piece with no reading says so rather than counting nothing')
check(
  applyCoverAct(actFace, EMPTY_FACE_STATE, 'b', 'tap', tapApps).state === EMPTY_FACE_STATE &&
    applyCoverAct(actFace, EMPTY_FACE_STATE, 'zz', 'tap', tapApps).error !== undefined,
  'a gesture the piece does not listen to is a no-op, and an id that is not a piece is an error',
)

/* Motion: the piece carries it to the node, the surface writes it to the wrapper, the face animates it. */
check(COVER_MOTIONS.join(',') === 'still,fade,breathe,tick,follow,morph' && isCoverMotion('fade') && !isCoverMotion('swirl'), 'the six motions the brief names, and a name it does not')
const motionNode = coverScreenNode({ ...actFace, blocks: [actFace.blocks[2]] }).children[0]
check(motionNode.origin?.motion === 'fade', 'a moving piece carries its motion on the node origin')
check(coverScreenNode({ ...actFace, blocks: [actFace.blocks[1]] }).children[0].origin?.motion === undefined, 'a still piece carries none')
const motionMarkup = renderToStaticMarkup(createElement(CoverFace, { doc: { ...actFace, motionSpeed: 1.5 } }))
check(
  motionMarkup.includes('data-cover-motion="fade"') &&
    motionMarkup.includes('@keyframes cover-motion-fade') &&
    motionMarkup.includes('@keyframes cover-motion-breathe') &&
    motionMarkup.includes('prefers-reduced-motion'),
  'the face writes the motion onto the block, ships the keyframes, and stops them for reduced motion',
)
check(motionMarkup.includes('--cover-motion-speed:1.5'), 'the one speed slider reaches the stylesheet through the face')
const fadeRect = coverScreenNode({ ...actFace, blocks: [actFace.blocks[2]] }).children[0].rect
check(
  motionMarkup.includes('position:absolute;inset:0;transform-origin:') &&
    motionMarkup.includes(`transform-origin:${fadeRect.x + fadeRect.w / 2}% ${fadeRect.y + fadeRect.h / 2}%`),
  'a moving piece keeps a box of its own — the face, pivoted on the piece — so its animation cannot collapse its shapes',
)

/* Rules: the two sentences the browser can read, evaluated purely against one instant. */
const ruleInstant = { now: new Date(2026, 10, 28, 8, 15), steps: 4000, battery: 0.5 }
check(
  ruleValue('battery', ruleInstant) === 50 && ruleValue('goal', ruleInstant) === 50 && ruleValue('steps', ruleInstant) === 4000,
  'a rule reads its source the way the piece does: a percentage for battery and goal, a count for steps',
)
const readingRule = { id: 'r1', kind: 'if', source: 'battery', op: '<', value: 60, effect: 'hide', target: 'a' }
check(
  ruleMatches(readingRule, ruleInstant) && !ruleMatches({ ...readingRule, value: 40 }, ruleInstant),
  'an IF rule is in force on the right side of its comparison only',
)
const windowRule = { id: 'r2', kind: 'from', from: '07:00', to: '10:00', effect: 'show', target: 'a' }
check(
  ruleMatches(windowRule, ruleInstant) &&
    !ruleMatches(windowRule, { ...ruleInstant, now: new Date(2026, 10, 28, 10, 0) }) &&
    ruleMatches({ ...windowRule, from: '22:00', to: '06:00' }, { ...ruleInstant, now: new Date(2026, 10, 28, 23, 30) }) &&
    !ruleMatches({ ...windowRule, from: '22:00', to: '06:00' }, ruleInstant),
  'FROM is half-open, and a window that ends before it starts is the night, not nothing',
)
check(ruleSentence(readingRule) === 'IF battery < 60 then hide a.' && ruleSentence(windowRule) === 'FROM 07:00 to 10:00 then show a.', 'a rule reads as the sentence the sheet shows')
const ordered = evaluateRules([readingRule, { ...readingRule, id: 'r2', effect: 'show' }], ['a'], ruleInstant)
const reordered = evaluateRules([{ ...readingRule, effect: 'show' }, { ...readingRule, id: 'r2', effect: 'hide' }], ['a'], ruleInstant)
check(ordered.hidden.length === 0 && reordered.hidden.join(',') === 'a', 'the last matching rule decides: a later show undoes an earlier hide, and the other way round')
check(
  evaluateRules([{ ...readingRule, target: 'p9' }], ['a'], ruleInstant).problems[0].includes('No piece “p9”'),
  'a rule naming a piece the face does not hold is a problem with a sentence, not a silent miss',
)

/* The editor writes what the sheet composed, and refuses what cannot run. */
const ruleDoc = { ...actFace, blocks: actFace.blocks.slice(0, 2) }
check(nextRuleId(ruleDoc) === 'r1' && nextRuleId({ ...ruleDoc, rules: [readingRule] }) === 'r2', 'rules are numbered one past the highest, so each is addressable')
const withRule = addRule(ruleDoc, { ...readingRule, id: nextRuleId(ruleDoc) })
check(withRule.rules?.length === 1 && removeRule(withRule, 'r1').rules === undefined, 'a rule is added, and removing the last one leaves no empty list')
check(refusesEdit(() => addRule(ruleDoc, { ...readingRule, id: 'r1', target: 'p9' })), 'a rule naming a piece the face does not hold is refused rather than stored')
check(refusesEdit(() => addRule(ruleDoc, { ...readingRule, id: 'r1', op: '==' })), 'a rule with a comparison the face cannot make is refused')
const fullRules = Array.from({ length: COVER_RULE_MAX }, (_, index) => ({ ...readingRule, id: `r${index + 1}` }))
check(refusesEdit(() => addRule({ ...ruleDoc, rules: fullRules }, { ...readingRule, id: 'r99' })), `a face refuses more than the ${COVER_RULE_MAX} rules it draws`)
check(isCoverRule(readingRule) && !isCoverRule({ ...readingRule, kind: 'when' }), 'a rule is one of the two sentences the face can read')
check(
  validateCover({ ...ruleDoc, rules: [readingRule] }).ok && !validateCover({ ...ruleDoc, rules: [{ ...readingRule, op: '==' }] }).ok,
  'the document validator carries a rule it can read and refuses one it cannot',
)

/* The panels: the controls exist, and they are the ones the editor and the painter read. */
check(
  textPanel.includes('data-cover-gesture-effect="tap"') &&
    textPanel.includes('data-cover-gesture-effect="hold"') &&
    textPanel.includes('data-cover-gesture-effect="swipe"') &&
    textPanel.includes('data-cover-motion-option="fade"'),
  'the Edit tab renders one row per gesture and the motion chips',
)
check(ringPanel.includes('data-cover-motion-option="follow"') && !rectPanel.includes('data-cover-motion-option="follow"'), 'Follow is offered to a bound piece and withheld from a fixed one')
check(refusesEdit(() => setBlockAct(actFace, 'a', 'tap', { eff: 'explode' })), 'an effect the face cannot run is refused by the editor, not stored')
const selfHide = applyCoverAct(actDoc({ tap: { eff: 'showhide' } }), EMPTY_FACE_STATE, 'a', 'tap', tapApps)
check(selfHide.state.hidden.join(',') === 'a' && !selfHide.error, 'a show / hide step with no piece names the piece it was made on')
const acted = setBlockAct(actFace, 'b', 'tap', { eff: 'showhide', to: 'b' })
check(blockOf(acted, 'b').act?.tap?.eff === 'showhide' && blockOf(setBlockAct(acted, 'b', 'tap', null), 'b').act === undefined, 'the editor writes a step, and clearing the last gesture drops the act')
check(blockOf(setBlockMotion(actFace, 'b', 'breathe'), 'b').motion === 'breathe' && blockOf(setBlockMotion(setBlockMotion(actFace, 'b', 'breathe'), 'b', 'still'), 'b').motion === undefined, 'a motion is set, and Still is the absence of one')
check(refusesEdit(() => setBlockMotion(actFace, 'b', 'swirl')), 'a motion the face does not paint is refused')
check(
  setMotionSpeed(ruleDoc, 1.3).motionSpeed === 1.25 && setMotionSpeed(ruleDoc, 9).motionSpeed === COVER_MOTION_SPEED.max && setMotionSpeed(ruleDoc, 0.1).motionSpeed === COVER_MOTION_SPEED.min,
  'the one speed rounds to its step and clamps to its range',
)

const facePanelProps = {
  pieces: 2,
  theme: 'ink',
  typeArt: 'fill',
  onTypeArt: () => {},
  reference: '',
  onReference: () => {},
  multiSelect: true,
  onMultiSelect: () => {},
  dock: [],
  onTheme: () => {},
  onBg: () => {},
  onFill: () => {},
  onDock: () => {},
  rules: [readingRule],
  ruleTargets: ['a', 'b'],
  problems: [],
  speed: 1.5,
  onSpeed: () => {},
  onRule: () => {},
  onDropRule: () => {},
}
const facePanelOn = (bg, theme = 'ink', fill = null, typeArt = 'fill') =>
  renderToStaticMarkup(createElement(FacePanel, { ...facePanelProps, bg, theme, fill, typeArt }))
const facePanelMarkup = facePanelOn('#121212')
check(
  (facePanelMarkup.match(/data-cover-bg-fill="[a-z]+"/g) ?? []).length === 5 &&
    facePanelMarkup.includes('data-cover-bg-fill="solid" aria-pressed="true"') &&
    facePanelOn(COVER_THEMES.ink.face, 'ink', { kind: 'mesh' }).includes('data-cover-bg-fill="mesh" aria-pressed="true"'),
  'one chip per fill, Solid pressed on a flat face and Mesh pressed once the face wears it, so a kind is one tap',
)
check(
  facePanelOn(COVER_THEMES.ink.face, 'ink', { kind: 'noise', grain: 20 }).includes('data-cover-bg-grain=') &&
    facePanelOn(COVER_THEMES.ink.face, 'ink', { kind: 'gradient' }).includes('data-cover-bg-angle=') &&
    facePanelOn(COVER_THEMES.ink.face, 'ink', { kind: 'gradient' }).includes('data-cover-bg-to='),
  'the Face tab offers the fill’s own number once one is chosen',
)
/* P8: the face's own words wear the same three arts main's theme offers, one chip each. */
check(
  (facePanelMarkup.match(/data-cover-type-art-option="[a-z]+"/g) ?? []).length === 3 &&
    facePanelMarkup.includes('data-cover-type-art-option="fill" aria-pressed="true"') &&
    facePanelOn('#121212', 'ink', null, 'outline').includes('data-cover-type-art-option="outline" aria-pressed="true"') &&
    facePanelOn('#121212', 'ink', null, 'outline').includes('data-cover-type-art-option="fill" style=') === false,
  'one Type chip per art, Fill pressed until the face wears Outline, and the pressed chip is the one the face paints',
)
/* P4: the two document rows the cover now binds — the critique pass and the piece's plugin slot. */
const critiqueDoc = critiqueCover(starter)
check(
  isCoverCritique(critiqueDoc) &&
    critiqueDoc.v === 1 &&
    Array.isArray(critiqueDoc.findings) &&
    !isCoverCritique({ v: 1, checked: 0, findings: [{ piece: 'a' }] }),
  'the critique pass returns a critique document, and a finding outside its one rule is refused',
)
check(
  !validateCover({ ...starter, critique: { v: 2, checked: 0, findings: [] } }).ok,
  'a stored critique that is not a critique document is refused rather than painted as clean',
)
const pluginDoc = setBlockPlugin(starter, 'p1', COVER_PLUGIN_BLOCKS[0])
check(
  validateCover(pluginDoc).ok &&
    isCoverPluginBlock(pluginDoc.blocks.find((block) => block.id === 'p1').props.plugin) &&
    setBlockPlugin(pluginDoc, 'p1', null).blocks.find((block) => block.id === 'p1').props.plugin === undefined &&
    !isCoverPluginBlock({ plugin: 'lumen.weather', block: 'not-contributed' }),
  'a piece stores a block the registry contributes, clears it to none, and refuses a block no plugin carries',
)
const slotFace = renderToStaticMarkup(createElement(CoverFace, { doc: pluginDoc }))
const bareFace = renderToStaticMarkup(createElement(CoverFace, { doc: starter }))
check(
  slotFace.includes('PLUGIN SLOT') &&
    slotFace.includes('weather-strip') &&
    !bareFace.includes('PLUGIN SLOT') &&
    pluginDoc.blocks.find((block) => block.id === 'p1').props.plugin.block === 'weather-strip',
  'a piece hosting a plugin block paints a labelled slot on the face, and a piece without one paints none',
)
check(
  facePanelMarkup.includes('data-cover-critique-run=') && facePanelMarkup.includes('Not run'),
  'the Face tab offers the critique pass and says when it has not run',
)
const findingsPanel = renderToStaticMarkup(
  createElement(FacePanel, {
    ...facePanelProps,
    bg: '#121212',
    critique: '1 finding · 7 checked',
    findings: [{ piece: 't', detail: '2.90:1 against #121212, below its 4.5:1 floor' }],
  }),
)
check(
  findingsPanel.includes('data-cover-critique-finding="t"') &&
    findingsPanel.includes('2.90:1 against #121212, below its 4.5:1 floor') &&
    !facePanelMarkup.includes('data-cover-critique-finding='),
  'the Face tab lists each stored finding with its piece and how far it missed, and lists none before a pass',
)
/* A critique saved before the sentence dropped its leading piece id must still read with the piece named once. */
const legacyFindingsPanel = renderToStaticMarkup(
  createElement(FacePanel, {
    ...facePanelProps,
    bg: '#121212',
    critique: '1 finding · 1 checked',
    findings: [{ piece: 'p6', detail: 'p6 paints its words at 1.00:1 against #121212, below its 4.5:1 floor' }],
  }),
)
const legacyFinding = legacyFindingsPanel.match(/<li[^>]*data-cover-critique-finding="p6"[^>]*>[\s\S]*?<\/li>/)?.[0] ?? ''
/* The attribute names the piece too, so the count is over the visible words only. */
const legacyWords = legacyFinding.replace(/<[^>]*>/g, ' ')
check(
  (legacyWords.match(/p6/g) ?? []).length === 1 && legacyWords.includes('1.00:1 against #121212'),
  'a finding stored before the format change reads cleanly, its piece named once',
)
/* The critique is part of the face, so the store must hand it back; dropping it makes a saved pass read as `Not run`. */
const critiqueStore = memoryDriver()
const legacyCritique = {
  v: 1,
  checked: 1,
  findings: [{ piece: 'p6', detail: 'p6 paints its words at 1.00:1 against #121212, below its 4.5:1 floor' }],
}
check(
  writeCover(critiqueStore, { ...starter, critique: legacyCritique }).ok &&
    readCover(critiqueStore).doc?.critique?.findings[0]?.detail === legacyCritique.findings[0].detail,
  'a stored critique survives the document store’s rebuild, legacy sentence and all',
)
/*
 * Every field of the document, not only the ones each feature remembers to test: the reference guide and the
 * multi-select setting were on disk and never in the read-back, and the spread is what stops the next field going
 * the same way. The source check is the part that fails for a field added after today.
 */
const everyFieldDoc = {
  ...starter,
  theme: 'clay',
  bgFill: { kind: 'noise', grain: 60, motion: 'drift', speed: 60 },
  rules: [readingRule],
  motionSpeed: 1.25,
  textArt: 'outline',
  targets: 48,
  frameBudget: 12,
  effects: 4,
  multiSelect: false,
  reference: COVER_IMAGE_IDS[0],
  critique: { v: 1, checked: 1, findings: [{ piece: 'p6', detail: '1.00:1 against #121212, below its 4.5:1 floor' }] },
}
const everyDriver = memoryDriver()
check(writeCover(everyDriver, everyFieldDoc).ok, 'a face with every cover field set writes through the store')
const everyBack = readCover(everyDriver).doc
const optionalCoverFields = [
  'theme',
  'bgFill',
  'rules',
  'motionSpeed',
  'textArt',
  'targets',
  'frameBudget',
  'effects',
  'multiSelect',
  'reference',
  'critique',
]
check(
  everyBack !== null &&
    optionalCoverFields.every((key) => everyBack[key] !== undefined) &&
    everyBack.multiSelect === false &&
    everyBack.reference === COVER_IMAGE_IDS[0] &&
    (everyBack.rules ?? []).length === 1,
  'every optional cover field reads back, including the reference guide and the multi-select setting',
)
const storageSource = readFileSync(new URL('../src/os/cover/storage.ts', import.meta.url), 'utf8')
check(
  storageSource.includes('...(stored as CoverDoc)'),
  'readCover carries fields by spreading the stored document, so a field added later cannot be dropped by a forgotten line',
)
check(
  wordsPanel.includes('data-cover-plugin=') &&
    wordsPanel.includes('weather-strip') &&
    wordsPanel.includes('clock-strip') &&
    wordsPanel.includes('None</option>'),
  'Edit offers the plugin blocks the installed registry contributes, and None',
)
check(
  JSON.stringify(setCoverCritique(starter, critiqueDoc).critique) === JSON.stringify(critiqueDoc),
  'the critique the pass produced is the document the editor stores, by value',
)
/* The cover binds the two effect rows on its own face too, rather than sending the reader to main. */
const motionFace = setCoverBgFill(starter, { kind: 'noise', grain: 64, motion: 'drift', speed: 60 })
const motionPanel = facePanelOn(motionFace.bg, motionFace.theme ?? 'ink', motionFace.bgFill)
check(
  motionPanel.indexOf('data-cover-bg-fill-motion="drift"') > motionPanel.indexOf('data-cover-bg-grain=') &&
    motionPanel.includes('data-cover-bg-fill-motion="drift" aria-pressed="true"') &&
    !motionPanel.includes('data-cover-bg-fill-motion="none" aria-pressed="true"') &&
    (motionPanel.match(/data-cover-bg-fill-motion="/g) ?? []).length === 5 &&
    /data-cover-bg-fill-speed=""[^>]*value="60"/.test(motionPanel),
  'the Face tab carries the fill motion chips and its speed, so effects.backgroundMode and effects.backgroundSpeed are reachable on the cover itself, and the kind\'s own numbers sit above them',
)
check(
  setCoverBgFill(motionFace, { ...motionFace.bgFill, motion: 'pulse' }).bgFill.motion === 'pulse' &&
    setCoverBgFill(motionFace, { ...motionFace.bgFill, speed: 25 }).bgFill.speed === 25 &&
    !facePanelOn(motionFace.bg, 'ink', { ...motionFace.bgFill, motion: undefined }).includes('data-cover-bg-fill-speed'),
  'and a tap writes the fill: the mode and speed land in the document the raster paints, and a still fill hides the speed',
)
check(
  facePanelOn(COVER_THEMES.ink.face, 'ink', { kind: 'gradient', to: '#B83418' }).includes('<option value="#B83418" selected="">Custom #B83418</option>'),
  'a face fill with a custom second colour reads back as that colour, not as the lift',
)
check(
  facePanelMarkup.includes('data-cover-rule="r1"') &&
    facePanelMarkup.includes('IF battery &lt; 60 then hide a.') &&
    facePanelMarkup.includes('data-cover-rule-add=') &&
    facePanelMarkup.includes('data-cover-window-add=') &&
    facePanelMarkup.includes('data-cover-motion-speed='),
  'the Face tab lists each rule as its sentence, offers both composers, and carries the one speed slider',
)
check(
  facePanelMarkup.includes('data-cover-bg-options=') &&
    facePanelMarkup.includes('data-cover-bg-option="#121212"') &&
    facePanelMarkup.includes('data-cover-bg-option="#E2E2E0"') &&
    facePanelMarkup.includes('aria-label="Ink background"') &&
    facePanelMarkup.includes('aria-pressed="true"'),
  'the Face tab switches the background with one labelled swatch per theme face, the current one pressed',
)
const inkBackedPanel = facePanelOn(COVER_THEMES.ink.face, 'clay')
check(
  (inkBackedPanel.match(/data-cover-theme-ink="#ECEAE2 #FF5C30"/g) ?? []).length === 2 &&
    !inkBackedPanel.includes('background:#3A3A3C'),
  'on an Ink background both theme cards preview the light paper and orange the face paints, not Clay’s authored charcoal',
)
const clayBackedPanel = facePanelOn(COVER_THEMES.clay.face, 'clay')
check(
  (clayBackedPanel.match(/data-cover-theme-ink="#3A3A3C #B83418"/g) ?? []).length === 2 &&
    !clayBackedPanel.includes('background:#ECEAE2') &&
    !clayBackedPanel.includes('background:#FF5C30'),
  'on a Clay background both cards preview the charcoal and brick that pairing paints',
)
check(
  COVER_THEME_IDS.every((themeId) =>
    COVER_THEME_IDS.every((bgId) => {
      const bg = COVER_THEMES[bgId].face
      const ink = coverThemeOn(COVER_THEMES[themeId], bg)
      return facePanelOn(bg, themeId).includes(`data-cover-theme-ink="${ink.paper} ${ink.accent}"`)
    }),
  ),
  'each card previews exactly the ink the painter resolves, across all four theme and background pairings',
)
check(
  COVER_THEME_IDS.every((id) => inkBackedPanel.includes(`aria-describedby="cover-theme-${id}-ink"`)) &&
    inkBackedPanel.includes('data-cover-theme-ink-notes=') &&
    inkBackedPanel.includes('Ink previews light paper and orange ink on the Ink background.') &&
    inkBackedPanel.includes('Clay previews light paper and orange ink on the Ink background.'),
  'each theme card describes in words the ink it previews on an Ink background',
)
check(
  clayBackedPanel.includes('Ink previews charcoal and brick ink on the Clay background.') &&
    clayBackedPanel.includes('Clay previews charcoal and brick ink on the Clay background.') &&
    !clayBackedPanel.includes('previews light paper and orange'),
  'the description follows the background: charcoal and brick named on a Clay face',
)
const cardMarkup = (id) => {
  const start = inkBackedPanel.indexOf(`data-cover-theme="${id}"`)
  return inkBackedPanel.slice(start, inkBackedPanel.indexOf('</button>', start))
}
check(
  COVER_THEME_IDS.every((id) => !cardMarkup(id).includes('previews')),
  'the description sits outside the card, so the card’s own name and piece count stay what they were',
)
check(
  facePanelOn('#101012').includes('on the #101012 background.') &&
    facePanelOn('#101012').includes('Clay previews light paper and orange ink'),
  'a face painted a colour no theme carries is named by that colour, and its ink still described',
)

const actedLauncher = renderToStaticMarkup(createElement(CoverLauncher, { doc: actFace, apps: tapApps, onOpenApp: () => {}, onEdit: () => {} }))
check(
  actedLauncher.includes('data-cover-act="a"') &&
    actedLauncher.includes('data-cover-act-gestures="tap,hold,swipe"') &&
    !actedLauncher.includes('data-cover-act="b"'),
  'the launcher gives a piece with gestures its own button, and a piece without none',
)
const hiddenActed = renderToStaticMarkup(
  createElement(CoverLauncher, {
    doc: { ...actFace, blocks: actFace.blocks.map((block) => (block.id === 'a' ? { ...block, hidden: true } : block)) },
    apps: tapApps,
    onOpenApp: () => {},
  }),
)
check(
  !hiddenActed.includes('data-cover-block="a"') && !hiddenActed.includes('data-cover-act="a"'),
  'a piece a tap put away stops painting, and leaves no invisible gesture button behind for the keyboard to land on',
)
check(
  hiddenActed.includes('data-cover-restore-row') &&
    hiddenActed.includes('data-cover-restore="a"') &&
    hiddenActed.includes('aria-label="Show piece a again"') &&
    !hiddenActed.includes('data-cover-restore="b"'),
  'it gets a visible, labelled Show chip instead — one per piece that is away, and none for a piece that is not',
)
check(!actedLauncher.includes('data-cover-restore-row'), 'a face with nothing away shows no Show chips at all')
const ruleDocSaved = {
  ...actFace,
  rules: [{ id: 'r1', kind: 'if', source: 'steps', op: '>', value: 0, effect: 'hide', target: 'a' }],
  motionSpeed: 1.75,
}
const rulesDriver = memoryDriver()
check(writeCover(rulesDriver, ruleDocSaved).ok, 'a face with a rule writes through the shared store')
check(
  readCover(rulesDriver).doc?.rules?.length === 1 &&
    readCover(rulesDriver).doc.rules[0].target === 'a' &&
    readCover(rulesDriver).doc.motionSpeed === 1.75,
  'a saved rule and the one speed come back from storage — the reader keeps the fields the face reads',
)
const ruledLauncher = renderToStaticMarkup(
  createElement(CoverLauncher, { doc: ruleDocSaved, apps: tapApps, onOpenApp: () => {} }),
)
check(
  !ruledLauncher.includes('data-cover-block="a"') && !ruledLauncher.includes('data-cover-act="a"'),
  'a rule that is in force puts its piece away on the face, and leaves no gesture surface behind it',
)
const windowLauncher = renderToStaticMarkup(
  createElement(CoverLauncher, {
    doc: {
      ...actFace,
      rules: [{ id: 'r1', kind: 'from', from: '00:00', to: '23:59', effect: 'hide', target: 'b' }],
    },
    apps: tapApps,
    onOpenApp: () => {},
  }),
)
check(!windowLauncher.includes('data-cover-block="b"'), 'a time window that covers now bites through the same read')
const brokenLauncher = renderToStaticMarkup(
  createElement(CoverLauncher, { doc: { ...actFace, rules: [{ ...readingRule, target: 'p9' }] }, apps: tapApps, onOpenApp: () => {} }),
)
check(
  brokenLauncher.includes('data-cover-act-error') && brokenLauncher.includes('No piece “p9”'),
  'a rule naming a missing piece is said on the face, which is the loud channel a tap uses too',
)

/* A face migrated from the prototype keeps what the prototype stored, and drops what it cannot read. */
const legacyAct = documentFromLegacy({
  v: 7,
  layouts: {
    cover: {
      bg: '#121212',
      pieces: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 2, h: 1, props: {}, style: {}, act: { tap: { eff: 'showhide', to: 'a' } }, motion: 'breathe', hidden: true }],
      dock: [],
    },
  },
})
check(
  legacyAct?.blocks[0].act?.tap?.eff === 'showhide' && legacyAct.blocks[0].motion === 'breathe' && legacyAct.blocks[0].hidden === true,
  'migration carries a v7 act, motion and hidden flag',
)
const legacyJunk = documentFromLegacy({
  v: 7,
  layouts: { cover: { bg: '#121212', pieces: [{ id: 'a', type: 'rect', col: 0, row: 0, w: 2, h: 1, props: {}, style: {}, act: { tap: { eff: 'explode' } }, motion: 'swirl' }], dock: [] } },
})
check(legacyJunk?.blocks[0].act === undefined && legacyJunk?.blocks[0].motion === undefined, 'migration drops an act or motion this build cannot run, and keeps the piece')

/* 20. The controls the brief's acceptance faces are built from: a marker, a toggle, a slider and a round button */
const pressedDock = setDockSlot(starterCover(), 0, { kind: 'toggle', on: true })
check(
  pressedDock.dock[0].kind === 'toggle' &&
    pressedDock.dock[0].on === true &&
    validateCover(pressedDock).ok &&
    setDockSlot(pressedDock, 0, { kind: 'app' }).dock[0].on === false &&
    refusesEdit(() => setDockSlot(starterCover(), 99, { kind: 'toggle' })) &&
    refusesEdit(() => setDockSlot(starterCover(), 0, { kind: 'dial' })),
  'a dock slot is made a toggle and pressed, an app slot never carries the pressed state, and an unknown slot or kind is refused',
)
const clayOnDark = { ...setCoverTheme(starterCover(), 'clay'), bg: '#121212' }
const buttonAdd = addTile(clayOnDark, 'button')
const buttonNode = coverScreenNode(buttonAdd.doc).children.find((node) => node.origin?.id === buttonAdd.id)
check(
  buttonNode?.kind === 'group' &&
    buttonNode.children[0].radius === 999 &&
    buttonNode.children[1].fill === '#121212',
  'a button’s inner disc is the face’s own colour, so it stays a hole on a face repainted under another theme',
)
const toggleOff = coverBlockNode({ id: 't1', type: 'toggle', col: 0, row: 0, w: 2, h: 1, props: { on: false } })
const toggleOn = coverBlockNode({ id: 't2', type: 'toggle', col: 0, row: 0, w: 2, h: 1, props: { on: true } })
check(
  toggleOff.children.length === 2 &&
    toggleOn.children.length === 2 &&
    toggleOff.children[1].rect.x < toggleOn.children[1].rect.x &&
    toggleOff.children[0].fill !== toggleOn.children[0].fill,
  'a toggle paints a track and a knob, and switching it on lights the track and moves the knob right',
)
const sliderHalf = coverBlockNode({ id: 's', type: 'slider', col: 0, row: 0, w: 4, h: 1, props: { value: 50 } })
check(
  sliderHalf.children.length === 3 &&
    Math.abs(sliderHalf.children[1].rect.w - sliderHalf.rect.w / 2) < 1e-6 &&
    Math.abs(
      sliderHalf.children[2].rect.x + sliderHalf.children[2].rect.w / 2 - (sliderHalf.rect.x + sliderHalf.rect.w / 2),
    ) < 1e-6,
  'a slider paints its lit track to the reading and puts its thumb on that reading',
)
const buttonPiece = coverBlockNode({ id: 'b', type: 'button', col: 0, row: 0, w: 1, h: 1, props: {} })
check(
  buttonPiece.kind === 'group' &&
    buttonPiece.children[0].radius === 999 &&
    buttonPiece.children[1].radius === 999 &&
    buttonPiece.children[1].rect.w < buttonPiece.children[0].rect.w &&
    near(
      (buttonPiece.children[0].rect.w / 100) * FACE.width,
      (buttonPiece.children[0].rect.h / 100) * FACE.height,
      1e-6,
    ) &&
    near(
      (buttonPiece.children[1].rect.w / 100) * FACE.width,
      (buttonPiece.children[1].rect.h / 100) * FACE.height,
      1e-6,
    ),
  'a button is a round cap with a smaller round disc inside it, circles in face pixels rather than the cell’s oval',
)
const markedBar = coverBlockNode({ id: 'm', type: 'progress', col: 0, row: 0, w: 4, h: 1, props: { value: 40, marker: 80 } })
const pointed = (node) => node.kind === 'shape' && node.shape === 'triangle'
check(
  pointed(markedBar.children[2]) &&
    Math.abs(markedBar.children[2].rect.y + markedBar.children[2].rect.h - markedBar.children[1].rect.y) < 1e-9 &&
    Math.abs((markedBar.children[2].rect.w / 100) * FACE.width - 28) < 1e-9 &&
    markedBar.children[2].rect.h > 0 &&
    markedBar.children[2].fill === (markedBar.children[1].fill === COVER_THEMES.ink.accent ? COVER_THEMES.ink.paper : COVER_THEMES.ink.accent),
  'the bar’s marker is a 28 px triangle whose point meets the bar, in the ink the bar is not painted',
)
const markedRuler = coverBlockNode({ id: 'r', type: 'ruler', col: 0, row: 0, w: 6, h: 1, props: { count: 12, major: 6, marker: 25 } })
const rulerMarker = markedRuler.children[markedRuler.children.length - 1]
check(
  markedBar.children.length === 3 &&
    markedRuler.children.length === 15 &&
    pointed(rulerMarker) &&
    Math.abs(rulerMarker.rect.x + rulerMarker.rect.w / 2 - (markedRuler.rect.x + markedRuler.rect.w * 0.25)) < 1e-9 &&
    Math.abs(rulerMarker.rect.w - markedBar.children[2].rect.w) < 1e-9 &&
    rulerMarker.fill === COVER_THEMES.ink.accent,
  'a bar and a ruler carry the same triangle marker at its own reading, standing in the face’s paper over the scale',
)
const triangleMarkup = paintBlock(markedBar.children[2])
check(
  triangleMarkup.includes('data-render-shape="triangle"') &&
    triangleMarkup.includes('clip-path:polygon(50% 100%, 0% 0%, 100% 0%)') &&
    !triangleMarkup.includes('border-radius') &&
    !paintBlock(markedBar.children[0]).includes('clip-path'),
  'a triangle node paints its clip path and no corner radius, where a rect paints a box: the marker is a triangle on screen, not only in the tree',
)
const barForMarker = { ...starterCover(), blocks: [{ id: 'x', type: 'progress', col: 0, row: 0, w: 4, h: 1, props: {} }] }
const controlsFace = addTile(addTile(addTile({ ...starterCover(), blocks: [] }, 'toggle').doc, 'slider').doc, 'button').doc
check(
  ['toggle', 'slider', 'button'].every((type) => blockTemplate(type) !== undefined) &&
    controlsFace.blocks.map((block) => block.type).join(',') === 'toggle,slider,button' &&
    ADD_TILES.some((tile) => tile.id === 'toggle') &&
    ADD_TILES.some((tile) => tile.id === 'slider') &&
    ADD_TILES.some((tile) => tile.id === 'button'),
  'Toggle, Slider and Button are library pieces the + tab adds, so a card is built from the sheet',
)
check(
  setBlockProp(barForMarker, 'x', 'marker', 400).blocks[0].props.marker === 100 &&
    setBlockProp(barForMarker, 'x', 'marker', -20).blocks[0].props.marker === 0 &&
    coverBlockNode({ ...barForMarker.blocks[0] }).children.length === 2,
  'the marker is a 0–100 field clamped like every other number, and a bar with none paints no marker',
)

/* 21. The brief's four acceptance faces, built only through the operations the sheet calls */
const acceptance = acceptanceFaces()
const acceptanceDoc = (id) => acceptance.find((face) => face.id === id)?.doc
const ofType = (doc, type) => doc.blocks.filter((block) => block.type === type)
const pillsOf = (doc) => doc.blocks.filter((block) => block.type === 'rect' && block.radius === 999)
check(
  acceptance.map((face) => face.id).join(',') === 'a,b,c,d' &&
    acceptance.every((face) => validateCover(face.doc).ok && face.doc.blocks.length > 0),
  'all four of the brief’s acceptance faces build into documents the validator accepts',
)
const faceAAcceptance = acceptanceDoc('a')
check(
  faceAAcceptance.bgFill?.kind === 'noise' &&
    pillsOf(faceAAcceptance).length >= 4 &&
    ofType(faceAAcceptance, 'dots').length === 1 &&
    faceAAcceptance.dock.length === 8,
  '(a) a noise face carries a list of pill labels, a dot clock pill and the full dock',
)
const faceBAcceptance = acceptanceDoc('b')
check(
  faceBAcceptance.blocks.filter((block) => block.paint?.kind === 'mesh').length >= 2 &&
    ofType(faceBAcceptance, 'progress').some((block) => block.props.marker > 0) &&
    ofType(faceBAcceptance, 'ruler').some((block) => block.props.marker > 0) &&
    ofType(faceBAcceptance, 'dots').length >= 2 &&
    ofType(faceBAcceptance, 'ring').length === 1 &&
    ofType(faceBAcceptance, 'ring').some((block) => block.props.value === 72 && block.props.thickness === 10 && block.props.dotted === true) &&
    ofType(faceBAcceptance, 'dots').some((block) => !block.props.text && block.props.count === 6 && block.props.on === 4) &&
    faceBAcceptance.blocks.some((block) => block.bind === 'steps'),
  '(b) mesh cards carry a bound Steps card, a dot-text ring, a Battery bar with a marker, Sound as dots, a Fold ruler and a Light card',
)
const faceCAcceptance = acceptanceDoc('c')
check(
  faceCAcceptance.theme === 'clay' &&
    faceCAcceptance.blocks.some((block) => block.paint?.depth === 'raised') &&
    faceCAcceptance.blocks.some((block) => block.paint?.depth === 'pressed') &&
    ofType(faceCAcceptance, 'knob').length === 1 &&
    ofType(faceCAcceptance, 'knob').some((block) => block.props.dotted === true) &&
    ofType(faceCAcceptance, 'slider').length === 1 &&
    ofType(faceCAcceptance, 'toggle').some((block) => block.props.on === true) &&
    ofType(faceCAcceptance, 'toggle').some((block) => block.props.on === false) &&
    ofType(faceCAcceptance, 'button').length >= 3 &&
    ofType(faceCAcceptance, 'ring').length === 1 &&
    ofType(faceCAcceptance, 'ring').some((block) => block.props.value === 88 && block.props.thickness === 12) &&
    faceCAcceptance.dock.some((slot) => slot.kind === 'toggle' && slot.on === true),
  '(c) Clay carries a raised card, a pressed pill, a knob, both toggle states, a slider, round buttons, a gauge and a pressed dock',
)
const faceDAcceptance = acceptanceDoc('d')
check(
  faceDAcceptance.bgFill?.kind === 'gradient' &&
    faceDAcceptance.blocks.map((block) => `${block.id}:${block.col},${block.row}`).join(',') ===
      faceAAcceptance.blocks.map((block) => `${block.id}:${block.col},${block.row}`).join(',') &&
    pillsOf(faceDAcceptance).length === pillsOf(faceAAcceptance).length,
  '(d) one tap turns face (a) from Noise to Gradient and keeps every pill where it was',
)
check(
  acceptance.every((face) =>
    face.doc.blocks.every((block) =>
      ADD_TILES.some(
        (tile) =>
          blockTemplate(tile.type)?.type === block.type ||
          (tile.id === 'pill' && block.type === 'rect' && block.radius === 999),
      ),
    ),
  ),
  'every piece in every acceptance face is a tile the + tab offers, so no face needs anything the editor cannot place',
)
check(
  acceptance.every((face) => coverScreenNode(face.doc).children.length === face.doc.blocks.length),
  'each acceptance face composes to one painted node per piece',
)

if (errors.length) {
  console.error(`cover gate failed (${errors.length}):`)
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}
console.log(`OK: ${passes.length} checks — grid arithmetic, lens invariant, tokens, exact v7 nesting, bg and dock, single-key storage, one-way migration, the painted face, the composed face nodes, paint and type, the shared library, the face default, the starter, the live dock, launcher and studio apart, the studio shell, every library tile, the graph, compass and level, the knob, chips and stepper, the fills and depth, the More panel, the Clay theme, a theme's ink on any background, links and the way back, undo and redo, the taps, the motion and the rules`)
