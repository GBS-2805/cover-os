# Cover OS — the Data pass (live sources and the fit rule)

> Brief: `docs/agents/cover-os.md` § DATA TAB and BUILD ORDER step 2.
> Source of truth for the rule: the b87 prototype, `_incoming/cover-os/index.html` —
> `SOURCES` at line ~1544, `liveValue()` / `livePercent()` at line ~1548, the inspector's
> Data section at line ~3347 and its fit filter at line ~4009, and the audit's `bindOk`
> at line ~4737.

**Goal:** a piece on the cover can follow live data, and the editor only ever offers the sources
that piece can actually show.

**Rule from the brief:** "Only show the data sources that fit the selected piece. Never list
something the piece can't display." The prototype already encodes the fit as data, so this pass
ports that table rather than inventing one.

---

## What ships, and what does not

| Ships now | Waits |
| --- | --- |
| The prototype's five sources: **Time, Date, Steps, Battery, Goal %** | **Fold, Heading, Light, Now playing** — the brief's step 2 names them, the prototype does not ship them; they need `hingeAngle`, the rotation vector, the light sensor and `MediaSession`, i.e. the native pass |
| `bind` on a piece, carried through migration only when the source fits | Motion, rules, the Do tab |
| A **Full at** ceiling per bound piece (the brief asks for it; the prototype hard-codes 8 000 steps) | Per-piece prop editing beyond that |
| The live tick in the launcher, the editor preview and the studio | Real sensor input on the phone (simulated in the browser: steps climb, battery from `getBattery` with a 0.78 fallback) |

The brief says to follow the prototype where the two disagree and to say so. This is that case.

## Data model — additive, no version bump

`CoverBlockDoc` gains two optional fields, exactly as `paint?`, `radius?`, `opacity?` and `tap?`
were added: a v2 document written before this pass still reads, and the version stays `2`.

| Field | Type | Rule |
| --- | --- | --- |
| `bind` | `'time' \| 'date' \| 'steps' \| 'battery' \| 'goal'` | must be a known source **and** one whose `can` list holds the piece's type; anything else is dropped on migration and refused by the validator |
| `fullAt` | integer, 1…1 000 000 | the value that counts as 100 % for a `percent` source; defaults from the registry (`steps` 8 000, `goal` 8 000, `battery` 100) |

Migration from the prototype's v7 carries `piece.bind` only when the pair fits — the prototype's
own audit rule (`bindOk`). A `text` piece claiming `goal` loses its bind instead of inheriting a
binding the face cannot paint.

## The registry — `src/os/cover/live.ts`, pure

```ts
type CoverSourceId = 'time' | 'date' | 'steps' | 'battery' | 'goal'
interface CoverSource {
  id: CoverSourceId
  name: string            // 'Time', 'Date', 'Steps', 'Battery', 'Goal %'
  kind: 'text' | 'percent' | 'both'
  can: readonly string[]  // block types, copied verbatim from the prototype
  of?: number             // the default Full at
  read(input: LiveInput): string
  raw?(input: LiveInput): number
}
interface LiveInput { now: Date; steps: number; battery: number }  // 0..1
```

`can`, copied from the prototype and checked verbatim by the gate:

- `time` — text, dots, number, clock, seven, marquee
- `date` — text, marquee
- `steps` — text, dots, number, seven, progress, gauge, graph, compass, level, barmeter, button, toggle, slider, stepper, chips, knob
- `battery` — text, ring, number, seven, progress, gauge, graph, compass, level, barmeter, button, toggle, slider, stepper, chips, knob
- `goal` — ring, number, seven, progress, gauge, graph, compass, level, barmeter, pagedots, button, toggle, slider, stepper, chips, knob

Exports: `sourcesFor(type)` (filtered, prototype order), `liveText(block, input)`,
`livePercent(block, input)` (0…100, `fullAt` applied, clamped — the prototype's
`livePercent()` with its numeric fallback kept).

Formatting is the prototype's, pinned by the gate: `8:05` (12-hour, no meridiem), `THU 28 NOV`,
`4,820`, `78%`.

## The renderer stays pure

`render.ts` reads no clock: it takes values, it does not fetch them.

```ts
type CoverLive = Readonly<Record<string, { text?: string; percent?: number }>>
coverScreenNode(doc, live?: CoverLive)
coverBlockNode(block, live?: CoverLive)
```

- text/label/number: `live[id].text` when present, else `props.text` (unchanged).
- ring/gauge: `live[id].percent` as `value` with `max: 100` when present, else `props.value`.
- dots: the live text when present.
- a `clock` with no bind reads the wall time through `live[id]`, because the prototype's clock
  always does; with no `live` argument the node keeps the current static behaviour, so the
  gate's static renders stay byte-identical.

## The tick — `src/os/cover/useLive.ts`

One second, and it only repaints when a value actually changed: the prototype's `lastLive` stamp.
Steps come from `4820 + floor(elapsed/1000 × 1.3)`; battery from `navigator.getBattery()` with a
`levelchange` listener and a 0.78 fallback; both are cleaned up on unmount. Without `window`
(the static gate render) the hook returns `{}`.

Wired into `CoverLauncher` (so a fresh face is alive before anyone edits it), `Studio`'s preview,
and the `Clock` apps' existing timer is left alone.

## The UI — one section in the Edit panel

The b87 sheet's tabs stay **Face / Layers / Edit / +**; the prototype puts data inside the
inspector's sections, so this is a **Shows** section in `EditPanel`, not a fifth tab:

- chips: **Fixed** (bind removed), then one per source whose `can` holds the selected piece's
  type — nothing else is ever listed;
- hooks `data-cover-bind`, `data-cover-bind-option`, `aria-pressed`, so the gate can read it;
- when a `percent` source is chosen: a **Full at** numeric field with the registry default, and
  the hint "Counts as 100 %";
- a `clock` piece shows Time as fixed, since it always follows the wall clock;
- the selected piece's live reading is shown as the chip's detail (`Steps · 4,820`).

## The starter goes live

`starter.ts` binds the two pieces the prototype's ink starter binds: the dots clock to `time`
and the `0 / STEPS` number to `steps` (`fullAt` 8 000). A fresh profile therefore opens on a face
that is already moving, which is the point of the brief's step 2.

## Gates — `scripts/verify-cover.mjs`, ~25 new checks

1. **Registry**: five sources, ids and names; each `can` list equals the prototype's exactly.
2. **Fit**: `sourcesFor('text')` → time, date, steps; `sourcesFor('ring')` → battery, goal;
   `sourcesFor('rect')` → none; every entry of every `can` list names a block type.
3. **Formatting**: pinned `Date` → `8:05`; `THU 28 NOV`; `4,820`; `78%`; goal `60`.
4. **Percent**: steps 4 000 at Full at 8 000 → 50; battery 0.78 → 78; over/under clamps.
5. **Validator**: unknown `bind` refused; `fullAt` 0, 2.5 and 1 000 001 refused; the pair
   `text` + `goal` refused.
6. **Migration**: v7 `number` + `bind:'steps'` → kept; v7 `text` + `bind:'goal'` → dropped;
   unknown id → dropped.
7. **Renderer**: bound text paints the live text, not `props.text`; bound ring paints the live
   percent; the same `live` twice yields identical trees; no clock read inside the module.
8. **Markup**: the Edit panel for a `text` piece lists exactly Fixed, Time, Date, Steps; for a
   `ring`, Fixed, Battery, Goal %; chips carry their hooks.
9. **Starter**: the dots clock and the STEPS number carry their binds, and the static render is
   unchanged when no `live` is supplied.
10. **Browser**: the harness now drives the cover face itself — two reads of the starter's step block 1.5 s
apart, both live counts and different from each other, with `54-cover-live-tick.png` recorded. It first shipped
as a one-off Playwright run against `dist/client` (`4,820` → `4,822`, the dot clock painting `12:29`, the Shows
section reading `Steps · 4,820`); that run is what the harness gate now replaces.

## Ordered steps, each with its check

| # | Step | Verified by |
| --- | --- | --- |
| 1 | `live.ts`: registry, `sourcesFor`, `liveText`, `livePercent`, `LiveInput` | gate 1–4 |
| 2 | `storage.ts`: `bind`, `fullAt`, validator, v7 migration with the fit rule | gate 5–6; the existing v7 checks stay green |
| 3 | `render.ts`: `CoverLive` argument on both node builders | gate 7 and 9 (static render unchanged) |
| 4 | `starter.ts`: the two binds | gate 9 |
| 5 | `useLive.ts` + wiring in `Launcher` and `Studio` | browser gate 10 (tick), no console errors |
| 6 | `Studio.tsx`: the Shows section and Full at | gate 8, plus the studio markup check and a browser click |
| 7 | `docs/agents/cover-os.md`: what ships, what waits for the native pass | `verify:agent-surface` (AGENTS.md untouched) |
| 8 | Full check, screenshot of a live face, commit | `verify:cover`, `typecheck`, `verify:gates` 23/23 |

## Decisions taken (so the pass needs no further questions)

- **No document version bump.** Both fields are optional and ignored by readers that predate
  them, which is how `paint` arrived.
- **`fullAt` exists because the brief asks for it**, even though the prototype hard-codes 8 000;
  the registry default keeps the prototype's arithmetic.
- **Only the prototype's five sources ship.** Fold/Heading/Light/Now playing are native sensors
  and belong to the Android pass; shipping a browser fake of them would lie about what the phone
  will do.
- **The tick repaints only on change**, so an 8-slot dock and a bound ring do not re-render the
  whole face every second.
- **No new dependency.** `getBattery`, `Date` and the existing React state are enough.

## Out of scope

Holders, the other 34 block types, per-piece prop editing beyond Full at, motion, rules, the Do
tab, and any sensor that needs the phone. Each is its own pass with its own gate.
