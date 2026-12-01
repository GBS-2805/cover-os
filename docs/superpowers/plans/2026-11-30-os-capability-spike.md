# Spike: can the capability registry become the editor's spine?

30 November 2026. **Proposed, not started.** This is a plan for a time-boxed spike, not an approval of a
build and not a wave. Nothing in `src/` changes until the spike's exit decision is taken.

## 0. The question

The OS carries 94 capability rows that say what a person should be able to change, and four editing surfaces
that change three documents. The rows are not connected to those surfaces: one row is wired, 35 draw a
control that cannot commit, 58 state that they have no control, and the registry's 50 dotted renderer ids are
labels rather than imports — 39 of the effects they name do exist in `src/os`. The spike answers one question in bounded time:

> Can the registry become the declaration of record the editors are generated from — or must each editor keep
> its own model, with the registry demoted to an index?

That answer decides the next stretch of OS work. It is not answered by building one more screen.

**Scope: both surfaces.** `main` and `cover` are one system (`docs/agents/cover-build-order.md`, *The two
surfaces are one system*): the same document shape per concern, the same editor behind the cover's
`Cover / Main` switch, the same fills, motion and rules. A probe that lands on one surface answers half the
question, so every probe below names the surface it was run on and the other surface's state.

## 1. What is true today (counted, not read)

`artifacts/os-capability-audit.txt` is the citable copy. Inspector and binding numbers are counted from
`src/os/capabilities.ts` and `studio/Inspector.tsx`; the renderer homes were read from the code by hand on
30 November 2026, module by module.

| Fact | Count |
| --- | --- |
| Capabilities / areas | 97 / 16 |
| Phase spread | 1: 22 · 2: 46 · 3: 18 · 4: 5 · 5: 6 |
| Phase 2 (composition 16, surfaces 3, grid 7, effects 3) | 29 rows — the largest block is composition, i.e. the layout document |
| Renderer ids used as symbols | 0 of 51 — they are dotted labels (`persist.docs`), never imported |
| Renderer ids with a home in `src/os` | 40 — 22 with a named export (`persist.docs` → `readDocument`/`writeDocument`; `studio.history` → `cover/history.ts`; `theme.apply` → `applyTheme`; `composition.render` → `DocumentSurface`), 18 with code in the right module and no single entry point (`grid.layout`, `image.scrim`) |
| Renderer ids with no home | 11 — `type.art`, `design.principles`, `design.cover`, `studio.critique`, `a11y.targets`, `image.treat`, `a11y.alt`, `data.bind`, `perf.effects`, `perf.budget`, `perf.subscriptions` |
| Inspector ids | 55; one names a real component (`WallpaperPicker`). `LayersPanel` matches a string in Cover Studio, not a component |
| Rows with a type-generic control | 36 |
| Rows bound to a document | 5 (`tokens.colorRoles` → theme, `grid.columns` → look, three `effects.*` → background) |
| Controls whose `onEdit` returns false | 35 |
| Rows printed as "No control … not connected" | 58 |
| Rows with no control at all, in four areas | 17 (surfaces 3, widgets 7, plugins 3, art-direction 4) |
| `verify:capabilities` | checks that `renderer`, `inspector` and `a11y` are non-empty strings |
| `verify:os` | 44 checks, none of which touches a binding |

Two different failures were being added together. *The dotted id is not a symbol* is a naming fact — the
registry names effects in its own vocabulary, the code names functions after the domain — and it says nothing
about coverage. The second row is the measurable statement: 39 of the 50 effects exist in `src/os` and are
simply not addressable from a row; 11 have no implementation at all. Every `module` row and every `symbol` row was read file by file on 30 November. Four that had been inferred
were downgraded because the code stops short of the effect (`image.treat`, `a11y.alt`, `data.bind`) or names a
type rather than an entry point (`data.fallback`). The gap is mostly addressing, not absence,
and that is what P2 has to measure.

The honest reading: the registry is a *specification*, and `verify:capabilities` certifies its spelling, not
its connection. That is a legitimate document. It is not yet an operating system capability.

The editor side is the same picture from the other end — four surfaces, three documents, three different
answers to "what does undo mean":

| Surface | Document | Ops | Undo | Gate |
| --- | --- | --- | --- | --- |
| Theme Studio (`studio/StudioApp.tsx`, 1,486 lines, 8 modes) | ThemeDoc (28 fields) | commit per control, scope cascade | own past/future stack in the component | `verify:theme` 235 |
| Cover Studio (`cover/Studio.tsx`, 2,428 lines) | CoverDoc (35 fields) | pure grid ops in `cover/editor.ts` | `cover/history.ts`, 50 documents | `verify:cover` |
| Layout canvas (`layout/CanvasEditor.tsx`, 232 lines) | LayoutDoc (25 fields) | drag / resize, write per gesture | none | `verify:layout` |
| Revamp surface (`revamp/RevampOS.tsx`, 678 lines) | SurfaceLook (palette, families, scale) | edition apply | one step, for the applied edition | `verify:revamp` 220 |

## 2. Why a spike and not a wave

A wave binds one row and teaches one screen. The open question is structural: can one binding contract serve
a theme document, a layer document and a cell-grid cover document without inventing a fourth model? That is
answerable in half a day of probes, and expensive to discover by building. The spike is deliberately allowed
to end in "no" — the no is the result.

## 3. Probes

Each probe has a box, a pass condition, and a failure that is still an answer.

### P1 — one row, end to end (90 min, built)

`grid.columns` on the editorial Home, the surface that ships.

- `SurfaceLook.grid` (`revamp/look.ts`) with guarded defaults, `--ed-app-cols` / `--ed-app-gap` emitted by
  `editionStyle`, and `.ed-app-grid` reading them.
- `grid.columns` is the second entry in `BINDINGS` and the first with `document: 'look'`; the Customize
  control writes through it rather than owning the number itself.

**Result — passes, and it does not need a fourth document model.** The control took the field 4 → 3, the live
grid followed, and the value survived a reload (`artifacts/p1/p1-home-4.png`, `p1-customize-3.png`,
`p1-home-3.png`, viewed at 390 CSS px). The look is already per surface, persisted under its own key, guarded
by `readLook`, and its CSS variables already reach the shell, so the row wired in about an hour with no new
document type.

**Finding — the home fits; the guarantees do not.** Three frictions, and every next row meets them:

1. the look is not a document-store document: no envelope, validator, last-good recovery or migration, only
   the hand-written guard;
2. it has no history, so a row bound here cannot offer undo the way Theme and Cover do — the only reversal is
   "Back to the edition";
3. the control is still hand-written; the binding supplies read and write, not the UI.

So P1 supports the hybrid route, with the caveat that `look` documents are second-class: binding a row is
cheap, giving it Theme/Layout guarantees is not. The plan's failure condition — "SurfaceLook is the wrong
home" — did not occur, so the stop rule was not taken.

### P2 — the binding registry (45 min, built)

A renderer-home map was considered and rejected: it proves an effect exists, which the audit answers by hand
(39 of 50), and it adds a second string-keyed table that nothing typechecks. The number the spike moves is
reachability.

- `src/os/bindings.ts` holds `BINDINGS`, keyed by capability id, with **function references**
  (`read: (doc: ThemeDoc) => doc.color.accent`, `write: … mergeTheme(…)`), so a moved or renamed export fails
  `bun run typecheck` — a gate that already runs.
- `NOT_IMPLEMENTED` gives the 11 renderer ids with no effect in `src/os` a reason each; every other unbound row
  is reported as awaiting a binding. No row is silently unaccounted for.
- `verify:capabilities` checks the buckets, rejects unknown ids and empty reasons, executes each binding
  against a real `ThemeDoc` and requires a round trip, then prints per area.

**Result today:** 1 bound, 12 rows with no implementation, 81 awaiting a binding; the bound row round-trips.
**Pass:** every capability lands in exactly one bucket; renaming the bound export fails typecheck (exercised by
renaming `mergeTheme`), and emptying a reason fails the gate (exercised).

### P3 — the editor matrix (45 min)

Fill the table in §1 by opening each editor once and reading its persistence key and validator. Include the
two surfaces not listed there: `customize/ConsumerCustomize.tsx` and `SettingsApp` (surface look + settings).
**Pass:** every editing surface has a named document, a persistence key and an undo answer — including "none",
which must be written down rather than assumed.

### P4 — the honesty guard (30 min)

`CapabilityInspector` should draw a control only when the row can commit; otherwise state why, as the 58
already do. Use the `onEdit` return value, or a `bound` prop derived from the binding table.
**Pass:** zero controls whose edit is a no-op; the registry mode reads one bound row plus stated rows.
**This is the only probe whose result is worth merging regardless of the exit decision.**

### P5 — the authoring area (60 min)

Four rows (`referenceOverlay`, `undo`, `multiSelect`, `critique`, two of them booleans) do not describe an
editor. Draft 8–12 rows for what an editor actually needs: selection model, history depth, snapping and
guides, zoom/fit, clipboard, layer panel, keyboard map, import/export, destructive-edit guard, edit-surface
switching. Each row gets scope, type, inspector, a11y, phase, and the document field it reads.
**Pass:** every proposed row names an existing field or states the field it needs; any row that implies a
fourth document says so in the row.

### P6 — an effect row end to end (90 min, built)

The customization you asked for — a gradient field with colours, drift/pulse/rotate/swirl, speed and grain;
metaballs; a peel — was not expressible in the 94 rows the OS had. P6 tests whether one effect fits the registry
as a document rather than as five loose tokens.

- `BackgroundDoc` (`contracts/documents.ts`) with `schema/background.ts` as its validator, stored through
  `persist/documentStore.ts` under its own key per surface (`lumen.background.v1` / `.main.v1`), so it gets an
  envelope, validation and last-good recovery.
- `revamp/background.tsx` renders it in CSS: three drifting orbs, a gradient ground, dot grain. No canvas was used in P6 —
  that was the probe's limit, not the renderer's; the raster stage now carries a shader
  (`docs/agents/cover-furniture-sources.md`).
- A new area, `effects`, with three rows — `backgroundMode`, `backgroundSpeed`, `backgroundGrain` — each bound to
  the same document; the Customize section writes through those bindings.

**Result.** Mode, speed and grain commit (drift / 70 / 60), the document persists and survives reload, and
`prefers-reduced-motion: reduce` computes `animation-name: none`. `artifacts/p6/p6-home-drift.png`,
`p6-customize.png`, `p6-home-reload.png`, viewed at 390 CSS px. Cost: **46 fps** in headless Chromium at
390 × 844 @2× over 1.5 s while drifting — the blur is not free, and this is not a phone measurement.

**Finding — yes, a fourth document, and the document is the cheap part.** Validator, store and key took the
least time because the pattern already existed and `PersistKind` is a union plus a key. Three things did not fit:

1. the binding contract is scalar, so a *document-typed* row cannot be one binding; the effect is three rows over
   one document, and the grouped inspector is still hand-written;
2. the registry does not generate controls — three bindings, one hand-built section;
3. no undo or history for the background document: the store gives recovery, not history.

And the renderer is the limit, not the registry. Metaballs merge through a distance field and a peel needs a
projected surface; the CSS field approximates glow and drift only. That is a renderer decision with a performance
budget, not a second document.

**Scope failure — main only.** P6 ran on the main surface and left the cover's `bgFill` (Solid / Gradient /
Mesh / Noise / Thermal, with grain) as it was, so the same capability now exists twice: the field renders on
main, the cover keeps a richer but motionless fill. By the project's own done definition (`CONSTRAINTS.md`
#2, every surface that can exhibit the behaviour) P6 is therefore not a complete probe: it answered the
registry question and half the surface question. The two fills must become one document — most cheaply by
giving `CoverDoc.bgFill` the motion fields and letting `effects.*` bind to it — before an effect row is
called bound on both surfaces.

## 4. Time box

| Session | Probes | Clock | Stop rule |
| --- | --- | --- | --- |
| A | P2, P3, P4 | 120 min | more than 20 ids that will not map to a symbol or a module → stop and re-scope the registry before binding anything |
| B | P1, P5 | 150 min | P1 over its box → take the "fourth model" finding and stop |

4 h 30 min total, one worker, nothing else in the box. Both sessions end with a written result even when the
result is a stop.

## 5. Deliverables

- this document, revised in place with a pass/fail line and an evidence path per probe;
- `artifacts/os-capability-audit.txt`, first as written, then regenerated by P2;
- the completed editor matrix (P3);
- P1 on a branch `spike/capability-binding`, merged only if it passes and the decision is registry-first;
- P5's rows as a patch to `capabilities.ts`, held until the decision;
- one screenshot at 390 CSS px of the Home at 3 and 4 columns (P1), viewed.

## 6. Out of scope

The W1 app layer and the rest of the sourcing waves; new dependencies; a Studio redesign; new document types;
device and cover-electronics work; publishing; the six phase-5 motion rows.

Also not in the box, and worth naming: the registry has no *coverage* reference — unlike the cover's 20 of 40
sources, nothing says whether 94 rows is the right set. That is a product question for after the spike.

## 7. The decision, and where the recommendation starts

Three routes:

1. **Registry-first** — bind rows, generate the inspector from the registry, retire hand-built panels as
   parity is reached.
2. **Editor-first** — grow each editor, register only what it can already do; the registry becomes an index.
3. **Hybrid** — registry stays the declaration of record; a `BINDINGS` table maps a row to
   `{ document, read, write, render, undo }`; the inspector renders bound rows and lists the rest as stated
   gaps; `verify:capabilities` grows from "non-empty" to "resolves, or is declared pending".

The recommendation going in is **hybrid**, for three reasons: the registry already holds the only
cross-surface vocabulary; the documents are real and validated, so a second source of truth would drift; and
the largest block (composition, 16 rows) is exactly what LayoutDoc already models. P1 did not overturn it: a
row bound to an existing per-surface document in about an hour, without a new document type, though the look
document has none of the store's guarantees. P6 added the fourth model where it was needed — an effect document — and showed the scalar binding contract
strains against document-typed rows. Still open: P5, and whether a behaviour-heavy editor (selection, snapping,
history) can be expressed as rows at all.

## Appendix — reproduce the audit

```ts
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { CAPABILITIES } from './src/os/capabilities.ts'

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name)
  if (entry.isDirectory()) return walk(path)
  return /\.(ts|tsx|css)$/.test(entry.name) ? [path] : []
})
const source = [...walk('src/os'), 'src/styles.css']
  .filter((file) => !file.endsWith('capabilities.ts'))
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n')

const ids = (pick: (c: (typeof CAPABILITIES)[number]) => string) => [...new Set(CAPABILITIES.map(pick))]
console.log(ids((c) => c.renderer).filter((id) => !source.includes(id)).length)
console.log(ids((c) => c.inspector).filter((id) => !source.includes(id)).length)
```

Run with `bun` from the project root. The counts in §1 are this script's output on 30 November 2026.
