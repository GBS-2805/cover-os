# Handoff — Studio requirement 6 (live history-depth proof)

Scratch handoff note. Not committed. Delete once the block lands.

## State at handoff

Last verified green (no edits since): `verify:browser` 517 checks / 86 screenshots,
`verify:studio` 220, `verify:gates` 22/22 in 241.7 s, `typecheck` clean.
No assertion removed, skipped, loosened or conditional. History cap still 40.

App side is believed correct already: one scene-history array in `StudioApp`,
trimmed to 40 (`past.slice(-39)` style push), reported via `data-studio-history`
(`StudioApp.tsx` ~line 579), popped by undo (~line 480); `SceneEditor.commitMoved`
refuses before `writeScene` when computed geometry equals current geometry.
Requirement 6 is therefore unproven, not unimplemented.

## Insert point

`scripts/verify-browser.mjs`, Studio section (starts ~2575). Insert immediately
after the Studio-open checks (~2714) and immediately before the first
`setStudioColour('color.surface', …)` (~2745). Must stay below the 40-entry cap:
later colour/type/pack edits fill all slots, after which depth is pinned and
deltas read as 0 (this is the false negative that killed the first attempt).

## Fixture (self-contained, once)

1. `[data-scene-clear]` — clears layers.
2. `[data-scene-add="<kind>"]` ×3 (e.g. text, card, metric).
3. Shift-click `[data-scene-layer-select="<id>"]` for each, or verify
   `[data-scene-selection-count]` reads `3 selected`.

Read baseline `data-studio-history` and require it to exist before using it, so
deltas cannot pass on a missing attribute.

## Controls

- Align: `[data-scene-align="left|right|top|bottom|centre-h|centre-v"]`
- Distribute: `[data-scene-distribute="h|v"]`
- Stage drag-move: `[data-scene-stage]`; nodes `[data-scene-node="<id>"]`
- Marquee: drag on stage; overlay is `[data-scene-marquee]`
- Geometry: `[data-scene-field="x|y|w|h"] input[type=range]` (values), node boxes for positions
- Undo: `[data-studio-undo]`
- Depth: `data-studio-history`

## Assertions

Per row (six aligns, both distributes, drag-move, marquee):
- baseline depth read, action that changes geometry → delta exactly **+1**
- repeated identical action (no-op) → delta exactly **0**
- one entry per action regardless of how many nodes moved (three-node selection)

Extra:
- Clamped node: set `x` to the bound (e.g. 95 with `w` = 100 or 5) so the clamp
  makes the move geometry-identical → nothing recorded (delta 0).
- Single undo: geometry of every affected node restored, depth **−1**.
- Full unwind: after undoing all entries, scene geometry equals the fixture start.

Names must be unique and legible: `align left: change records 1 (got N)` style.

## Then

1. `bun run verify:browser` → green, total > 517.
2. Deliberate break (record on no-op, or two writes per action) → capture named
   depth failures and broken counts, quote in summary, no tracked artifact.
3. Restore exactly (`cmp` against a copy), confirm clean diff, re-run green.
4. `verify:studio` 220, `typecheck` clean. No commit, no push.

## Remaining work map (beyond requirement 6)

- L3 Studio: symbols, templates, accessibility panel — not built.
- Widget/motion editing, long-press → edit, `.lumenpack` import/export,
  plugin manager UI — not built.
- L2 native wrappers (AppWidgetHost bridge) — blocked, `android/` out of scope.
- A1 fresh-session probe — blocked, no authenticated non-interactive runtime.
- Update `plans/PLAN.md` with measured counts and break/restore output when the
  block is green.
