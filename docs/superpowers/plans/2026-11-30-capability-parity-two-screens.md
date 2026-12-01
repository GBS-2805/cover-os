# Capability parity for two screens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to work this plan task-by-task, or `references/subagent-driven-development.md` for a fresh implementer and reviewer per task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the cover and the main screen equal in capability — the same rows, the same controls, the same depth — while each keeps its own document and its own values.

**Architecture:** The store already keys every document per surface (`DOCUMENT_KEYS` in `src/os/contracts/persist.ts`), so equality is added above it, not inside it: the binding registry gains a surface dimension, `verify:capabilities` reports `both / main only / cover only / unavailable` and refuses to regress, the cover's `bgFill` gains the same motion vocabulary the main surface already has, and the Studio gains the brief's `Cover / Main` switch so one editor edits both documents. Nothing is mirrored: writing the cover never writes main.

**Tech Stack:** TypeScript, React, Vite, Astryx source build; verification through `bun run verify:*` gates and Playwright, since this repo has no JS unit-test framework.

**Spec:** `docs/agents/cover-build-order.md` (§ *The two surfaces are one system*), `docs/superpowers/plans/2026-11-30-os-capability-spike.md` (§ P6 scope failure), `docs/agents/cover-os.md` (the **Cover / Main** switch in the brief's top bar).

## Global Constraints

- **Equal, not synced.** Each surface reads and writes its own document (`lumen.*.v1` for cover, `lumen.*.main.v1` for main). No shared key, no mirroring, no write-through.
- No new dependency, and no new `PersistKind` unless `DOCUMENT_KEYS` gives it a key on every surface that has it.
- A row a surface genuinely cannot have carries a written reason in `SURFACE_UNAVAILABLE`; a silent gap fails the gate. A reason is a design statement, not a TODO.
- The cover's `bgFill.grain` keeps whatever range `isCoverBgFill` already enforces; do not introduce a second scale for the same word.
- Keep each edited file in the pattern it already uses. The Studio is a canvas editor with its own markup; the Astryx no-`<div>` rule applies to Astryx pages, not to `cover/Studio.tsx`.
- Every task ends with the gate command that proves it, run after the last edit.

## Review Focus

1. **A cover write must leave main untouched.** The failure this plan exists to prevent is "parity" implemented as a shared document that mirrors one screen onto the other.
2. **A document saved before the new fill fields must still open**, defaulted, not refused by the validator.
3. **A row bound on only one surface must fail the parity floor**, not read as done because its single surface works.
4. **Reduced motion must stop the cover's new fill animation**, exactly as it stops the six existing cover motions.
5. **Switching Cover → Main mid-edit must not carry one surface's document into the other's controls.**

Each line gets its test in the task that owns the code, named below.

---

### Task 1: A surface on every row — done

**Files:**
- Modify: `src/os/capabilities.ts`
- Modify: `src/os/bindings.ts`
- Modify: `scripts/verify-capabilities.mjs`

**Interfaces (shipped):**
- `export type CapabilitySurface = 'cover' | 'main'`; `export const CAPABILITY_SURFACES: readonly CapabilitySurface[]`
- `Capability.surfaces: readonly CapabilitySurface[]` — on all 97 rows
- `export const SURFACE_REASONS: Readonly<Record<string, string>>` — the seven one-screen rows and why
- `export type BindingSurface = CapabilitySurface`; `SurfaceBinding<Doc>`; `SURFACE_BINDINGS`; `binder(surface, id)`; `BINDINGS` kept as the main alias

- [x] Every row declares its screens. 90 carry both; `surfaces.cover`, `surfaces.main`, `art.cover`,
  `grid.columns`, `grid.rows`, `grid.rowsMax`, `grid.folders` carry one, each with a reason in
  `SURFACE_REASONS`. The cover's reasons are the brief's fixed 6 x 6 grid and its own document, not invented limits.
- [x] The binding registry has a surface dimension: `SURFACE_BINDINGS = { cover: {}, main: {…} }`.
- [x] The gate refuses a row with no surface, an unknown surface, a repeated surface, a one-screen row without
  a reason, a reason on a both-screen row, a reason naming no row, and a binding on a screen the row does not
  declare — in both directions.

**Evidence:** `bun run typecheck` exit 0; `bun run verify:capabilities` prints
`surfaces: both 90 · cover 2 · main 5` and exits 0.

### Task 2: The parity report and its floor — done

**Files:**
- Modify: `scripts/verify-capabilities.mjs`

**Interfaces:**
- `PARITY_FLOOR = { bothRows: 90, coverRows: 2, mainRows: 5, boundBoth: 0, boundCover: 0, boundMain: 5 }`

- [x] Report, printed after the per-area table:
  `parity: both 0 · main 5 · cover 0 · awaiting cover 92 · main 90`.
- [x] Floor fails the gate when any count falls below it, so a row that loses a screen or a binding is a
  regression rather than a quieter report.
- [x] Awaiting counts are split per screen, so "80 awaiting a binding" is now readable as which screen owes what.

**Evidence:** `bun run verify:capabilities` exits 0 with the two lines above, from the current tree.

### Task 3: The cover's fill gets the same motion vocabulary

**Files:**
- Modify: `src/os/cover/storage.ts` (`CoverBgFill`, `isCoverBgFill` at 430, add `defaultCoverDoc`)
- Modify: `src/os/cover/render.ts` (`coverPaintBackground`, `faceFillBackground` at ~161–175)
- Modify: `src/os/cover/Studio.tsx` (`FacePanel` at 787 — the Fill row)
- Modify: `src/os/bindings.ts` (three `SURFACE_BINDINGS.cover` entries)
- Modify: `scripts/verify-capabilities.mjs` (cover sample doc, floor `both: 3`)
- Verify: `bun run verify:capabilities`, `bun run verify:cover`, `bun run verify:revamp`

**Interfaces:**
- Consumes: `BackgroundMode` from `src/os/contracts/documents.ts`; `SurfaceBinding`, `binder` from Task 1.
- Produces:
  - `CoverBgFill` gains `motion?: BackgroundMode` (absent is `still`) and `speed?: number` (absent is `1`).
  - `export function defaultCoverDoc(): CoverDoc` — `{ v: COVER_DOC_VERSION, bg: COVER_BG, blocks: [], dock: defaultCoverDock() }`.
  - Three cover bindings whose `document` is `'cover'` and whose read/write go through `doc.bgFill`, defaulting an absent fill or field.
- Unverified at plan time: `isCoverBgFill`'s grain range, `FacePanel`'s exact prop shape, and where the face root is rendered. The implementer reads those three before editing and keeps the ranges they find.

- [ ] **Step 1: Write the failing check**

In `verify-capabilities.mjs`, add the cover sample and a round-trip for every cover binding:

```js
import { defaultCoverDoc } from '../src/os/cover/storage.ts'
samples.cover = defaultCoverDoc()
```

The existing round-trip loop then covers the new entries, since it looks up `samples[binding.document]`.

- [ ] **Step 2: Run it to see it fail**

Run: `bun run verify:capabilities`
Expected: FAIL — `effects.backgroundMode has no sample document for cover` (or the binding is absent and parity still shows cover 0).

- [ ] **Step 3: Add the fields and the default document**

`CoverBgFill` gains `motion` and `speed`; `isCoverBgFill` accepts them, clamps `speed` to the cover's existing motion-speed range (`isCoverMotionSpeed`, 0.5–2) and rejects an unknown `motion` rather than coercing it. `defaultCoverDoc` is exported beside `readCover`.

- [ ] **Step 4: Bind the three rows on the cover**

`SURFACE_BINDINGS.cover` gains `effects.backgroundMode` (read `doc.bgFill?.motion ?? 'still'`, write sets the union), `effects.backgroundSpeed` (speed, clamped by `isCoverMotionSpeed`) and `effects.backgroundGrain` (grain, clamped by the range `isCoverBgFill` already enforces). Those three rows already declare both screens, so landing the cover entries moves `parity.both` from 0 to 3; raise `PARITY_FLOOR.boundBoth` to 3 in the same change.

- [ ] **Step 5: Paint it and stop it under reduced motion**

`coverPaintBackground` passes `motion` and `speed` through to the face's background layer, and the face root carries `data-cover-bg-motion`. The keyframes live with the cover's existing motion CSS and are switched off in the same `prefers-reduced-motion` block that stops the six cover motions. Add the Face tab's Fill row control that writes `bgFill.motion` and `bgFill.speed` through `setCoverBgFill`.

- [ ] **Step 6: Run the checks**

Run: `bun run verify:capabilities && bun run verify:cover`
Expected: `parity: both 3 · main 2 · cover 0 · unavailable 2`; `verify:cover` passes with the new painter cases.

- [ ] **Step 7: Commit**

```bash
git add src/os/cover/storage.ts src/os/cover/render.ts src/os/cover/Studio.tsx src/os/bindings.ts scripts/verify-capabilities.mjs
git commit -m "feat: give the cover fill the same motion vocabulary as the main background"
```

---

### Task 4: One editor, with the Cover / Main switch

**Files:**
- Modify: `src/os/cover/Studio.tsx` (`Studio` at 167, the top bar it renders)
- Modify: `src/os/revamp/RevampOS.tsx` (`StudioView` mount at ~256)
- Verify: `bun run typecheck`, `bun run verify:revamp`, browser check in Step 6

**Interfaces:**
- Consumes: `BindingSurface` from Task 1; the existing `CustomizeView` props (`edition`, `look`, `background`, `onBackground`, `onChange`, `onClose`), unchanged.
- Produces: `Studio({ surface?: BindingSurface; onSurface?: (next: BindingSurface) => void; ... })` with a two-button group marked `data-studio-surface="cover" | "main"`.
- Unverified at plan time: how `RevampOS` supplies `initial` and `save` to `StudioView`, and whether main's entry point is the editor page or a separate route. The implementer reads `RevampOS.tsx:240–300` first and follows whatever it finds rather than inventing a route.

- [ ] **Step 1: Write the failing check**

In the browser harness for the Studio page, assert both surface buttons exist and that the switch changes which document is shown:

```js
const surfaces = await page.$$eval('[data-studio-surface]', (nodes) => nodes.map((node) => node.dataset.studioSurface))
if (surfaces.join(',') !== 'cover,main') throw new Error(`surface switch: ${surfaces.join(',')}`)
```

- [ ] **Step 2: Run it to see it fail**

Run: `bun run verify:browser`
Expected: FAIL — `surface switch: ` (no matching elements).

- [ ] **Step 3: Add the switch and the main mode**

`Studio` takes `surface` (default `'cover'`) and renders the two buttons in its top bar. On `main` it mounts `CustomizeView` inside the same sheet chrome and hides the cover-only tabs (Face / Layers / Edit operate on `CoverDoc`). Switching surface reloads the target's document from the store — the cover's through `openCover`, main's through the existing document reads — so no state crosses between them.

- [ ] **Step 4: Run the checks**

Run: `bun run typecheck && bun run verify:revamp`
Expected: typecheck exit 0; `verify:revamp` unchanged at its current count.

- [ ] **Step 5: Commit**

```bash
git add src/os/cover/Studio.tsx src/os/revamp/RevampOS.tsx
git commit -m "feat: one Studio with the Cover / Main switch"
```

- [ ] **Step 6: Prove equal, not synced**

With the switch in place, drive both surfaces in one browser session: set the cover fill to `drift`, then switch to main and assert main's background mode is still whatever it was. This is Review Focus #1's test, and it belongs to this task because this task is where the two documents become reachable from one editor.

```js
await page.click('[data-studio-surface="cover"]')
await page.click('[data-cover-bg-motion="drift"]')
const mainModeBefore = await page.getAttribute('[data-background-field]', 'data-background-mode')
await page.click('[data-studio-surface="main"]')
const mainModeAfter = await page.getAttribute('[data-background-field]', 'data-background-mode')
if (mainModeAfter !== mainModeBefore) throw new Error('cover write leaked into main')
```

Run: `bun run verify:browser`
Expected: PASS, including the switch and the no-leak assertion.

---

## Self-review notes

- **Spec coverage:** parity rule (Tasks 1–2), the effect both surfaces (Task 3), one editor (Task 4); the reasons path covers the cover's fixed 6 × 6 grid so `grid.columns` is not silently dropped.
- **Not done by this plan:** main's `grid.columns` on the cover needs the brief's 6 × 6 invariant changed first — this plan records the reason and does not touch it. The cover's `tokens.colorRoles` binding is likewise recorded, not built.
- **Verified against the codebase:** `DOCUMENT_KEYS`, `PersistKind`, `Capability.scope`, `BINDINGS` entries, `CoverDoc`/`CoverBgFill` fields, `isCoverBgFill`/`isCoverMotionSpeed` locations, `SurfaceLook`, `CustomizeView` props, `Studio` prop list, `TABS`, gate structure.
- **Not verified:** `FacePanel`'s prop shape, the face root's render site, `RevampOS`'s `StudioView` wiring, and `CoverBgFill.grain`'s numeric range.
