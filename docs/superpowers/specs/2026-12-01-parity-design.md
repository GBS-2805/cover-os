# Parity for two screens — design

1 December 2026. **Agreed route: A.** The user's words: "A. Full spike finish." This document records
what A means, the contract it needs, and what it costs; the task plan for the first two waves is
`docs/superpowers/plans/2026-12-01-parity-waves-0-1.md`.

## Why

`main` and `cover` are one OS: one document shape per concern, one editor, equal capabilities and
separate values (`docs/agents/cover-build-order.md`). The capability registry is the declaration of
that equality — 97 rows saying what a person may change. Today 9 are bound to a control that commits,
8 name a renderer with no implementation, 16 are written off with a reason, and 64 wait for a binding.
A row that cannot commit is a promise the OS does not keep, so the work is to make the registry true.

The spike (`docs/superpowers/plans/2026-11-30-os-capability-spike.md`) recommended publish-first and
estimated parity at three to four weeks. The user chose parity anyway. This design takes that as given
and spends its effort on making the three to four weeks real rather than arguing the goal again.

## Goal

Every one of the 97 rows is **bound on every surface it declares**, or carries a written reason that
names what would unblock it — and the parity floor in `verify:capabilities` rises with each wave so it
can never fall back.

## Non-goals

- No new runtime dependency. The look sources are bake-and-recipe first (see `cover-furniture-sources.md`).
- No second renderer: everything still composes as `RenderNode`s; shader looks ride the existing raster node.
- No mirroring between surfaces, ever. Equality is of capability, not of value.
- No publishing in this stretch; stage 6 stays where it is.

## Anti-goals (this fails even if it looks done)

1. **Parity by mirroring.** One document written by both screens, or a cover write that moves main.
2. **A row that passes but throws.** The two defects found by review are the template: a bound row whose
   write path rejects a real document, and a reading that does not follow the thing it measures.
3. **A generated control that ignores its validator.** If the registry draws a number field for a field
   the document refuses, the control is a lie with a nice label.
4. **Hand-built panels as the price of a row.** A wave that adds 20 rows and 20 bespoke editors has not
   built a spine; it has built 20 one-offs.

## What exists today

| Thing | State |
| --- | --- |
| Registry | 97 rows / 16 areas; every row declares its surfaces; 59 of the 64 waiting rows declare both |
| Bound | 9 — `grid.columns`, three background effects, `typography.textArt`, `a11y.targets`, `performance.budgets`, `performance.effects`, tokens colour roles |
| Waiting | 64 — by scope: 22 global, 19 element, 10 component, 8 screen, 5 surface; by type: 18 document, 16 number, 12 enum, 4 asset, 5 boolean, 5 string, 1 colour, 1 action |
| Missing renderers | 8 — alt text, image treatment, data bindings, critique, principles, cover rules, subscriptions |
| Contract | `SurfaceBinding<Doc>` — `{ document, read(doc), write(doc, value) }`; one value per document |
| Inspector | `src/os/studio/Inspector.tsx` already generates a control per row from its type (number, colour, boolean) and states a reason for the rest. It is a registry view, not mounted in the Studio's editors |
| Editors | Cover Studio and the revamp Customize surface; the theme Studio's Limits group is hand-built for its three rows |

Two of those facts decide the plan. The inspector's generation exists, so the multiplier is *mounting*
it, not writing it. The contract is surface-only, so element rows cannot bind at all yet.

## Approaches, and the one taken

1. **Registry-first, every row a control.** Bind all 97, generate the inspector, retire hand-built panels.
   Chosen (route A). Cost: the contract change, the generated-control mount, then ~88 rows of wiring.
2. **Publish-first, registry as a dashboard.** The spike's recommendation; rejected by the user.
3. **Hybrid, rows only where a shipped surface shows them.** Rejected with (1): a row the OS can show but
   cannot change is the reason this work exists.

## Design

### 1. The binding contract, second shape

The first shape binds one value to one document. That covers 45 of the 64 waiting rows. The rest need a
target — the element the value belongs to. The second shape adds a scope and an optional element, so the
existing call sites keep working:

```ts
export type BindingScope = 'surface' | 'element'

/** The element an element-scope row edits: what it is, not the node itself. */
export interface CapabilityElement {
  id: string
  type: string
}

export interface SurfaceBinding<Doc> {
  document: DocumentKind
  /** Absent is `surface`: one value per document. `element` needs the element passed. */
  scope?: BindingScope
  read: (doc: Doc, element?: CapabilityElement) => CapabilityValue
  write: (doc: Doc, value: CapabilityValue, element?: CapabilityElement) => Doc
}
```

`verify:capabilities` then refuses an element-scope row whose binding does not declare `scope: 'element'`,
and holds every element binding to three rules on a sample: it changes the element it was given, leaves every
other element alone, and does nothing at all when it is given none. A no-op SATISFIES a simple round-trip, so
the sample tests the element rather than the round-trip; an early version of this rule certified a binding that
wrote nothing, which is why the three rules are stated separately. This is a contract change, not a feature:
no row lands on it until the element decision below is taken.

### 2. Controls generated once

`CapabilityInspector` already turns a row into a number, colour or boolean control and states a reason for
anything else. Extend it to the registry's other scalar types (enum from the row's own options, font, asset)
and mount it behind the Studio's bound rows, so a new row is a registry entry plus a binding plus a check —
not a panel. The hand-built Limits group is the first conversion: three rows, same tokens, same writes,
fewer lines.

### 3. Waves

| Wave | Scope | Cost estimate |
| --- | --- | --- |
| 0 | Repair: the main write path, the stale effect count | ~1 day |
| 1 | Contract v2; generated controls mounted; hand-built Limits converted | 3–5 days |
| 2 | 43 scalar rows, cheapest areas first (tokens, typography, grid, persistence, motion, imagery, surfaces) | ~6 days |
| 3 | 21 expensive rows (widgets, data, plugins, authoring, art-being, a11y) | ~5 days |
| 4 | The 8 missing renderers | ~2–4 days |
| 5 | Furniture and looks: patterns, shapes, icons, shader looks, baked physics | ~2–3 days |
| 6 | Review per wave, axe pass, docs, close | ~1 day |

Estimates are extrapolations from P1's measured hour per easy row, not measurements. The parity floor in
`PARITY_FLOOR` is raised in the same change that lands each batch, so a regression is a red gate.

### 4. The element decision (open — needs the user)

19 rows declare an element target on both screens: `typography.weight|tracking|leading`, `imagery.crop|
focalPoint|mask|palette|textScrim`, `widgets.actions`, `data.fallbacks`, `data.bindingFallback`,
`motion.transition|stagger|nodeTarget`, `authoring.referenceOverlay|multiSelect`, `a11y.contrast`,
`plugins.block`, `tokens.scopes`. (Wave 1's scope rule found `a11y.targets` and `typography.textArt`
labelled element-scope while holding one value per document; both are `surface` now and are not in this
list.) The cover has per-piece style (`block.style` carries `tracking`, `lineHeight`; text
pieces paint them). **Main has no element model at all** — its sections are authored, which is the reason
`composition.layers` already carries.

Two honest routes, and they cost very differently:

1. **Give main an element model** (the "main canvas" the composition reasons name). Binds all 19 on both
   screens; is its own project, not a wave — at least a week, and it reopens layout, selection, history and
   the inspector on main.
2. **Narrow those rows to the cover, with a reason** for main that says what unblocks them. That turns 19
   "awaiting" rows into 19 reasoned rows: parity of *declaration* is reached, parity of *capability* is not,
   and the parity count does not rise for them.

**Decision (1 December): route 2, and bind them on the cover.** The registry's goal as stated at the top of
this document — every row bound on every surface it declares, or a reason naming what unblocks it — is met by
this; a row cannot be "bound on main" where main has nothing to bind to. Route 1 is deferred, not refused: it
is the same work as `composition.layers`, it is what re-opens these 19 rows on main, and the reasons name it.

**Cost, in the waves' own units:**

| Step | Cost | Why now |
| --- | --- | --- |
| Prove the element rule against a real binding | ~1 hour | Today it accepts a no-op; binding before this would certify nothing |
| The 19 rows' `surfaces`, their main reasons, and the parity floor that moves with them | ~3 hours | Mechanical, but each reason must name its trigger |
| The cover's element bindings and their Studio rows (selection already exists on the Layers tab) | 2–3 days | The first real consumer of the element contract |
| Re-open them on main when it composes | part of that project | Not this wave |

**What it gives up:** main cannot tune one headline's tracking, one image's focal point, or one widget's
action. It keeps every document-level control it has (type art, palettes, limits), and each narrowed row keeps
its cover binding, so nothing becomes unreachable that was reachable before. The floor movement is the one
place the gate weakens: `bothRows` drops by 19 because 19 rows no longer declare both screens, and the reason
is recorded here so the drop is a decision rather than a drift.

**Landed 1 December:** the 19 rows declare `['cover']` with those reasons, and the floor moved as stated — both
rows 90 → 71, cover rows 2 → 21. The first three, `typography.weight`, `typography.tracking` and
`typography.leading`, are bound to the selected piece: the sheet already renders a field per block field, so the
three metrics became fields the painter reads, and the element rule round-trips them through the starter's `p9`.
The remaining 16 stay awaited on the cover, each with its own reason.

## Risks

- **The contract change touches every binding.** Mitigated by keeping the element parameter optional, so the
  nine existing entries compile unchanged and the gate's round-trip still runs them.
- **Generated controls can hide validator ranges.** A number row needs its min/max from the document, not
  from the row's default; a control that writes an invalid value is worse than no control.
- **The raster budget.** Wave 5's looks must stay inside one raster per surface; a shader is the last answer,
  not the first.
- **The estimates.** They assume the generated control removes most per-row UI cost. Wave 2 measures that
  assumption on its first five rows; if it is wrong, the plan is re-cut before row six.

## What is left to the builder

The six waves, in order, each ending with the gate that proves it. Wave 0 and Wave 1 are planned in
`docs/superpowers/plans/2026-12-01-parity-waves-0-1.md`; Wave 2 onward gets its own plan once Wave 1's
first five rows have measured the per-row cost.
