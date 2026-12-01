# Stage plan — stage 1 (blocks), the shape wave: a node that can carry a path

Request: "pick the next stage from cover-build-order and show me a plan before any edits."

**Status: proposed. No code written for this plan.**

## Why this stage

`docs/agents/cover-build-order.md` orders the work `blocks → fills → data → taps, motion, rules → acceptance →
device → release`. Stages 2–5 have shipped; stage 6 is the phone run, and this workspace has no Flip7 attached
(`bun run verify:platform:device` needs a device), so it cannot be started here.

That leaves the base, and the base is not finished. Measured in this tree today, against the build order's own
table:

| | Count | Where |
| --- | --- | --- |
| Library entries (`BLOCK_LIBRARY`) | **18** | `src/os/cover/library.ts` |
| Prototype blocks with no library entry | **21** — the five remaining shapes (circle, line, polygon, blob, path), pagedots, clock, seven, marquee, icon, pixel, sprite, dotgrid, stripes, and the six holders | `_incoming/cover-os/index.html` `BLOCKS` |
| Blocks that paint as the quiet tile | **19** (the build order's 22, less toggle / slider / button, which stage 5 added to the library) | `coverBlockKind`, `src/os/cover/render.ts` |
| Pieces that reach a painter but cannot be added | **1** — `clock` | `render.ts` case `clock` |

The build order's stage 1 is done when "the library adds every in-scope block". It does not, and every later
stage is keyed by block type, so this is the stage that unblocks the rest. Within stage 1 the order is the P2
one-face pieces first and the holders last — a container is worth nothing until it has children.

This plan is **W1 + W2** of `docs/superpowers/plans/2026-11-29-cover-port-34-blocks.md`: the node vocabulary and
the atoms that nothing can be drawn correctly without, then the five missing shapes plus the two A1 consumers
already ported but crippled (the knob's needle, the icon glyphs).

## Requirements

| # | Requirement | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | A piece node can carry an SVG path and a rotation: `path.d` in % of the piece box and `rotate` in degrees about the centre, through the document validator, the migration and `render.ts`. Today neither field exists anywhere in `src/os/cover/`. | this task | `bun run typecheck`; `verify:cover` `port-node-path`, `port-node-rotate`; viewed `artifacts/evidence/port-node.png` |
| 2 | One atoms module every painter uses: `inset(size) = max(24, 0.75 × size)`, stroke width as a % of the piece's short side, type size derived from the box — replacing the per-piece pixel numbers. | this task | `verify:cover` `port-inset` at three box sizes; `port-stroke-pct`; viewed `artifacts/evidence/port-atoms.png` |
| 3 | `circle` — library entry, painter, its own Edit-tab fields. | this task | `verify:cover` `port-circle`; viewed `artifacts/evidence/port-circle.png` |
| 4 | `line` — library entry, painter, fields for cap and angle. | this task | `verify:cover` `port-line`; viewed `artifacts/evidence/port-line.png` |
| 5 | `polygon` — library entry, painter, fields for sides and star, sized from the box. | this task | `verify:cover` `port-polygon`; viewed `artifacts/evidence/port-polygon.png` |
| 6 | `blob` — library entry, painter; one smooth path, not a rounded rect. | this task | `verify:cover` `port-blob`; viewed `artifacts/evidence/port-blob.png` |
| 7 | `path` — library entry, painter; the piece's own `d`, scaled to the box (needs row 1). | this task | `verify:cover` `port-path`; viewed `artifacts/evidence/port-path.png` |
| 8 | `icon` — library entry, painter; a small glyph set drawn as paths at the box size (needs row 1). | this task | `verify:cover` `port-icon`; viewed `artifacts/evidence/port-icon.png` |
| 9 | `knob` gains its needle and moves its readout to `rad × 0.46`; `clock` gains a library entry so the one painter that exists without one becomes addable. | this task | `verify:cover` `port-knob`, `port-clock`; viewed `artifacts/evidence/port-knob.png` |
| 10 | Every new piece round-trips its props through `setBlockProp` and survives save/reload; no new type paints as the quiet tile. | this task | `verify:cover` per-piece prop cases; the face fixture built from the new pieces survives reload |
| 11 | `docs/agents/cover-build-order.md` re-counted: library 18 → 24 entries, quiet tile 19 → 12, the `library` / `painter` / `props` columns and the totals block updated. | this task | the file's totals line; `verify:plan` still green |
| 12 | The whole change passes the project gates and the diff is read file by file. | this task | `bun run verify:gates` in the background with its log, exit status shown; `git status --porcelain` names only the files this stage touches |

## Order (the dependency order, not the brief's test order)

1. **W1** rows 1–2. Nothing can be drawn correctly without them: `circle` and `line` are paths, `polygon` and
   `blob` are paths, and `icon` is a glyph set of paths.
2. **W2** rows 3–7, then 8–9. Shapes first because they are pure geometry; the icon and the knob last because
   they need the atom sizes to look right.
3. Row 10 after each piece, not at the end — a piece whose props do not round-trip is not shipped.
4. Rows 11–12 once.

## Done when

A face built only from the library, at 948 × 1048, reads as the prototype's face rather than a diagram of it, and
rows 1–9 each have a screenshot I have actually looked at. The quiet tile count in `cover-build-order.md` matches
the library.

## Not in this stage

- **W3–W6** of the port: pagedots, seven, marquee, pixel, sprite, dotgrid, stripes, and the six holders. Each
  wave gets its own plan, holders last.
- **A3** (driving every piece's Edit-tab form from the library's field list, so the four entries that still show
  only generic rows get their own controls). Every piece in this stage ships with its own fields, so the pass is
  separable and can wait.
- **Stage 6** (device, release, publish) — blocked here: no phone attached.
- Anything on the web launcher, the theme system or Studio that this stage does not need.

## Risks and how they are handled

- **Chromium in this workspace.** The screenshots come from the browser harness, which needs
  `scripts/prepare-browser-runtime.sh`. If it cannot run here, rows 3–9 report the gate result and say the
  screenshot was not captured; the stage is not called done.
- **The node change touches persisted documents.** `path` and `rotate` are additive and optional, and the
  validator must refuse a malformed `d` rather than paint nothing, so a stored face from an older build still
  loads unchanged.
- **Screenshots are evidence, not decoration.** A green node-tree check is not evidence that a piece looks right
  (`CONSTRAINTS.md`).

## Staging

If this is too much for one turn, the natural cut is **W1 only** (rows 1–2, plus `circle` and `line` to prove the
vocabulary), and the rest becomes `later — "<your words>"` in `plans/PLAN.md`. Nothing here starts until the
plan is written into `plans/PLAN.md` and you have seen it.
