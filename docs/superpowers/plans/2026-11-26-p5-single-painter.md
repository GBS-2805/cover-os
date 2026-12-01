# P5 — one painter: the cover face as a composition document

**Status:** steps 1–7 implemented (the `props` carrier, the `NodeSurface` extraction, the cover node builder with the `ring`/`dots` shapes, the face painting through the one painter, the ink/photo/type pass, the cell editor, and the default flip), plus the product pass that makes the flipped face usable (starter cover, idle sheet, live dock, preview shelf, block links).

Step 4 notes: the `dots` piece is settled as the prototype's dot matrix of its text (`dotSvg`/`GLYPHS`), so `p1`'s `8:38` still shows. The shell's `PunchHoles` camera rings are no longer drawn over the face (`OsRoot` renders them only when `mode !== 'face'`); the face's own `CAMERA.lenses` cutout is the only camera on it. The face screenshot after the swap is `artifacts/evidence/p5-step4-face-no-punch.png`; it also records what step 5 owns — the assetless `image` piece paints nothing, `rect` pieces paint in `currentColor` because `style.paint` is not migrated, and text inherits the face size rather than the piece's `size`.

Step 5 notes: the three gaps that screenshot recorded are closed, and the step is narrowed to exactly those
three — `style.paint` now migrates (`CoverBlockDoc.paint`, validated to a hex or the `paper`/`accent`/`none`
tokens) and paints as a rect's fill, a text's ink and a ring's arc, with an unpainted rect painting
`transparent` as the prototype's shape case does; an assetless `image` resolves `wall-great-wave` through
`cover/assets.ts` to the bundled `great-wave-cover.webp` and paints it cover-fitted; and a text (or `number`)
piece paints at its own `props.size`/`weight` with the prototype's `inset()` pad and tracking, instead of the
inherited face size. `number` moved from the quiet rect to display text at its 43-unit size. The re-shot face
is `artifacts/evidence/p5-step5-face.png` (11 blocks, 0 punch zones, 2 lenses). Step 5b notes (the rest of the visual pass): the three remaining differences that pass recorded are closed.
A piece's `style.radius`/`style.opacity` now migrate to `CoverBlockDoc.radius`/`opacity` (validated: a whole
0–999 px corner, an alpha in 0–1) and ride the node as `radius`/`opacity`; a shape tile and a photo take the
piece's corner or Ink's `THEMES.ink.radius` of 34, text keeps its square corners, and any piece may carry its
alpha. A `text`/`number` piece's `props.va` is carried and painted as the prototype's `vaPad`: `top`/`bottom`
align to that edge inside the 24 px floor, `mid` stays centred, so `p4`'s `0` sits on its cell's bottom edge.
The ring carries the prototype's `q(.14)` track (`coverQuiet(0.14)`) as the ring's background under the arc,
and the painter's ring paints it with `background-color` beneath the conic `background-image`.

Verified against the prototype itself on 2026-11-27: the same page loaded from `_incoming/cover-os` in the
same browser reported `p2`/`p8` `border-radius: 26px`, `p6` `34px`, `p4` `flow-end` with `padding: 24px 32px`
at 43 px, `p3` `flow-start` with `padding: 24px` at 22 px, `p9` centred at 43 px with `padding: 0 32px`, `p5`
centred at 30 px with `padding: 0 24px`, and `p7`'s track `rgba(236,234,226,0.14)` under an `#FF5C30` arc. The
port's DOM reports the same value for every one of them; the only differences are the ones the port already
accepts — the ring's CSS radius is 999 on a masked div rather than 0 on an svg, the arc shows the document's
`value` (64) rather than a bound reading, and the number shows its `text` (`0`) rather than a live step count.
The fresh face is `artifacts/evidence/p5-step5b-face.png`.

Step 6 notes (the cell editor): `cover/editor.ts` holds the pure operations — `moveBlock(doc, id, dCol, dRow)`
and `resizeBlock(doc, id, dW, dH)` return a new `CoverDoc`, clamp inside `GRID`, keep a block's span and paint
data, never mutate the input, and throw on an id the document does not hold, the contract `layout/editor.ts`
keeps. `cover/CellEditor.tsx` mounts over the face: one pointer target per block quad, the selected block's
44 px corner handle (inside the block, so an edge cell never clips it), and the sheet along the bottom — the
prototype's 70 px peek, a grab over a readout row carrying the selected block's id/type/cell and the save
status. `Face.tsx` gained a `children` slot so the overlay and sheet are painted last, inside the face's
tokens and corners; `OsRoot` mounts `CellEditor` in face mode. Every commit goes through
`writeCover(browserDriver(), doc)`, so an edit lands in `lumen.cover.v1` and `lumen.layout.v1` is not
reachable from the face. Only a real cell change writes: a tap selects and leaves the document alone.

One design change during the step: the pointer-to-cell mapper is `cellAt(x, y)`, the cell nearest the point,
clamped to the grid. A strict "null in the 14 px gap" mapper (the shape sketched for step 6) made a drag
impossible to start on the middle of a wide block, because a block's own rect spans the gaps between its
cells. Rounding to the nearer cell also makes a drag cross a cell boundary at its halfway point instead of
falling into a dead strip.

Verified: `verify-cover` renders the editor to static markup (11 hit rects, the sheet and its readout) and
round-trips a one-cell move through the store, asserting `lumen.layout.v1` byte-identical afterwards. In the
browser at `?compose=1` (1100 × 1300), dragging `p6` one cell right moved it from `0,0` to `1,0`, the sheet
read `p6 · image · 1,0 4×3` / `Saved · 11 blocks`, the handle measured 44 × 44, and after a reload the block
was still at `1,0` with the layout sentinel untouched; a tap alone selected the block and wrote nothing. The
evidence shot is `artifacts/evidence/p5-step6-editor.png`.

Step 6 review: the editor was cut back to what carries weight — `editor.ts` keeps one `cells()` helper (whole
number, clamped, non-finite reads as zero) instead of a clamp plus a whole-number helper, and `withCell`
looks the block up instead of carrying a `found` flag; `CellEditor.tsx` drops the second copy of the document
held in a ref (a pointerup commits the state React has already flushed), looks the face up with optional
chaining, inlines the four one-line style constants, and shares one `onKeyDown(block, mode)` between the block
(move) and its handle (resize). Focusing a hit rect now selects its block, each hit rect is a focus stop, and
the handle is focusable with its own arrow keys, so the whole editor works without a pointer; the key handler
stops propagation, without which an arrow on the handle resized *and* moved. The handle carries `z-index: 2`
so it is still grabbable over a block that overlaps another block's hit rect — found by dragging it after a
move that put `p6` under `p5`, and re-observed once fixed: with `p6` at `1,0 4×3` the centre of its handle
lies inside `p5`'s box, `elementFromPoint` there returns the handle rather than `p5`'s hit rect, and dragging
that handle one cell left leaves `1,0 3×3` in the face, in the sheet (`p6 · image · 1,0 3×3`) and in
`lumen.cover.v1`, still after a reload, with `p5` untouched at `4,2 2×1`. Resize persistence was proven in the browser the same way as the move: handle
drag takes `p6` from `0,0,4,3` to `0,0,5,3`, the sheet and `lumen.cover.v1` agree, and a reload keeps it.

Step 6 also carries the two edits it had left without a caller. The sheet's row is the editor's dock: `Add
block` appends the prototype's default piece — `BLOCKS.rect`'s 2 × 1 with its paper paint, at the first grid
slot no block occupies, the prototype's `findSpot` minus its camera test, which is redundant here because
no cell of the 6 × 6 grid touches a lens and the gate asserts that over all 36 — selects it, and says
`no clear cell` in the save status when the grid has no room and the block takes the emptiest slot, as the
prototype's `addPiece` does. `Remove` takes the selected block away and clears the selection; both commit
through `writeCover`, so `lumen.cover.v1` is still the only key either can touch, and a new id is one past
the highest `p<n>` the face holds.

The dock's picker adds the type, not just a rectangle. `BLOCK_LIBRARY` in `editor.ts` is the prototype's
`BLOCKS` table reduced to the six types the painter draws — rectangle, text, number, dot text, ring, image —
each with the width, height, default props and fill that table declares (`text` lands as "Thursday" at 40,
`number` as "0" at 96, `dots` as "8:38", `ring` as 2 × 2 with value 64 and an accent arc, `image` at 2 × 2
with no paint). `addBlock(doc, type)` reads that table, throws on a type it does not hold, and copies the
props so a later edit cannot write through to the defaults; the dock's `<select>` (`data-cover-type`) is the
picker. P5c's shelf — the previewed, searchable library — is still not this step, and the dock's four-slot
row is still P5b; the sheet's four tabs and its expansion remain the prototype's inspector.

Observed in the browser (Chromium, 1100 × 1300, `?compose=1`, fixture seeded, `lumen.layout.v1` sentinel):
with nothing selected `Remove` is disabled and a forced click on it changes nothing (`Ready`, eleven
blocks); selecting `p10` and pressing `Remove` leaves ten blocks, `Saved · 10 blocks`, and ten after a
reload; `Add block` then puts `p12` at `0,5 2×1` — the slot the removal cleared, not the first occupied
one — painted `rgb(236,234,226)` with a 34 px corner, selected in the sheet (`p12 · rect · 0,5 2×1`),
stored as eleven blocks, and still `0,5 2×1` after a reload; removing it returns ten blocks in the face, in
`lumen.cover.v1` and after a reload. Add on the untouched fixture, whose grid is full, lands `p12` at
`0,0 2×1` and says so: `Saved · 12 blocks · no clear cell`. The picker was proven the same way: clearing
`p9` and `p10` (nine blocks), choosing `Ring` in the dock's select and pressing `Add block` puts `p12` at
`0,4 2×2` — the only 2 × 2 slot the two removals cleared — read out as `p12 · ring · 0,4 2×2`, painted
`conic-gradient(from -90deg, rgb(255,92,48) 230.4deg, …)` (the same 64 % arc as `p7`), stored with
`{ value: 64, thickness: 9 }` and an accent paint, ten blocks in the face and in `lumen.cover.v1`, and
still `ring 0,4 2×2` after a reload. Evidence: `artifacts/evidence/p5-step6-dock-types.png`. The layout sentinel is byte-identical after every step. Evidence:
`artifacts/evidence/p5-step6-dock.png`.

Step 7 notes (2026-11-27): the cover's default is the face. `compose.ts` now owns `surfaceMode(surface,
search)` — `?legacy=1` is `legacy` on either surface, the cover is `face`, the inner display keeps `editorial` —
and `OsRoot` mounts from that one call instead of testing `?compose=1` or `lumen.compose.v1`. The stored flag
is no longer consulted for the cover; `?legacy=1` is its rollback, and `?compose=1` still resolves the same
face, so an old bookmark keeps working. The block library moved out of `editor.ts` into `cover/library.ts`,
with the prototype's synonyms (`label`, `gauge`, `photo`) as `aliases`; the painter's text/number metrics and
its ring thickness are read from those entries, so a ring that names no thickness paints the dock's 9 instead
of the painter's former 8, and the two cannot drift again. Observed in Chromium at 1100 × 1300 with the
fixture seeded and the `lumen.layout.v1` sentinel written: `/` with no query at all and no stored flag paints
the face and its sheet — eleven blocks, `rect` in the picker, zero editorial and zero legacy markup, no
`data-compose` attribute; `/?legacy=1` paints the old launcher's `home-screen` with its nine app tiles
and no face; a reload of `/` still paints eleven blocks with `p7` at `4,3 2×2`, and the sentinel is
byte-identical throughout. Evidence: `artifacts/evidence/p5-step7-default-face.png` and
`artifacts/evidence/p5-step7-legacy.png`. `verify-cover` grew to 298 checks (sections 16 and 17).

Product pass (2026-11-27, after the flip): the face is a launcher now, not an editor. `cover/starter.ts`
authors the ink starter a profile with no document opens on — eleven blocks, the photo linked to Photos and
the `TUNE` tile to Settings, and a dock of four apps this build ships (`Clock`, `Photos`, `Notes`,
`Settings`) instead of the prototype's absent `Me / Map / Fit / Tune`; the starter is handed out fresh per
call and written only by the first edit. `cover/apps.ts` resolves a dock slot or a block link by app id or
label (`resolveCoverApp`), and `Face` turns a resolved slot into a real button with that app's icon — a
slot naming something this build does not have stays drawn, `aria-disabled`, so a migrated face never
offers a dead control. `CoverBlockDoc.tap` carries an app id (validated `^[A-Za-z0-9:._-]{1,96}$`), the
sheet's link control sets or clears it, a linked block shows a dot and opens its app on a double tap or
Enter, and `OsRoot` keeps the face mounted under the app layer so `back` returns to the same document.
The sheet is closed by default: 44 px of grab, the inspector row `hidden` behind `aria-expanded`, and the
dock fades out while it is open so the panel never cuts the row in half. The raw type select is gone;
`Add block` opens a shelf of six chips that paint each type's own look (the dots' `8:38`, the ring's arc,
the photo), and a chip adds that type directly.

Observed in Chromium, 1100 × 1300: a cleared profile opens `/` on eleven starter blocks with no empty
hint and the dock at opacity 1 — no stored `lumen.cover.v1` yet; the sheet reads
`data-cover-sheet-open="false"` at 44 px. Tapping `Clock` opens `.app-clock` with the face still mounted;
`Esc` returns to the face. The grab opens the sheet, the dock fades to 0, `Add block` reveals six chips,
and the `ring` chip puts `p12` at `0,0 2×2` (`Saved · 12 blocks · no clear cell`, twelve in the store);
the readout names `p12 · ring · 0,0 2×2` and the shelf closes itself. Selecting `p1` shows `photos` in the
link control, and a double tap opens `.app-photos`; `Esc` returns to twelve blocks, and a reload still
paints twelve with `p12` at `0,0 2×2`. The layout sentinel is byte-identical throughout. Two deviations
from the prototype are deliberate: the dock label takes the 11 px step (the prototype's 26 was sized for
three-letter names, and `Settings` overflowed), and the dock is faded while the sheet is open.
Evidence: `artifacts/evidence/p5-idle-cover.png`, `artifacts/evidence/p5-editor-shelf.png`.
`verify-cover` grew to 318 checks (section 18).
**Owner phase:** P5 (after P3's face and P4's shell work).
**Depends on:** `src/os/cover/{Face,storage,geometry,tokens}.ts`, `src/os/layout/{render,DocumentSurface,CanvasEditor,editor,status}.ts`,
`src/os/contracts/render.ts`, `src/os/compose.ts`.

## Why P5 exists

Two painters draw the same vocabulary. `layout/render.ts` turns a `LayoutDoc` into a `RenderNode`
tree that `DocumentSurface.paint()` draws with percentages; `cover/Face.tsx` turns a `CoverDoc` into
hand-written JSX with face pixels, its own tile styles, its own dock and its own empty state. The
documents are different on purpose — a 16 × 32 percentage phone sheet versus a 6 × 6 grid on a
948 × 1048 face — but the painting is not: both draw rounded tiles, labels, shapes, widgets and
app grids. Today a fix to tile ink, radius or empty state has to be made twice, and the face paints a
block's *type* instead of its content because `CoverDoc` carries no `props` at all.

P5 merges the second half only: **one paint function, two node builders.** The layout renderer keeps
owning `LayoutDoc`; the face gets `coverScreenNode()`, a `CoverDoc` → `RenderNode` builder; and
`Face.tsx` keeps the chrome no other surface has (background, lenses, dock row, corner radius) while
its blocks come from the renderer. The face editor is the third deliverable: it has to move a cell on a
grid, not a free rectangle, and it must write `lumen.cover.v1` — never `lumen.layout.v1`, which stays
the legacy Home's document.

Do not start the default flip here. The face stays behind `?compose=1` / `lumen.compose.v1` until
steps 1–4 pass and the visual pass in step 5 signs off.

## Deliverable 1 — the `props` carrier (`CoverDoc` v2)

`CoverDoc` today is `{ bg, blocks: { id, type, col, row, w, h }[], dock }` in an envelope
(`ENVELOPE_VERSION` 1). The blocks lose everything the prototype's pieces carry except geometry.

**Schema** (`src/os/cover/storage.ts`):

```ts
export interface CoverDoc {
  v: 2
  bg: string
  blocks: CoverBlockDoc[]
  dock: CoverDockSlot[]
}

export interface CoverBlockDoc extends CoverBlock {
  /** The prototype's `piece.props`, carried verbatim but validated by type. */
  props: JsonObject
}
```

- A document without `v` is v1: `props: {}` for every block, upgraded **in memory on read**, never
  rewritten by a read. The next edit writes v2. This matches the store's rule that reading never
  rewrites a document.
- `validateCover` accepts both shapes and returns the upgraded document; `blocks[].props` must be a
  plain JSON object, depth ≤ 3, ≤ 24 keys per object, ≤ 1 KiB serialised, values limited to string,
  finite number, boolean, null and arrays of those. Anything else is refused with the path named, the
  way every other validator in this repo refuses.
- `documentFromLegacy` (v7 import) carries `piece.props` through a per-type allowlist, not blind:
  `text → { text, role }`, `clock → { face, scale }`, `ring → { value, max, label, thickness }`,
  `dots → { count, on, text }`, `apps → { page }`, `widget → { widgetId, size }`, `image → { assetId, fit }`.
  The `ring`/`dots` entries are the fields the captured export actually carries
  (`p7` `{ value: 64, thickness: 8 }`, `p1` `{ text: '8:38' }`), not the guessed set.
  An unknown type keeps `{}` and paints as a rect, so a newer prototype type cannot inject a field the
  face does not understand.
- `props` is **paint data only**. It never grants host data, never names a plugin and is never read by
  `pluginHost`; the plugin surface on the cover is out of scope.

**Verification:** `node scripts/verify-cover.mjs` gains: v1 → v2 read keeps blocks and dock and reports
upgraded; a v2 document with a 2 KiB props blob is refused; the real v7 export migrates `props` for
`text`/`clock`/`widget` pieces and leaves the legacy key byte-identical; an unknown type's props are
dropped rather than carried.

## Deliverable 2 — face blocks through `layout/render.ts`

Extract the painter, add the face builder.

1. **One painter.** `DocumentSurface.tsx` splits into:
   - `NodeSurface` — `paint(root: RenderNode)` plus the exported `paintNode`, unchanged behaviour and
     `data-render-*` hooks;
   - `DocumentSurface` — reads the `LayoutDoc` for its surface and renders `<NodeSurface nodes={layoutScreenNode(doc, screen)} />`.
2. **One node builder for the face.** New `src/os/cover/render.ts`:

```ts
export function coverScreenNode(doc: CoverDoc): RenderNode  // group, rect 0,0,100,100
export function coverBlockNode(block: CoverBlockDoc): RenderNode
export function facePercent(rect: Rect): Rect               // blockRect(...) px → % of FACE
```

   Children are painted in array order; the prototype's `order` and `z` are not in the repo document, so
   array order is the contract (the same rule `layoutScreenNode` uses for ties).
3. **Block type → node kind** (one switch, no default JSX in `Face.tsx`):

| `block.type` | `RenderNode` | Notes |
| --- | --- | --- |
| `text`, `label` | `text` | `props.role` maps to the existing `TextRole`, `caption` by default |
| `clock` | `text` | `props.face` selects the face; time comes from `props`, not `Date.now()` in the builder |
| `ring`, `gauge` | `shape: 'ring'` | new variant: transparent fill, inset ring from ink |
| `dots` | `shape: 'dots'` | new variant: `props.count` / `props.on` painted as dots |
| `apps` | `apps` | `props.page` |
| `widget` | `widget` | `resolveWidgetRef(props.widgetId, props.size)`; unknown id keeps the atlas fallback |
| `image`, `photo` | `image` | `props.assetId`, `props.fit` |
| `rect`, unknown | `shape: 'rect'` | the current quiet tile |

   `RenderNode`'s `shape` union grows by `'ring'` and `'dots'`; `paintNode` draws both with `--cover-*`
   tokens via a small `data-cover-ink` scope, so `Face.tsx` stays the only place that sets the ink.
4. **`Face.tsx` keeps only chrome:** the background, the resolved ink variables, the dock row, the two
   lenses, the corner radius and the `data-cover-face` / `data-cover-lens` attributes. Its blocks become
   `<NodeSurface nodes={coverScreenNode(doc).children} />` inside the face root, and the `data-cover-block`
   / `data-cover-block-type` / `data-cover-cell` attributes move onto the block nodes so the existing gate
   keeps asserting the same markup.

**Verification:** `verify-cover` keeps every existing `data-cover-*` assertion and adds: a block at
`(1,0,2,1)` composes to a node whose rect equals `blockRect(1,0,2,1)` / FACE in percent (within 1e-6);
block count and order match; `text`, `widget` and unknown types reach `text`, `widget` and `shape` nodes;
`coverScreenNode` of an empty face is a group with zero children and the face still paints `data-cover-empty`;
the dock and lenses are untouched by the renderer. `verify-layout` keeps passing for the layout builder.

## Deliverable 3 — the editor targets the face

The face's editor is a **cell editor**, not a free canvas. `SHEET.tabs` already names `edit`; the sheet is
where it mounts (`SHEET.peek` 70 today), not `LayoutApp`, which stays the legacy Home editor.

- **Geometry helpers** in `cover/geometry.ts`: `cellFromPoint(x, y): { col, row } | null` (null inside the
  14 px gaps and outside the grid), `facePercent(rect)`, `percentToCell(percent)` and
  `cellSpanFromDelta(dx, dy, start)` that rounds a drag to whole cells and clamps to the grid.
- **Gestures** in a new `cover/editor.ts` (pure, mirroring `layout/editor.ts`): `moveBlock(doc, id, dCol, dRow)`,
  `resizeBlock(doc, id, dW, dH)`, `addBlock(doc, type, cell)`, `removeBlock(doc, id)`, `setDock(doc, index, slot)`.
  Every function returns a new document, clamps to `GRID.cols/rows`, refuses an overlap only where the
  prototype does, and never mutates in place — the same contract `layout/editor.ts` already keeps.
- **Persistence:** the editor writes `writeCover(browserDriver(), doc)`. It never writes
  `lumen.layout.v1`; the legacy key stays the legacy Home's. A refused write shows the validator's first
  error inline, as `CanvasEditor` does today.
- **Targets:** 44 px minimum from `TOUCH_FLOOR` for the resize handle, the block's whole rect for drag, and a
  visible selection ring drawn with `onFace()` alpha (not a new colour). Pointer capture on the block, the
  same event shape `CanvasEditor` uses, so a touch drag does not scroll the sheet.
- **Reachability:** the editor is mounted only when the face is the cover's painter (`?compose=1` or
  `lumen.compose.v1`); with the flag off, nothing in the sheet changes. The dock row is editable in a later
  pass (P5b): four slots, name/kind/on, no drag.

**Verification:** `verify-cover` (or a new `verify-face-editor` unit wired into `verify-all`) proves
`cellFromPoint(cellRect(c,r).left + 1, top + 1) === {c,r}`, a gap point returns null, `moveBlock` by one cell
round-trips through the store and reads back at the same cell, `resizeBlock` clamps at one cell and at the
grid edge, `removeBlock` leaves the dock alone, and no edit changes `lumen.layout.v1` bytes. `verify-layout`
proves `coverScreenNode(moveBlock(doc, ...))` moves exactly one node. Browser: open the sheet with the flag
on, drag one block, reload, the block is in the new cell and the face's `data-cover-lens`/dock are unchanged;
44 px handle measured from the DOM box.

## Step plan

| # | Step | Done when | Verified by |
| --- | --- | --- | --- |
| 1 | `CoverDoc` v2 + `props` validation + v7 allowlist | migration tests pass, no eager rewrite on read | `node scripts/verify-cover.mjs`, `bun run typecheck` |
| 2 | `NodeSurface` extraction, `layout/render.ts` untouched in behaviour | layout gates unchanged, `data-render-*` identical | `node scripts/verify-layout.mjs`, `node scripts/verify-widgets.mjs` |
| 3 | `cover/render.ts` + `ring`/`dots` shape variants | node-level parity asserted, not eyeballed | `node scripts/verify-cover.mjs` |
| 4 | `Face.tsx` paints through `NodeSurface`, chrome stays | same `data-cover-*` markup, empty face intact | `verify-cover`, `verify:browser` (face at `?compose=1`) |
| 5 | Visual pass against `_incoming/cover-os` | ink, radius, gap and label sizes match the prototype within 1 px | side-by-side capture; note every accepted difference in the plan record |
| 6 | `cover/editor.ts` + cell editor in the sheet | drag/resize persist by cell; no layout-key writes | new unit + browser drag/reload |
| 7 | Flip the default (separate change) | cover with no flag paints the face; `?legacy=1` still the old launcher | `bun run verify:gates`, `verify:browser` |

## Non-goals

- No plugin host or data binding on the cover; `props` is paint-only.
- No free-form block placement: the document stays grid-addressed.
- No motion beyond `COVER_MOTION.fast`.
- No second control for the dock (P5b), no widget picker on the face (P5c).
- No change to `LayoutDoc`, `layoutScreenNode` or the legacy Home's editor.
- No rewrite of existing `lumen.cover.v1` documents at boot; they upgrade on read and are written as v2 by
  the next edit.

## Risks and how the gate catches them

| Risk | Catch |
| --- | --- |
| Percent rounding drifts a cell | exact `blockRect`/FACE comparison at 1e-6, and a round-trip `cell → percent → cell` for all 36 cells |
| `props` becomes a permission channel | validator rejects non-JSON and oversized values; no `props` path reaches `pluginHost` |
| The face and the legacy Home diverge in paint | one `paintNode`; both builders asserted in the same gate run |
| The editor writes the wrong key | `verify-cover` asserts `lumen.layout.v1` bytes unchanged after every face edit |
| The flip hides a visual regression | flip is a separate change after step 5's signed-off capture |

## Exit criteria

One paint function (`paintNode`), two node builders (`layoutScreenNode`, `coverScreenNode`), `Face.tsx`
reduced to chrome, a cell editor that persists to `lumen.cover.v1`, all gates green, and the default flip
held for its own review.

## Launcher pass

The cover is now two surfaces rather than a face with an inspector sheet over it:

- `cover/Launcher.tsx` — the shipped face: every block linked to an app is a button over its cell, the dock
  opens its apps, and one 44 px `Edit cover` pill in the band below the dock opens the editor.
- `cover/CellEditor.tsx` — a page: hit rects, drag and resize, the link control, the preview shelf folded
  until Add, and a 44 px `Back to cover`. `?edit=1` opens it directly. No sheet, no grab, no dock fade.
- `cover/AppBack.tsx` — the way out of an app the cover opened: a 44 px pill in the app's status strip at
  `z-index: 40`, because the strip paints its own stacking context and a control under it never gets a tap.
  The app layer paints the wallpaper, so the app is opaque instead of showing the cover through it.
- `surfaceMode(surface, { legacy, editing })` is the one decision: alias → legacy, inner display →
  editorial, cover → editor or face. The shell reads `?edit=1` for the boot state and keeps the address
  bar in step on both transitions.

Two defects only the browser could show: the document was opened for `mode === 'face'` alone, so entering
the editor fell through to Folio; and the app layer was transparent, so the cover showed through Photos.

Verified: `verify:cover` 321 checks (launcher and editor asserted separately, the way back and the wallpaper
pinned), `verify:layout` 102, `verify:gates` 23/23 in 248.5 s. Browser: `/` launcher (0 drag rects, 2 launch
buttons, 44 px Edit), `p1` → Photos over the wallpaper, visible back → launcher, Edit → `?edit=1` with 11 hit
rects and `Back to cover`, shelf add `ring` (12 blocks), back → `/`, reload → 12 blocks, sentinel unchanged.
Evidence: `artifacts/evidence/p5-launcher.png`, `p5-app-back.png`, `p5-editor.png`.

### Corner check

The face clips at its own `FACE.cornerRadius` (78 px). At height h above the bottom edge its corner arc
reaches x = r − √(r² − (r − h)²). The toolbar row used to sit about 2 px off the bottom, where the arc
reaches x 60 — well past the row's 40 px inset, so both ends of the row were inside the cut. The toolbar
is now a page edge with a 16 px bottom inset (`padding: 0 40px 16px`), where the arc is at x 30.8, inside
the inset.

Measured in Chromium at 1100 × 1300 on `?edit=1`: radius 78; the 44 px controls end 17.7 px above the
bottom edge (arc 28.5 there); the 16 px readout and status end 31.6 px up (arc 15.3); `clipped: false` for
all six items; and `elementFromPoint` at each control's bottom-left corner returns that control.
`verify:cover` computes the same arc and asserts the padding.

The split review also removed what the sheet left behind: `SHEET` in `geometry.ts` (no sheet exists), the
toolbar's rounded top corners (sheet chrome on what is now a page edge), and the two comments that still
described a sheet. Evidence: `artifacts/evidence/p5-editor-corners.png`,
`artifacts/evidence/p5-editor-corners-crop.png`.

### Shelf

The shelf used to stack above the toolbar, which grew the bar from 64 px to 128 px and pushed its top
edge from 984 to 920 — into the dock at 826–970, covering its labels. It now paints over the toolbar's own
row inside the same 64 px bar (absolute, inset to the bar's padding box), so the bar has one height and the
dock is never touched. Chips are 44 px to fit the row, the previews stay 30 px and the label 8 px (2 px
margin inside the chip), and a `Close` control replaces the hidden `Add block` button that opened it.

Measured in Chromium at 1100 × 1300 with the shelf open: bar 64 px at y 984, dock 826–970, overlap 0 px,
dock opacity 1; chips start at x 40 with a 17.6 px bottom gap where the 78 px corner arc is at x 28.6, so
nothing is clipped. `verify:cover` now asserts the constant bar height, the panel's absolute placement, the
close control, and `FACE.height − 64 > DOCK.y + DOCK.height`. Evidence:
`artifacts/evidence/p5-editor-shelf-dock.png`, `p5-editor-shelf-crop.png`, `p5-shelf-zoom.png`.

#### Esc, and one surface for the bar

The shelf hides the `Add block` button that opened it, so it closes on Escape as well as on its `Close`
control (the cover is a phone with no Esc key, so both paths matter). The handler is registered only while
the shelf is open and listens in the capture phase with `stopPropagation`, because the shell also uses
Escape for `back`: one Escape closes the shelf, and the shell's Escape is untouched when the shelf is shut.

Measured in Chromium at 1100 × 1300 on `?edit=1`: shelf closed → open (`shelf: true`) → Escape
(`shelf: false`, URL still `?edit=1`, 11 hit rects, editor still mounted); Clock opened from the dock and
Escape returned to the editor, so the capture handler does not leak.

The review also removed what the shelf change had copied: the bar's height, inset, background, border,
colour and `boxSizing` were each written twice (bar and panel) and the row's height was a literal. There is
now one `barSurface`, `BAR_HEIGHT` and `BAR_INSET`, the row derives `BAR_HEIGHT − BAR_INSET − 1`, and the
panel no longer draws a second hairline on the bar's own. `verify:cover` asserts the Escape handler and its
capture registration; 325 checks.

#### Focus back to Add

The shelf covers the toolbar, so the control that opened it is still mounted when the panel closes. Closing
by Escape or by `Close` now sets a `restoreFocus` flag in `closeShelf()`, and an effect on `[shelf]` focuses
the `Add block` button once the panel is `hidden` — after the flush, so focus lands on something visible and
hit-testable rather than on an element the browser is about to hide.

Measured in Chromium at 1100 × 1300 on `?edit=1`: Add focused → Enter (shelf open, focus stays) → Escape
(focus back on Add) → Enter → Close focused → Enter (focus back on Add) → reopen → Ring chip focused →
Escape (focus back on Add). `activeElement` is the Add button and `document.activeElement !== document.body`
in every case. `verify:cover` reaches 326 checks with the focus assertions; it is a source-level gate
because SSR has no focus, and the browser measurement is the behavioural proof.

#### One close path

Picking a type closed the shelf through its own `setShelf(false)` in `add()`, so focus dropped to the page
body there while Escape and `Close` restored it to the Add control. `add()` now closes through `closeShelf()`
too, and the `setShelf(false)` that survives in the file is the single one inside `closeShelf()` — which is
what the gate counts: `verify:cover` asserts `add()` routes through `closeShelf()` and that the raw call
appears exactly once (327 checks).

Measured in Chromium at 1100 × 1300 on `?edit=1`: Add focused → Enter (shelf open) → focus the Ring chip →
Enter → 12 blocks, shelf shut, `activeElement` is the Add button; reopen → click the Text chip → 13 blocks,
`activeElement` is the Add button; reopen → Escape → still the Add button. `document.activeElement !==
document.body` after every close, pointer or keyboard.

#### Tab stays in the shelf

With the shelf open its panel covers the bar's row, but Tab still walked onto the controls underneath it. The
capture-phase listener that handles Escape now also handles Tab: it prevents the browser's own move and sends
focus to the next (or previous) `button:not([disabled])` inside the panel, wrapping at both ends, entering at
the first stop (last for Shift+Tab) when focus starts outside. Registered only while `shelf` is true, so a shut
shelf leaves Tab exactly as it was; Escape and every close still route through `closeShelf()`, so focus returns
to `Add block` as before.

Measured in Chromium at 1100 × 1300 on `?edit=1`: Enter on Add opens the shelf with focus still on Add; ten
Tabs walk `rect → text → number → dots → ring → image → Close → rect → text → number`, all inside the panel;
eight Shift+Tabs walk back and wrap at the front; no covered control (`Add`, `Remove`, the link select, `Back
to cover`) is ever focused. Escape → focus on `Add block`, shelf shut, and the next Tab reaches `Back to cover`
again, so the trap is released. Reopening and picking Text with Enter → focus back on `Add block`.
`verify:cover` reaches 328 checks with the containment assertion.

#### Undo and redo

Every edit in the editor replaces the whole document and the old one was thrown away. `cover/history.ts` keeps
two stacks of documents — `remember` before an edit, `undo` / `redo` to step — bounded at 50 steps, with a new
edit dropping the steps an undo branched away from. A drag records the gesture's own starting document, so a
drag across six cells is one step; a nudge, an add, a remove and a link record the document they replace. Undo
and redo save through the same `save` the edits use, drop a selection the restored document no longer holds, and
say `Undone` / `Redone` in the status. Keyboard: Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z or Ctrl+Y, skipped inside a text
field. Toolbar: two 44 px arrows, disabled at the ends of the history.

Measured in Chromium at 1100 × 1300 on `?edit=1`:

- nudge — `p9` col 0 → 1 (`Saved`), Ctrl+Z → col 0 (`Undone`, undo disabled, redo enabled), Shift+Ctrl+Z → col 1
  (`Redone`); undo then a fresh ArrowRight leaves redo disabled, so the abandoned branch is gone;
- drag — `p1` dragged one 158 px cell, left 3.79747% → 19.4444% (`Saved · 16 blocks`), one Ctrl+Z puts it back to
  3.79747% with undo disabled, so the whole gesture was a single step; Shift+Ctrl+Z moves it out again;
- add — ring from the shelf 15 → 16 blocks, Ctrl+Z → 15, Shift+Ctrl+Z → 16;
- remove — Remove on a block 16 → 15, Ctrl+Z → 16;
- link — `p9` linked to notes, Ctrl+Z clears `tap`, and the toolbar arrows redo and undo the same step;
- the bar's row reports `scrollWidth - clientWidth = 0` in every state, so the two arrows do not clip it.

`verify:cover` reaches 338 checks: the stack is exercised as arithmetic over all five edits (back to the starting
document, forward to the edited one), plus bounds, branching, the five record points, both shortcut families and
the two buttons' disabled states.

#### One step, and a summary that keeps its width

Two things the fresh-eyes pass turned up. `stepBack` and `stepForward` were the same body twice, differing only
in which stack function they called and which status word they wrote; they are one `step(direction)` now, with
the keyboard and both arrows going through it, and the arrow's spent style is a small `arrowFor(enabled)` helper
instead of two inline conditional objects.

The selection summary was the row's only flexible child, so it absorbed every pixel the two new arrows took and
the save line kept its natural width. It is now the opposite: the summary is `flex: 0 0 auto` (never shrunk, with
the full text in `title`), the save line is `flex: 0 1 auto` with ellipsis and `title`, and the row's gap drops
from 12 to 8 since it carries eight controls.

Measured in Chromium at 1100 × 1300 on `?edit=1`: with `p1 · image · 0,0 4×3` selected the summary is 158 px and
`scrollWidth === clientWidth` (nothing clipped); with the longest save note (`Saved · 17 blocks · no clear cell`,
261 px of text) the summary still measures 158/158 while the save line ellipsizes at 167 px and keeps the full
string in `title`; the row reports no overflow. At 720 and 520 px viewports the cover scales as a whole, so the
summary's layout width stays 158 px and the text scales with the stage rather than truncating.

`verify:cover` reaches 340 checks, adding the single-handler assertion and the shrink ownership (summary fixed,
save line yielding).

### Step 1 of the Cover OS brief (2026-11-28)

`docs/agents/cover-os.md` is the brief now, and step 1 of its build order replaced the cell editor.
`cover/Studio.tsx` is the editor surface, `cover/pieces.ts` carries the six starter tiles and Shuffle, and
`CellEditor.tsx` is deleted — `OsRoot` mounts `Studio` at `?edit=1`.

Shell, measured in Chromium at 1100 × 1300 on `?edit=1` with the stage at scale 1: top bar 64 px (Back,
Cover / Main, Play), preview 423 × 468 carrying the face with the 36 px safe margin at 16.08 px
(36 × 468 / 1048) and one focusable hit rect per piece, sheet 420 px (body 320) with Face, Layers, Edit and +,
bottom bar 72 px with Shuffle, Undo, Redo, Done — the two history buttons disabled on a fresh studio. Nothing
clipped, `scrollWidth === clientWidth`.

Behaviour, same run: the studio opens on `+` with Rectangle, Pill, Text, Ring, Dot text and Image; adding a Pill
took the face 18 → 19 blocks, wrote `Saved · 19 blocks · no clear cell` and dropped the sheet to its 70 px peek
on Edit (b87's move); any tab brings it back to 420 and the grab toggles 420 ↔ 70. A piece dragged one cell moved
0,2 → 1,2 and one Undo put it back, so the gesture is a single step. Shuffle permuted every paint value and Undo
restored them. Play mounted the launcher, Esc came back to the studio, Done returned to the cover with its
`Edit cover` control.

`verify:cover` holds at 340 checks: the old editor's shelf, Tab trap and toolbar assertions are replaced by the
studio's — top bar, preview and safe line, the four tabs, the four actions, the six pieces, Pill's radius,
Shuffle's permutation, one drag = one step, the Ink card and both bars' corner clearance.
`bun run verify:gates`: 22/23, the one failure `agent-surface` asking for a ledger row for the new brief — added,
and `verify:agent-surface` passes on its own.

#### Fresh-eyes pass, and the 390 px reading (2026-11-28)

Cut from `Studio.tsx`: the duplicate `data-cover-editor` hook on both roots (nothing reads it;
`data-cover-studio` is the hook), the two copies of the root's spread style plus their cast, the `tabOff` and
`barButton` aliases (both identical to the objects they renamed), the sheet's `zIndex: 5` (it sits in flow
between the stage and the bottom bar), the root's `isolation: isolate` (nothing inside blends) and
`display: 'block'` on the stage (the default). `starterPiece` in `pieces.ts` is module-private now.
The layout is untouched: at 1100 × 1300 the bars still measure 64 / 420 (body 320) / 72 and the preview
423 × 468. `typecheck` 0, `verify:cover` 340, `verify:gates` 23/23.

Measured at 390 × 844 on `?edit=1`: the stage fits the 948 × 1048 cover to the window, so `.os` scales to
0.3992 and the whole editor is 378 × 418 px on screen — top bar 25.5 px, sheet 167.6 (body 127.6), bottom bar
28.7, preview 169 × 187. Chrome authored at 13–15 px lands at 5.2–6 px, and the 44 px targets at 18 px tall.
It does not read at that width: a 15 px label needs 37.6 design px and a 44 px target 110 design px at this
scale, about 2.5× today's numbers. Left as it is — the reading was the ask.

#### The editor at device pixels (2026-11-28)

The studio was laid out in face px inside the 948 × 1048 canvas, so at 390 × 844 — where the shell fits the
canvas at 0.399 — its 14 px labels landed at 5.6 px and its 44 px targets at 18. It now lays out in device px:
the shell hands it a box and scales the studio as a whole, and only the face inside the preview (and Play) is a
picture that scales on its own.

The other candidate, chrome × 2.5 inside the canvas, was rejected: 420 × 2.5 is 1050, taller than the 1048
canvas, and at scale 1 the chrome would render at 35 px type. It is only right at one window size.

`Studio` measures its own box (`offsetWidth`/`offsetHeight`, `ResizeObserver`) and derives the shell from it:
the bars keep 64 / 72, the sheet is `min(420, 52 % of the box)` with a 70 px floor (b87's rule), the bars'
gutter is 16–40 px of the width (the 40 px corner clearance only matters on the wide canvas), and the preview
is fitted to the space the sheet leaves, at the face's aspect. `OsRoot` gives the editor a device-px box:
inside the mock, scaled back up by `1 / scale`, while the mock is at least 640 px tall; below that — a phone,
where the mock is 418 px and cannot hold a 420 px sheet — it renders in `.cover-studio-fill`, a fixed
full-window layer. Play fits the launcher to its box, so it is still the whole cover: 948 × 1048 on the
desktop, 390 × 431 on the phone.

Measured in Chromium at 390 × 844 on `?edit=1`: the editor is the 390 × 844 viewport, top bar 64, sheet 420
(body 317.9), bottom bar 72, preview 239 × 264 with the sheet open and 366 × 405 on the 70 px peek; type at
15 / 13 / 12 / 11 px, targets 44 px (Play, Back, Done) and 46 px (the tabs); no overflow, no page scroll. At
390 × 600 the sheet clamps to 312. At 1100 × 1300 nothing moved: scale 1, bars 64 / 420 (body 319.6) / 72,
preview 423 × 468.

`verify:cover` holds at 342 checks, adding the sheet's 52 % rule and the shell's editor box. `typecheck` 0.

#### The audit, and its fixes (2026-11-28)

`docs/studio-ui-audit.md` is the audit: axe-core 4.14.1 in Chromium, the repo's own contrast maths, a
scripted Tab pass, target sizes and the hierarchy read at 390 × 844 and 1100 × 1300. It found four axe
violations (`aria-pressed` on `role="tab"`, the resize handle nested inside the piece's button, and the
duplicated banner/contentinfo at desktop), a 24-stop preview whose tab order mutated as pieces were focused,
a silent save line that the 70 px peek clipped, no headings/main/skip, a focus ring that only existed inside
`.os`, and a grab at 22 px against every other target's 44.

All of it was fixed: the strip is a tablist with `aria-selected`, `aria-controls`, a `role="tabpanel"` and
arrow-key roving focus; the handle is a sibling of the hit rect, `aria-hidden`, with Shift+arrow resizing from
the piece; the save line sits in a 24 px grab strip as `role="status"`; the screen is `role="main"` with a
hidden `h1`, an `h2` per panel and a `.cover-skip` first stop; the bars are `div`s; `:focus-visible` now covers
`[data-cover-studio]`; `.cover-studio-fill` pads by `env(safe-area-inset-*)`; the grab is 24 px and the select
44; `+` is named with its visible glyph and the select keeps its visible label; Play, Remove piece and the safe
line lost their second and third oranges, Done took the wider column, and the `+` grid is 3 columns below
640 px.

Read again the next day, one defect came out of that pass: the editor had two mount points — inside `.os` for
the mock, inside `.cover-studio-fill` for a phone — so crossing 640 px remounted it and took the open tab, the
sheet's position and the selection with it. It is now a single mount at device pixels, framed exactly over the
device screen (`getBoundingClientRect` + `ResizeObserver`, radius `84 × scale`) or filling the window; the same
DOM node carries a marker through 390 → 1100 → 390 with Edit open, the sheet open and `p9` still selected, and
at 1100 sits at `76, 138, 948 × 1048` — the screen's own rect. Three smaller things went with it: the `+`
panel opened behind a scrollbar it did not need (tiles 132 → 128 and 2 px of foot padding: 348 of 348 at both
sizes), the tablist and the panel carried the same name (“Editor panels” / now “Editor tabs”), and the `640`
breakpoint was a literal in JSX (`NARROW_TILES`).

Measured after the last edit: axe **0 violations** in all three states; at 390 the sheet is 420 (body 348.4),
the grab 24, the status 702.8–726.8 inside the 70 px peek, tiles 102.4 px in two rows of three, Done 99.3
beside Shuffle 76.4; Shift+ArrowDown 1 × 1 → 1 × 2, one undo back; a handle drag 1 × 1 → 2 × 1; a piece drag
[2,4] → [3,5]. At 1100 × 1300 nothing moved that should not: 948 × 1048, bars 64 / 420 (body 348.4) / 72,
preview 423 × 468. `verify:cover` 345 checks, `typecheck` 0.
