# Cover OS — build order by dependency

The brief in `docs/agents/cover-os.md` numbers four build steps so each one can be walked to a phone and
tested. That is a **testing order**. This file is the **dependency order** the code actually has, and it wins
where the two disagree.

Read this before deciding what to build next. It is the thing that stops the next session re-deriving scope
from the last message. Where a piece's *look* comes from — the GitHub sources, their licences, what transfers
to a `RenderNode` painter and what each costs — is `cover-furniture-sources.md`.

## The two surfaces are one system

The OS draws two surfaces — `main` and `cover` (the outer 948 × 1048 face) — and they are one system: one
document shape per concern, one editor, one vocabulary of fills, motion, bindings, taps and rules. The brief's
own top bar carries the **Cover / Main** switch (`docs/agents/cover-os.md`), and switching it changes which
surface's document the same Studio is editing, not which product you are in.

Rules a change is judged against:

1. **One document shape per concern, keyed per surface.** A document is a kind in `DOCUMENT_KEYS`
   (`src/os/contracts/persist.ts`), not a per-surface class: the background on main and the cover's own fill
   are the same concern and must go through one validator. Two validators for one concern is a defect.
2. **One editor per concern.** The Studio edits whichever surface the switch names; a second editor that edits
   only main is a defect, not a shortcut.
3. **A capability is done on every surface that can exhibit it** (`CONSTRAINTS.md`, done-definition #2). A
   fill, a motion or a rule added to one face is added to both, or the row records why the other cannot.
4. **Equal, not synced.** Each surface keeps its own document and its own values (`DOCUMENT_KEYS`); a write
   on the cover never moves main and nothing is mirrored. Equality is of capability, not of value: if cover
   can set a fill, motion, grain or rule, main has the same control for its own document, and the gate says
   so (the parity report in `scripts/verify-capabilities.mjs`).
5. **Layout is the one thing that differs.** The cover is a 6 × 6 face with a dock; main is a page. Grid, type
   scale and safe area are per-surface by design. Motion, fills, bindings, taps and rules are not.

### Where the repo stands against that (30 November 2026)

| Concern | Cover | Main | Verdict |
|---|---|---|---|
| Background | `CoverDoc.bgFill` — Solid / Gradient / Mesh / Noise / Thermal, with grain and angle (`src/os/cover/storage.ts`, painted by `coverPaintBackground` in `src/os/cover/render.ts`) | `BackgroundDoc` — none / drift, three stops, grain (`src/os/schema/background.ts`) | **Two models**; P6 added the second |
| Editor | `src/os/cover/Studio.tsx` (Face / Layers / Edit / +) | `src/os/revamp/CustomizeView.tsx` (Colour / Typography / Apps / Background) | **Two editors** |
| Motion | the six cover motions and their one speed (build-order stage 4) | none | **Cover only** |
| Grid | 6 × 6 face cells (`src/os/cover/geometry.ts`) | `SurfaceLook.grid` columns (`src/os/revamp/look.ts`, P1) | Two grids, two rows |
| Theme | `coverThemeOn` per face, resolved against the worn background | `ThemeDoc` colour roles in `src/os/contracts/documents.ts` | Two shapes for one concern |

None of these is fixed by a rename: each is one capability written twice. P6 is the most recent example — it
landed on main and left the cover's richer fill model untouched, which by rule 3 is an incomplete probe, not a
finished one.

## The chain

```
blocks → fills and depth → data bindings → taps, motion, rules → the brief's test faces → device → release
```

**Why blocks first.** Every later feature is keyed by block type. The fit table in `src/os/cover/live.ts`
lists block types; the painter in `src/os/cover/render.ts` switches on them; a fill is a field on a block; a
tap and a rule target a block; the editor's Edit tab is a form over a block's own props. A block added after a
fill pass has to be taught that fill, and a fill written before the blocks exist has to be revisited once per
block. The base is the set of block types — build it first, and every later pass is written once, against a
vocabulary that stops moving.

## Where the base stands (verified 2026-11-29)

| Thing | Count | Where |
|---|---|---|
| Block templates the library adds | **20** — rect, text, number, dots, ring, image, progress, barmeter, ruler, graph, compass, level, knob, chips, stepper, toggle, slider, button, plus the two Bencho-inspired additions heatmap and stacked (aliases: label, gauge, photo) | `src/os/cover/library.ts` |
| Addable pieces | **19** — one tile per library type, plus Pill as a rect with `radius: 999` | `src/os/cover/pieces.ts` |
| Acceptance faces | **4** — the brief's (a)–(d), each built only from editor operations and gated | `src/os/cover/fixtures/acceptance.ts` |
| Blocks the b87 prototype ships | **40** — Shapes 8, Text 5, Pictures 4, Patterns 3, Displays 8, Controls 6, Holders 6 | the prototype's `BLOCKS` |

Measured against the prototype's own `BLOCKS` table: **15 have both a library entry and a painter of their own
(nine added in stage 1), 18 reach a painter** (adding clock, gauge-as-ring and pill), and **22 fall through to
the quiet tile** — a rect with the piece's fill. The prototype's `pass` column explains how it got this way: its
P0 set is exactly the six the brief names for step 1 plus Pill, and the other 34 are P1 holders or P2 everything
else. That is a justification for where the prototype started, not for stopping there — test faces (b) and (c)
name Graph, Bar meter, Compass, Level, Knob, Chips and Stepper, all P2, and all seven now exist.

## Stage 0 — the 40 blocks against this repo

Source: `BLOCKS` in `_incoming/cover-os/index.html` (b87), in its own order. Sections and passes are the
prototype's; the last column is this repo today. `library` = a `BLOCK_LIBRARY` entry in
`src/os/cover/library.ts`; `painter` = its own case in `coverBlockKind` (`src/os/cover/render.ts`);
`props` = its own controls in the Studio's Edit tab (today every piece gets the same Cell/Size/Paint/Opens
rows and the Shows section, and no per-type field at all).

| # | key | Name | Section | Pass | Prototype draw | library | painter | props |
|---|---|---|---|---|---|---|---|---|
| 1 | rect | Rectangle | shapes | P0 | shape | yes | yes (default) | generic |
| 2 | pill | Pill | shapes | P0 | shape | no — starter adds a rect with `radius: 999` | yes (as rect) | generic |
| 3 | circle | Circle | shapes | P2 | circle | no | no | none |
| 4 | line | Line | shapes | P2 | line | no | no | none |
| 5 | polygon | Polygon / star | shapes | P2 | polygon | no | no | none |
| 6 | blob | Blob | shapes | P2 | blob | no | no | none |
| 7 | path | Path | shapes | P2 | path | no | no | none |
| 8 | ring | Ring | shapes | P0 | arc | yes | yes | generic |
| 9 | progress | Progress bar | displays | P2 | bar | yes | yes | Progress, Thickness, Ends |
| 10 | gauge | Gauge | displays | P2 | gauge | alias of ring | yes, but as a ring | generic |
| 11 | graph | Graph | displays | P2 | graph | yes | yes | Reading, Columns |
| 12 | clock | Clock | displays | P2 | clock | no | yes | generic |
| 13 | compass | Compass | displays | P2 | compass | yes | yes | Reading, Bearing, Thickness |
| 14 | level | Level | displays | P2 | level | yes | yes | Reading, Bubble |
| 15 | barmeter | Bar meter | displays | P2 | meter | yes | yes | Reading, Segments, Vertical |
| 16 | pagedots | Page dots | displays | P2 | pagedots | no | no | none |
| 17 | button | Button | controls | P2 | button | no | no | none |
| 18 | toggle | Toggle | controls | P2 | toggle | no | no | none |
| 19 | slider | Slider | controls | P2 | slider | no | no | none |
| 20 | stepper | Stepper | controls | P2 | stepper | yes | yes | Reading, Caps |
| 21 | chips | Chips | controls | P2 | chips | yes | yes | Reading, Chips, Vertical |
| 22 | knob | Dial / ruler | controls | P2 | knob | yes | yes | Reading, Ticks, Every, Weight |
| 23 | seven | 7-segment | text | P2 | seven | no | no | none |
| 24 | marquee | Marquee | text | P2 | marquee | no | no | none |
| 25 | text | Text | text | P0 | text | yes (alias `label`) | yes | generic |
| 26 | number | Number | text | P2 | number | yes | yes | generic |
| 27 | dots | Dot text | text | P0 | dotmatrix | yes | yes | generic |
| 28 | icon | Icon | pictures | P2 | icon | no | no | none |
| 29 | pixel | Pixel art | pictures | P2 | pixel | no | no | none |
| 30 | sprite | Sprite | pictures | P2 | sprite | no | no | none |
| 31 | dotgrid | Dot grid | patterns | P2 | dotgrid | no | no | none |
| 32 | ruler | Ruler / ticks | patterns | P2 | ruler | yes | yes | Ticks, Every, Weight |
| 33 | stripes | Stripes | patterns | P2 | stripes | no | no | none |
| 34 | image | Image | pictures | P0 | image | yes (alias `photo`) | yes | generic |
| 35 | group | Group | holders | P1 | holder | no | no | none |
| 36 | stack | Stack | holders | P1 | holder | no | no | none |
| 37 | grid | Grid | holders | P1 | holder | no | no | none |
| 38 | repeat | Repeat | holders | P1 | holder | no | no | none |
| 39 | mask | Mask | holders | P1 | holder | no | no | none |
| 40 | pages | Pages | holders | P1 | holder | no | no | none |

Totals: 15 with a library entry and a painter, 18 that reach a painter, 22 that paint as the quiet tile, 9 with
per-type edit controls (the stage 1 nine; every other piece still gets the generic rows only). Sections: shapes 8, displays 8, controls 6, text 5, pictures 4, patterns 3,
holders 6 — 40. The brief's category line lists Displays 6 and Controls 8; the prototype has it the other way
round, and by the brief's own rule the prototype wins.

Two repo-only types are **not** prototype blocks and should not be counted as progress against the 40: `apps`
and `widget`, both reachable only from code, not the library. Aliases (`label`, `photo`) also do not count as
blocks — they are the same piece under another name. Two library entries are additions rather than ports —
`heatmap` and `stacked`, built from the Bencho reference (see `NOTICE.md`) — so the library is 20 entries while
the prototype coverage stays 19 of 40.

Ordering implication for stage 1: the holders (P1) are containers, so they need their children to exist to be
worth building; the P2 displays and controls are what test faces (b) and (c) name. Build the P2 one-face
pieces first, holders last, and keep the P0 six working throughout.

## Stages, each with a definition of done

Each stage's done condition is the product, not the gates. A stage with its gates green but its condition
unmet is not done.

**0. Block inventory — no code.**
Every prototype block name against the library, the painter and the editor's props, published as a table:
present, or deliberately out with a reason. Done when the in-scope set is named and sized, and stage 1 can be
cut from it. Nothing else starts before this table exists.

**1. Blocks (the base).**
For each in-scope block: a `library.ts` template with its own size, props and default fill; a painter in
`render.ts`; its own controls in the editor's Edit tab; a `verify:cover` check that it paints and that its
props round-trip; a starter tile when the brief names it. Done when the library adds every in-scope block, the
gate covers each one, and a face built from them survives save/reload.

**2. Fills and depth.**
Solid, Gradient, Mesh and Noise fills, Flat/Raised/Pressed depth with Depth, Softness and Light, the **More**
panel, and a theme system that can carry Clay — a raised surface is a depth, not a colour. Done when each fill
and each depth paints on a rect, a text and a shape, is gated, and Clay exists as a theme a face can wear.

**Shipped:** the four fills (solid, gradient with angle and a second colour, mesh as two radial washes, noise as
an inline turbulence grain) and the three depths (Flat, Raised, Pressed with Depth, Softness and Light), each gated
on a rect, a text and a ring, with the controls in the Edit tab's Paint section. A depth carries a light edge as
well as a dark one, because the face is the user's own colour and is often dark. The **More** panel folds a piece's
own corner and alpha behind one disclosure, and the face paints both. A **theme** is a palette plus a default
surface: Ink keeps its dark face and flat pieces, and **Clay** is the brief's soft light grey `#E2E2E0` with dark
ink, orange kept for what is on, and every filled piece raised until it names its own depth. The Face tab picks a
theme and writes the face's colour with it; the editor's chrome stays dark in both.
**Remaining:** nothing in this stage. Glow, outline, blur and blend sit behind More in the brief but have no
painter here, so they are not offered; where a CSS recipe cannot draw them, the raster node can
(`cover-furniture-sources.md` § the raster stage), one shader at a time.

**3. Data bindings.**
The fit table extended to every block that can display a source, still table-driven, still refusing pairs
that cannot paint. Browser-reachable sources only; the phone's sensors wait for the native pass and are
recorded as such. Done when the fit table covers every block that can show a reading and `verify:cover`
proves both the accept and the refuse for each.

**Shipped:** five sources, each carrying the prototype's own `can` list as the fit rule, and the three
readers of that rule agreeing — the Edit tab offers a piece only the sources its type can show, `bindBlock`
refuses the rest instead of writing them, and the document validator refuses them on the way in and drops a
misfitting bind on migration. Nine painters fill to a reading, and all nine now fill to the **live** one: the
progress bar and the bar meter were still painting their own `value` after a binding the panel offered and
the validator accepted, which is the silent no-op this stage exists to prevent. `verify:cover` walks every
source against every painted piece (5 × 15) and requires the accept *and* the refuse for each, and paints
each of the nine twice to prove a supplied reading changes the tree. Steps and Battery are inputs the tick is
handed, not sensors the browser reads: there is no pedometer in a browser, so the tick simulates them and the
phone replaces them in the native pass.
**Remaining:** nothing in this stage. The prototype's `can` lists also name six types the library does not
offer (`seven`, `marquee`, `button`, `toggle`, `slider`, `pagedots`); the table already lists them, so each
needs no edit here the day the library adds it.

**4. Taps, motion and rules.**
Taps (open app, page, show/hide, haptic, flashlight, +1/reset), motion (Fade, Breathe, Tick, Follow, Morph with
one speed), and the rules written as short sentences. Done when a rule can change which page or state is shown,
gated on the pure evaluator, and a tap that names a missing target fails loudly instead of doing nothing.

**Shipped:** six effects on tap, hold and swipe — open an app, show / hide, haptic, flashlight, +1 and reset —
with the runtime a pure reducer (`actions.ts`) that takes the document, the face's own state and one gesture.
A step that names something missing returns a sentence instead of failing quietly: the launcher prints it in
the band beside the Edit pill, and `verify:cover` pins each case (a missing app, a missing piece, a +1 on a
piece with no reading, a missing piece id). Six motions — Still, Fade, Breathe, Tick, Follows its value and
Morph — painted as CSS on the piece's wrapper, opacity and transform only so they stay on the compositor,
with one speed slider on the Face tab and `prefers-reduced-motion` turning them all off. Rules are sentences
over the three sources a browser can read (battery, steps, goal) and one time window, evaluated purely
against the tick's own instant: a rule shows or hides one piece, the last matching rule wins, and a rule that
names a piece the face no longer holds is a problem said in the sheet *and* on the face rather than a silent
miss. `resolveFace` folds all of that into the document the painter sees, so the painter still knows nothing
about gestures. The gestures were then driven with real pointer input: a press under 480 ms is a tap and over
it a hold, a move under 40 px is a tap and over it a swipe, and the pointer is captured for the whole gesture
so a swipe that leaves a one-cell piece still finishes. A piece that is away has no button of its own — an
invisible focusable control is a trap — and gets a visible `Show <id>` chip in the band instead, reachable by
pointer and by keyboard.

Two more, found by driving the preview rather than the gate. The reader rebuilt a document from its blocks and
dock alone, so a saved rule and the one speed were written and then ignored by every load after: both are
carried through now. And a motion's `transform` makes the piece's zero-height wrapper the containing block for
its absolutely positioned shapes, so every percentage `top` and `height` inside resolved against zero and a
moving piece collapsed. A motion wrapper takes the face's own box and pivots on the piece.

The Face tab's Background row is a control now rather than a readout: two labelled swatches paint `doc.bg`
through `setCoverBg`, which validates the colour and leaves the theme's palette alone, so a face can be dark
while its pieces stay light. The swatches are `data-cover-bg-option` because `data-cover-bg` is already the
face root's own colour. Freeing the background showed the palette was written for its own face: the Clay theme
on Ink's near-black left charcoal pieces at 1.65:1, and Ink's paper on Clay's grey at 1.08:1. So the painter
resolves a theme's ink against the background actually worn — `coverThemeOn` keeps the theme's corner, depth
and wash and takes whichever carried theme's paper, quiet mix and accent reads better on the real face — which
puts all four pairings at 4.5:1 or better for paper and 3:1 or better for the accent. It is gated by pairing
all four in `verify-cover`, not by the two swatches being coupled to their themes. The Face tab's cards preview
that resolved ink rather than the authored palette — `coverThemeOn` again, against the current `doc.bg`, with the
values on `data-cover-theme-ink` — because a card showing Clay's charcoal beside a face painting light paper is
the same disagreement, one layer up. The three dots are decorative, so each card also names its ink in words
(`aria-describedby` a `cover-sr-only` sentence: "Clay previews light paper and orange ink on the Ink
background."), resolved from the same `coverThemeOn` call the swatches paint and kept outside the card so the
button's own name and piece count do not change.
**Remaining:** nothing in this stage. Two of the brief's shapes cannot run in this build and are deliberately
not offered, because a control with nowhere to go is what this stage exists to forbid: the **Next page** tap
(the Cover / Main switch is still disabled — "the main screen arrives with step 3") and the two sensor
sentences, `WHEN fold is 60-120°` and `ON hand wave`. Haptic and flashlight are modelled and reported
honestly in a browser, where neither exists; the phone answers both in the native pass.

**5. Acceptance — the brief's own test faces.**
Built in the editor, not in a fixture: (a) a noise background with pill labels, a clock pill and the dock;
(b) mesh cards with a Steps card, a dot-text ring, a Battery bar with a marker, Sound as dots, a Fold ruler and
a Light card; (c) Clay with a raised clock card, a battery knob, a pressed weather pill, toggles, a Now playing
card, a Fold gauge and a pressed dock; (d) face (a) with its background switched to Gradient in one tap,
keeping every pill. Done when all four can be built through the UI and each is a gate fixture.

*Shipped.* Face fills are a document field (`bgFill`, kinds gradient/mesh/noise over the face colour, absent
being Solid) painted by the face and editable from the Face sheet's Fill row; a noise face drifts its grain and
stops under `prefers-reduced-motion`, and a fill with no second colour named lifts the face colour with the
theme's ink rather than jumping to the ink's paper, so one tap from Solid keeps the ink the face was resolved
for. The library gained toggle, slider and button pieces; text, number and dots gained a Words field and dots
gained a dot row (`Dots (no words)` and `Lit dots`); rings gained Value and Thickness so a gauge reads a chosen
number with no source bound; bars and rulers carry a marker in the ink they are not painted in; and the dock
gained a per-slot editor (kind plus pressed) because (c) names a pressed dock. The four faces are
`acceptanceFaces()` in `src/os/cover/fixtures/acceptance.ts`, each assembled only from `addTile`/`moveBlock`/
`resizeBlock`/`setBlockProp`/`setBlockPaint`/`bindBlock`/`setCoverTheme`/`setCoverBgFill`/`setDockSlot`, and each
gated by `verify:cover` (636 checks). The ruler draws `count + 1` ticks, major ones full height in the piece's ink
and the rest half height in a quiet one; the knob reads its value in the dial, as the prototype's does.

*A fill's ink now follows its stops.* The first pass resolved one theme ink for the whole face from `doc.bg`, so a
gradient given a custom second colour that crossed light to dark left the words on one half weak. Every piece now
resolves its ink against the colour the fill paints behind its own box (`coverFaceColourAt` samples the gradient's
line at the box's centre), the dock resolves at the dock's box, and a word with no paint of its own takes that
paper instead of inheriting one root ink; a theme over several stops takes the ink whose worst stop reads best.
The same pass fixed what the faces showed at phone size: rings and buttons paint circles rather than the cell's
ellipses, the knob's dial is round, dot text centres in its piece, a lit toggle's knob and the slider's thumb are
inked against the track they ride, and face (b)'s clock sits inside the ring instead of across its arc.

*Audited against the live Studio.* Driving the running app with each fixture in its store, then stepping every
piece through Layers → Edit, found one panel that lied: the Colour and second-colour selects listed only the four
palette entries, so a piece painted a custom hex — every fixture piece outside the theme's own paper and ink — read
back as `Paper` while the Paint row beside it said `solid · #1B1B1D`. All three selects (the piece's colour, its
second colour, and the face Fill row's) now offer the colour the piece already carries as `Custom #…`, so a piece
reads back as what it is painted instead of as the first palette entry. Everything else matched: piece count,
order and cells, every declared field and its value, Surface, the dock's kinds and the pressed slot, face (c)'s ring
at 88 % and face (b)'s at 72 %, and face (b)'s sound row at four lit dots of six.

*The last two shapes are in.* The paint vocabulary gained `triangle` (one clip path in the painter), so a bar's and a
ruler's markers are the brief's triangles rather than paper squares: a 28 px head whose point meets the bar or sits
at the top of the ruler, in the ink the scale is not painted. A ring can draw its arc in dots — `Dotted arc`, or
`ring.dotted` on the node — by intersecting the band's hole with a repeating conic gradient, so face (b)'s dot-text
ring is a dotted circle around the dot clock instead of a plain ring with the clock dropped into its hole. Face
(c)'s knob closes its 270° dial into a full circle of equal dots (`Dotted ring`), which is what its brief line — "a
battery knob with a dot ring" — actually names. Two
browser checks caught what the static gate had missed — a fill painted through
`background-image` dropped the declaration when it held a colour, and a `SOUND` word in a dot piece painted
nothing because the dot font carries digits only — both fixed and gated, the second by a dot row the piece can
paint when its words are empty.

**6. Device, then release, then publish.**
The phone test the brief asks for at every step (the Studio under a thumb, the sensor sources on real
hardware), then version bump, `bun run release`, `bun run deploy:prepare`, the Sites deploy, `bun run
audit:live`, baseline review and the handoff. Publishing is last and earns its name only when stage 5 passes on
the device.

## What this file exists to prevent

Three failures, all of them real in this repo's history:

1. **Scoping to a turn.** A gate, a fix or a rename finishes inside one reply; the base does not. When both
   compete, the base wins, because the small work is written against the base and not the other way round.
2. **Green gates read as finished.** `verify:gates` 23/23 with 528 browser checks and the editor still unable
   to build the brief's faces is not a finished product. See the definition of done in `CONSTRAINTS.md`.
3. **Re-deriving scope from the last message.** A request names a symptom ("the corners are cut", "the clock is
   unreadable"). The work is the stage that owns the symptom, and this chain says which stage that is.
