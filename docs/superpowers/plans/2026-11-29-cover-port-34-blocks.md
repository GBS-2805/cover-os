# Task: port the prototype's 34 remaining pieces

Request: "each block should be proper, from atoms to its ecosystem."

Cut from `docs/agents/cover-build-order.md` (40 blocks, 6 already P0) and
`docs/superpowers/plans/2026-11-29-cover-piece-port.md` (the anatomy gap: inset, stroke as % of the short
side, type from the box, per-piece anatomy). **Not started: no code was written for this plan.**

## Requirements

| # | Block (prototype key) | What is missing here | Delivery | Evidence |
| --- | --- | --- | --- | --- |
| A1 | node vocabulary | No node carries an SVG path or a rotation, so a needle, a glyph and a polygon cannot be drawn at all. Add `path` (`d` in % of the piece box) and `rotate` (degrees about the centre) to the piece node, the validator, the migration and `render.ts`. | this task | `bun run typecheck` + `verify:cover` `port-node-path`, `port-node-rotate`; a viewed `artifacts/evidence/port-node.png` |
| A2 | atoms | `inset(size) = max(24, 0.75 × size)`, stroke width as a % of the piece's short side, type size from the box — one module every painter uses instead of per-piece pixel numbers. | this task | `verify:cover` `port-inset` (three sizes), `port-stroke-pct`; viewed `artifacts/evidence/port-atoms.png` |
| A3 | per-type props | 9 of 40 pieces have their own Edit-tab controls; the rest get generic rows. Drive the form from each library entry's field list so every piece exposes its own fields. | this task | `verify:cover` `port-props-<key>` for each piece below; viewed `artifacts/evidence/port-props.png` |
| 1 | circle | No library entry, no painter. | this task | `verify:cover` `port-circle`; viewed `artifacts/evidence/port-circle.png` |
| 2 | line | No library entry, no painter; needs cap and angle. | this task | `verify:cover` `port-line`; viewed `artifacts/evidence/port-line.png` |
| 3 | polygon | No library entry, no painter; star and regular, sides from the box. | this task | `verify:cover` `port-polygon`; viewed `artifacts/evidence/port-polygon.png` |
| 4 | blob | No library entry, no painter; one smooth path, not a rounded rect. | this task | `verify:cover` `port-blob`; viewed `artifacts/evidence/port-blob.png` |
| 5 | path | No library entry, no painter; user `d`, scaled to the box. Needs A1. | this task | `verify:cover` `port-path`; viewed `artifacts/evidence/port-path.png` |
| 6 | progress | Paints, but thickness and end caps are px, not % of height with round caps. | this task | `verify:cover` `port-progress`; viewed `artifacts/evidence/port-progress.png` |
| 7 | gauge | An alias of ring. Needs the 180°/270° arc, 4 ticks and the reading inside the dial. | this task | `verify:cover` `port-gauge`; viewed `artifacts/evidence/port-gauge.png` |
| 8 | graph | Paints; columns are not % of the box height and there is no baseline. | this task | `verify:cover` `port-graph`; viewed `artifacts/evidence/port-graph.png` |
| 9 | clock | Paints as text; no library entry, no hands. | this task | `verify:cover` `port-clock`; viewed `artifacts/evidence/port-clock.png` |
| 10 | compass | Paints; the polygon needle and the N/E/S/W letters are missing (square needle, no letters). | this task | `verify:cover` `port-compass`; viewed `artifacts/evidence/port-compass.png` |
| 11 | level | Paints; the bubble is a fixed size, not a reading of the tube. | this task | `verify:cover` `port-level`; viewed `artifacts/evidence/port-level.png` |
| 12 | barmeter | Paints; segments and vertical are not derived from the piece height. | this task | `verify:cover` `port-barmeter`; viewed `artifacts/evidence/port-barmeter.png` |
| 13 | pagedots | No library entry, no painter. | this task | `verify:cover` `port-pagedots`; viewed `artifacts/evidence/port-pagedots.png` |
| 14 | button | No library entry, no painter; label sized from the box, rounded ends. | this task | `verify:cover` `port-button`; viewed `artifacts/evidence/port-button.png` |
| 15 | toggle | No library entry, no painter; track and knob sized from the height. | this task | `verify:cover` `port-toggle`; viewed `artifacts/evidence/port-toggle.png` |
| 16 | slider | No library entry, no painter; track, fill and handle from the height. | this task | `verify:cover` `port-slider`; viewed `artifacts/evidence/port-slider.png` |
| 17 | stepper | Paints; caps are not sized from the piece height. | this task | `verify:cover` `port-stepper`; viewed `artifacts/evidence/port-stepper.png` |
| 18 | chips | Paints; chip size and gap are not derived from the box. | this task | `verify:cover` `port-chips`; viewed `artifacts/evidence/port-chips.png` |
| 19 | knob | Paints; the needle is missing and the readout does not sit at `rad × 0.46`. Needs A1. | this task | `verify:cover` `port-knob`; viewed `artifacts/evidence/port-knob.png` |
| 20 | number | Paints; digits are not inset by `inset(size)`. | this task | `verify:cover` `port-number`; viewed `artifacts/evidence/port-number.png` |
| 21 | seven | No library entry, no painter; 7-segment glyph set, lit and unlit segments. | this task | `verify:cover` `port-seven`; viewed `artifacts/evidence/port-seven.png` |
| 22 | marquee | No library entry, no painter; one line clipped to the box, speed prop. | this task | `verify:cover` `port-marquee`; viewed `artifacts/evidence/port-marquee.png` |
| 23 | icon | No library entry, no painter; a glyph set drawn as paths at the box size. Needs A1. | this task | `verify:cover` `port-icon`; viewed `artifacts/evidence/port-icon.png` |
| 24 | pixel | No library entry, no painter; a bitmap scaled in whole cells. | this task | `verify:cover` `port-pixel`; viewed `artifacts/evidence/port-pixel.png` |
| 25 | sprite | No library entry, no painter; a frame from an image, cropped. | this task | `verify:cover` `port-sprite`; viewed `artifacts/evidence/port-sprite.png` |
| 26 | dotgrid | No library entry, no painter; pitch and radius from the box. | this task | `verify:cover` `port-dotgrid`; viewed `artifacts/evidence/port-dotgrid.png` |
| 27 | ruler | Shipped (count + 1 ticks, quiet minors). Re-check only: no work expected. | this task | `verify:cover` `port-ruler` unchanged; viewed `artifacts/evidence/port-ruler.png` |
| 28 | stripes | No library entry, no painter; angle, pitch and weight props. | this task | `verify:cover` `port-stripes`; viewed `artifacts/evidence/port-stripes.png` |
| 29 | group | No library entry, no painter; a frame that holds children, drawn as nothing but a box. | this task | `verify:cover` `port-group`; viewed `artifacts/evidence/port-group.png` |
| 30 | stack | No library entry, no painter; children laid on one axis with a gap. | this task | `verify:cover` `port-stack`; viewed `artifacts/evidence/port-stack.png` |
| 31 | grid | No library entry, no painter; children in cells, columns prop. | this task | `verify:cover` `port-grid`; viewed `artifacts/evidence/port-grid.png` |
| 32 | repeat | No library entry, no painter; one child repeated count times along an axis. | this task | `verify:cover` `port-repeat`; viewed `artifacts/evidence/port-repeat.png` |
| 33 | mask | No library entry, no painter; children clipped to the box (circle, rect, rounded). | this task | `verify:cover` `port-mask`; viewed `artifacts/evidence/port-mask.png` |
| 34 | pages | No library entry, no painter; children offset by page, one shown. | this task | `verify:cover` `port-pages`; viewed `artifacts/evidence/port-pages.png` |

## Order (the dependency order, not the brief's test order)

`A1 → A2 → A3`, then one-face P2 pieces (shapes, displays, controls, text, pictures, patterns), then the six
holders last — a container is worth nothing until it has children. Waves:

1. **W1** A1, A2, A3. Nothing else can be drawn correctly without them.
2. **W2** 1–5 (shapes, all need A1), then 19, 23 (the other two A1 users).
3. **W3** 6–13 (displays).
4. **W4** 14–18 (controls), 20–22 (text).
5. **W5** 24–28 (pictures, patterns).
6. **W6** 29–34 (holders).

Every row ships: a library template with its own fields and default fill, a painter, its Edit-tab controls,
`verify:cover` cases for paint and props round-trip, and one screenshot at cover size that I look at.

## Done when

A face built only from the library, at phone size, reads as the prototype's face rather than a diagram of it —
and every row above is ticked with a viewed screenshot. `docs/agents/cover-build-order.md` updated to 40/40.

## Staging

This table is the whole port, as the request words it. If it should land in stages, say which ("stage 1",
"W1–W2 only", "the shapes first") and the later rows become `later — "<your words>"` in `plans/PLAN.md`.
Nothing here starts until that plan is written into `plans/PLAN.md` and you have seen it.
