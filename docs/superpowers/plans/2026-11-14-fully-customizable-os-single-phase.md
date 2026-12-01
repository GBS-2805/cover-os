# One-Phase Plan — Fully Customizable OS, run as a single phase

**Status:** plan only. Nothing here is implemented yet. This document is the execution
schedule for the scope already defined in [`docs/ux-os-plan.md`](../../ux-os-plan.md)
(§2.2 capability envelope, §3 documents and cascade, §7–§12 phases 2–7, §14 limits,
§15 non-goals). It replaces that document's *serial* 0→1→2→3→4→5→6→7 schedule with one
continuous phase built from parallel lanes. The scope, limits and gates are unchanged; only
the order and the concurrency change.

---

## 1. What changes, and what "all at once" honestly means

The old plan was serial: 8 phases, ~77 focused days, a hard gate between each. That chain
has one advantage (each phase proves itself before the next) and one cost (calendar = sum of
every phase, and every lane waits for the slowest predecessor).

This plan keeps the gates but collapses the phases into **one phase with eight lanes that run
concurrently**, plus one **contract spine** that lands first. "All at once" therefore means:

- every lane is active from week 2, not queued behind the previous phase;
- the shared document/schema/validator work is done *once*, up front, instead of being
  re-opened per phase;
- integration happens at **six scheduled trains**, not at phase boundaries;
- there is **one release gate set and one exit checklist** for the whole phase.

It does **not** mean dependencies disappear. Three are real and are handled by ordering
inside week 1–2 rather than by phases:

1. A renderer cannot exist before node ids, documents and validators exist → **L0 spine lands
   first** (5 days), everything else starts on day 6.
2. Widgets and motion both address layers → **stable node ids are part of L0**, not a
   Phase 2 deliverable.
3. Studio edits documents that layout/widget/motion define → **Studio starts against the
   spine's empty documents** and grows one mode per train; it does not wait for the engines.

Reason for the change: 77 days of effort does not shrink, but with 3–4 active lanes the
*calendar* contracts from ~15.5 part-time weeks to **8–10 weeks**, and the risk moves from
"late discovery at a phase gate" to "merge conflicts at a train", which is cheaper and
recoverable.

---

## 2. Definition of done (unchanged)

Every pixel, state, value and interaction Lumen draws in its shell is authorable in Studio
without host code: cover and inner surfaces; home, lock, shade, drawer, recents, split,
folders, search, quick panel, dialogs, toasts, status/dock/gesture chrome; and every Lumen
widget. App content follows tokens but is not recomposed; third-party apps and One UI outside
Lumen's window are untouched. The promise rule still holds: **a capability without a row in
`src/os/capabilities.ts` is not promised**, and adding one means schema field + validator +
renderer hook + inspector control + a11y rule + coverage test in the same change.

Out of scope, permanently: arbitrary code in documents, network data sources, restyling
third-party Android widgets, ROM/system-UI theming, cloud sync/marketplace, video/Lottie/3D/
WebGL layers, AI generation, keyframe timelines, native plugin code.

---

## 3. The phase at a glance

| Lane | Owns | Starts | Exit proof |
| --- | --- | --- | --- |
| **L0 Spine** | schemas (layout, widget, motion, pack), node ids, cascade, persistence, validators, fixture corpus | W1 D1 | `verify:layout`, `verify:widgets`, `verify:theme` extended; fixtures round-trip; newer-doc-passes-older-build test |
| **L1 Composition** | `LayoutDoc`, layer renderer, chrome layers, anchors/reflow, Layout app as "Edit layout" | W1 D6 | asymmetric home authored + reloaded + readability at both geometries and XL text |
| **L2 Widgets + data + plugins** | `WidgetDoc`, block renderer, sources/bindings, sandbox host, atlas references | W1 D6 | 4 real cards + 12 atlas references render from documents; fallbacks asserted; sandbox abuse suite green |
| **L3 Studio** | one shell, registry-generated inspector, layout/widget/motion modes, packs UI, critique, long-press → edit | W1 D6 | Archive home built by touch only, exported, imported on fresh profile, screenshot match |
| **L4 Motion** | `MotionDoc`, transitions, stagger, gestures, haptics, reduced motion | W2 | authored motion in budget; reduced motion disables; remap survives reload |
| **L5 Packs + editorial** | `.lumenpack` assets/principles, Archive/Signal/Catalogue/Atlas, type scale and rules pass, retirement of legacy keys/apps | W4 | 4 packs pass §4 parity; body contrast ≥4.5:1; no overflow in either density |
| **L6 Hardening** | migrations, abuse cases, budgets, security, docs, backup/restore | W3 (continuous) | fault harness, 16×32 stress, zip-bomb/path/SVG/plugin abuse, 60fps cover |
| **L7 Device proof** | WebView report, widget host, 44px audit, fold, permission flows | W1 D6 | `verify:platform:device` green on the recorded device; hands-on pass notes |

---

## 4. Lanes in detail

Each lane owns a **file boundary**, so lanes can merge without stepping on each other. A lane
may add files freely inside its boundary; touching another lane's files requires a note in the
train PR.

### L0 — Spine (5 days, blocks everything)

Deliverables:

- `src/os/schema/layout.ts`, `schema/widget.ts`, `schema/motion.ts`, `schema/pack.ts` —
  types, defaults, authorable limits, path-naming validators, mirroring `schema/theme.ts`.
- **Stable node identity**: `NodeId` (`screen/layer/…`) fixed in `contracts/documents.ts`,
  because motion, Studio selection, plugin slots and widget bindings all reference it.
- `src/os/theme/scope.ts` completion: screen/component/element layers with pinned overrides
  below the shipped OS → user → app layers.
- One persistence path for all documents: per-surface keys, atomic write, versioned envelope,
  read-newer-documents-unchanged, corruption recovery to last good.
- **Fixture corpus** `src/os/fixtures/documents/*.json`: four pack documents, twelve widget
  atlas references, an asymmetric home, a 16×32 stress document. Lanes test against these
  before any UI exists.
- Capability rows for every new area in `capabilities.ts` (schema field ↔ validator ↔
  renderer hook ↔ inspector control ↔ a11y rule ↔ coverage test).

Exit: validators reject every fixture mutation the fixture set marks invalid; a document
written by this build is readable by the previous build; `bun run verify:layout` and
`verify:widgets` exist and run (even if skeletal).

### L1 — Composition (weeks 2–5)

`layout/render.tsx`, `props.ts`, `recipes.ts`, `migrate.ts`; `CompositionRenderer` registered
through `registerCompositionRenderer()`; `HomeScreen`/`LockScreen` choose zones or document per
surface; status bar, dock and gesture bar become layers; anchors/reflow rules; `LayoutApp`
reduced to "Edit layout" (drag, resize, snap, align, reorder, group, hide).

Exit: the asymmetric fixture authored in the document renders identically after reload on both
surfaces; anchored layers stay attached; free layers clamp inside the safe area; XL text and
both geometries pass the readability audit.

### L2 — Widgets, data, plugins (weeks 2–6, largest lane)

`widgets/defaults.ts`, `sources.ts`, `render.tsx`, `style.ts`, `recipes.ts`, `plugin.tsx`;
`plugins/host.ts`, `registry.ts`, `permissions.ts`, `manifest.ts`. Block library (rich text,
charts, timelines, icon rows, image layers), size classes, per-class art direction, tones,
frames/masks, empty/loading/error/denied as designed states, refresh policy, inline actions,
stacks, native wrappers, plugin blocks only via validated `PluginNode`.

Exit: four real cards rebuilt as documents (parity with today's rendering), twelve atlas
references at four size classes, every §8.2 fallback asserted with a null snapshot, plugin
denial/timeout/oversize/hostile-bridge cases green.

### L3 — Studio (weeks 2–7)

One shell: canvas + layers + inspector + history + preview, modes added per train. Inspector
is **generated from the capability registry** — every row either has a control or states why
it is not editable. Adds multi-select/align/distribute, symbols, templates, per-size previews,
a11y panel, widget and motion editing, long-press → edit, `.lumenpack` import/export, plugin
manager with hash + permissions.

Exit: the Archive pack's home screen is built with touch only, saved, reloaded, exported, and
imported on a fresh profile to a screenshot match; keyboard-only path and 44px targets verified.

### L4 — Motion (weeks 3–6)

`motion/presets.ts`; motion character, choreography, page/panel/lock transitions, per-element
entrance with stagger, duration/easing scrubbing, gesture remap, haptics, reduced-motion
policy, shared-element and parallax (parallax is the first cut if the phase compresses).

Exit: motion plays within the frame budget on the cover; reduced motion disables it; a gesture
remap survives reload; no layout shift during transitions.

### L5 — Packs, editorial, retirement (weeks 5–8)

Pack assets/principles/recipes/reference notes; Archive, Signal, Catalogue and Widget Atlas as
`.lumenpack`s; type scale/rules/masthead pass across Home, Drawer, Settings and shade; remove
decorative gradients and glass (14 `backdrop-filter` uses today); retire duplicated v1
appearance keys, `LayoutApp`, legacy widget CSS — only when no legacy path remains.

Exit: four packs pass art-direction parity; body contrast ≥4.5:1 in every preset; no horizontal
overflow at either density; retirement checklist shows no consumer of the removed keys.

### L6 — Hardening (weeks 3–9, continuous, then 2 dedicated weeks)

Migrations from 1.2.x presets, flat v1 settings and stack widgets; abuse cases (16×32 widgets,
500 apps, 32 assets, zip bombs, path traversal, SVG scripts, oversized documents, permission
denial, malicious plugin, infinite loop, oversized output); performance (binding-level
subscriptions, memoised widget trees, 60fps cover, no clock-driven full re-render); new gates
wired into `release.sh`, README, handoff and the fault harness: `composition-schema`,
`widget-schema`, `plugin-contract`, `plugin-sandbox`, plus the existing `theme-contract`,
`design-contract`.

Exit: fault harness green; stress documents rejected at save/import, never at render.

### L7 — Device proof (weeks 1–2, then at every train)

Recorded WebView report re-run, `verify:platform:device`, on-device widget hosting, the manual
44px audit deferred from Phase 0, fold/geometry checks, permission prompts and denial paths.

Exit: device gate green against a recorded report; a written note of what a desktop run cannot
prove (cover host, FlexWindow, widget interaction).

---

## 5. Schedule (calendar, 3–4 concurrent lanes)

```
W1  L0 spine .......................... L7 device start
W2  L1 comp | L2 widgets | L3 studio | L7 ............ (L4 motion doc design)
W3  L1 comp | L2 widgets | L3 studio | L4 motion | L6 hardening start
W4  L1 close| L2 widgets | L3 studio | L4 motion | L6
W5  L2 close| L3 studio | L4 close  | L5 packs start | L6
W6  L5 packs| L3 close  | L4 polish | L6 | L7 train proof
W7  L5 packs| L6 dedicated | L3 bugfix | L1/L2 regressions
W8  L5 close| L6 dedicated | full-phase regression + docs
W9  contingency / cut-list decisions / release candidate
W10 contingency / device pass / sign-off
```

Effort is the same 77 focused days as the documented plan plus 8 contingency days
(**~85**), but the calendar is 8–10 weeks because lanes overlap. If only two people work the
lanes, the calendar degrades toward the old 15.5-week estimate — parallelism is a staffing
assumption, not a property of the plan.

---

## 6. Integration trains (the only checkpoints)

| Train | When | Merges | Demo | Gate |
| --- | --- | --- | --- | --- |
| T1 | end W2 | L0 + L1 skeleton + L2 renderer + L3 read-only mode | document-driven home renders behind the surface flag | schema gates + readability |
| T2 | end W3 | L1 editing + L2 widgets + L4 motion presets | rearrange home, change a widget, play a transition | layout + widget + motion gates |
| T3 | end W4 | L3 layout mode + L2 sources + L7 device | build the asymmetric home in Studio | layout/widget/a11y |
| T4 | end W5 | L2 plugins + L3 widget/motion modes + L5 first pack | plugin block + disabled fallback + Archive pack | plugin-contract + sandbox |
| T5 | end W6 | L5 packs + L3 packs UI + L4 gestures | export/import a pack on a fresh profile | pack round-trip + parity |
| T6 | end W7 | everything + retirement | full authoring loop, legacy paths removed | full release chain |

Rules for every train: merge only behind the per-surface flags (`lumen.compose.v1`,
`lumen.compose.main.v1`, new `lumen.widgets.v1`, `lumen.motion.v1`); no lane merges with a red
gate; each train ends with cover and inner screenshots at both geometries; a red train stops
new lane merges until it is green (fix-forward, never disable a check).

---

## 7. Verification strategy (per lane, not at the end)

- **Fixture-first:** L0's corpus is the contract. Encode invalid mutations as fixtures so every
  validator rejection is a test, not a manual check.
- **Legacy parity harness:** render the same document through the legacy adapter and the new
  renderer; snapshot-diff. Proves the document path is at least as good before the legacy path
  is retired (this is what makes retiring Phase 6 safe).
- **Budgets as assertions:** 44px targets, 4.5:1 body contrast, ≤2 blur/backdrop layers,
  16 widgets × 32 blocks, 60fps cover, no clock-driven full re-render. Each lane's gate fails on
  its own budget rather than a single audit at the end.
- **Migration matrix:** 1.2.x presets → flat v1 settings → stack widgets → current; each hop
  has a fixture and a rollback assertion.
- **Device separation:** desktop Chromium never stands in for WebView. `verify:platform` stays
  static in every release; `verify:platform:device` requires a report.
- **One release chain:** all new gates join `scripts/release.sh`, the README table, the handoff
  `<ul id="release-gates">` and the fault harness in the same change that adds the gate.

---

## 8. Risk register

| # | Risk | Early signal | Mitigation |
| --- | --- | --- | --- |
| 1 | Merge conflicts across lanes in `store.tsx`, `styles.css`, `HomeScreen.tsx` | two lanes editing the same file in one train | lane file boundaries; shared files changed only by the lane that owns them, announced in the train PR |
| 2 | Widget engine becomes the critical path (15d is the largest) | T2 widget demo slips | L2 starts day 6, not week 3; block renderer and sources split inside the lane |
| 3 | Studio rework when layout/widget schemas shift | inspector fields changing twice | registry-generated inspector; schemas frozen at L0 with additive-only changes |
| 4 | Motion depends on element identity that changes | transitions targeting stale ids | node ids in L0; motion stores ids, not indices |
| 5 | Legacy path rots while documents improve | parity harness diverging | parity harness runs every train; retirement only after green |
| 6 | Accessibility and perf regressions surface late | audit red at T5/T6 | budgets in each lane's gate from T1 |
| 7 | Device-only behaviour untested | device gate red at T6 | L7 active from W1; no train claims device proof without a report |
| 8 | Integration weeks vanish into bugfixing | T3/T4 demos incomplete | cut list pre-agreed (§9), not negotiated mid-phase |

---

## 9. Cut list and staged ship (pre-agreed, in order)

If the contingency is exhausted, ship earlier with these deferrals, in this order:

1. Parallax and kinetic type (keep transitions, stagger, reduced motion).
2. Atlas references beyond the three that prove the engine.
3. Catalogue pack.
4. Plugin blocks (keep the sandbox and manifest; ship without contributed blocks).
5. Second surface parity (ship cover first) — *only* if the device pass forces it.

Never cut: schema validation, the plugin sandbox, accessibility rules, device validation, or
the release gates.

---

## 10. Decisions this plan needs from you

1. **Deployment:** the live site predates all customization work. Ship at T6, or at each train?
2. **Device access:** L7 needs a real Flip 7 pass for the 44px audit, fold behaviour and widget
   hosting. Without it those stay "unverified", not "done".
3. **Staffing:** the 8–10 week calendar assumes 3–4 lanes in parallel. With two people, expect
   the 15.5-week shape and plan the cut list earlier.
4. **Packs:** is Archive/Signal/Catalogue/Atlas the right pack set, or do you want a different
   four?

---

## 11. Single exit checklist

- [ ] Every capability in `capabilities.ts` has schema field, validator, renderer hook,
      inspector control, a11y rule and coverage test.
- [ ] Home, lock, shade, drawer, recents, split, folders, search, quick panel, dialogs, toasts
      and chrome render entirely from documents, per surface.
- [ ] Every Lumen widget renders from a `WidgetDoc`; native cards still work; fallbacks proven.
- [ ] Studio builds, edits, previews, exports and imports each document type; the Archive home
      is built by touch and matches its screenshot.
- [ ] Motion, gestures and haptics are documents; reduced motion honoured.
- [ ] Migrations and rollback flags proven from 1.2.x, flat v1 and stack widgets.
- [ ] Budgets green: 44px, 4.5:1, 16×32, 60fps cover, no full re-render per tick.
- [ ] Security suite green: zip/path/SVG/oversize documents, hostile plugin, permission denial.
- [ ] Release chain green with the new gates; device gate green against a recorded device report.
- [ ] Legacy paths retired (appearance keys, `LayoutApp`, legacy widget CSS) with no consumers.
