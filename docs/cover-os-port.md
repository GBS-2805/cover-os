# Cover OS — staging inventory and storage migration rule

Source: Google Drive folder `1sNl_uLjvJYFDwxd1LOTQkUvJ3ZVcZw0B` (read-only; nothing there was changed).
Staged copy: `_incoming/cover-os/index.html` (git-ignored), 282,463 B, 4,790 lines,
md5 `e54822fb6f3ea2f80a8496177b0ba310` — matches the md5 the handoff names, so the staged bytes
are the same file as `site/public/index.html`.

Decision on record: **Cover OS replaces the whole shell.** The prototype supplies the face, its
geometry, its editor chrome and its token vocabulary; this repo keeps supplying the state layer,
widgets, Studio and editions. Legacy stays reachable at `?legacy=1` while the port lands.

## Tokens

Real custom properties defined in `index.html` (the file declares 20 `--name:` matches; the rest
are inline `--p:`/`--hb:` progress and haircut values written from JS, not design tokens):

| Token | Value |
| --- | --- |
| `--ink` | `#0B0B0C` |
| `--ui` | `#EDEAE4` |
| `--orange` | `#FF5C30` |
| `--amber` | `#FFB59A` |
| `--mint` | `#6FD3A8` |
| `--mut` | `#9A968C` |
| `--mut2` | `#8A867C` |
| `--line` | `#232329` |
| `--line2` | `#2E2E36` |
| `--sheet` | `#101013` |
| `--bar` | `#111114` |
| `--sheet-h` | `330px` |

Face geometry lives in `src/os/cover/geometry.ts`; colours, radii, fonts and sizes in
`src/os/cover/tokens.ts`.

Colour frequency (unpromoted literals that should become tokens during the port):
`#ECEAE2` ×34, `#FF5C30` ×21, `#121212` ×15, `#2A2A31` ×9, `#FBF6F1` ×8, `#F1EAD9` ×8,
`#16161A` ×7, `#141418` ×7, `#F2EFE8` ×6, `#1F1B16` ×6, `#1E1E1E` ×6, `#FFFFFF` ×5,
`#101013` ×5, `#0B1A10` ×5.

Geometry constants (from source, not recall): `SHEET_PEEK = 70`, `DOCK_LEN = 4`, `SUB = 22`.
Face geometry, as `SCREENS.cover` declares it: canvas **948 × 1048**, corner radius 78; grid
**x 36, y 36, w 876, h 764**, 6 × 6, gap 14 — so a cell is **134⅓ × 115⅔**, and the handoff's
“134 × 116” is that rounded. Dock **x 36, y 826, w 460, h 144** (4 × 100 slots, 12 gaps, 12
padding). Widget window 352 × 389 dp, min height 339 dp. Touch floor 44 × 44, breakpoints
360 / 390, 40-block limit.

**The camera is circles, not a box.** The b87 prototype places two lenses at `(640, 918)` and
`(790, 918)`, radius 50. This repo now follows the newer 948 × 1048 layout sheet, which prints the
same `x > 500, y > 815` keep-out and draws the pair higher and larger — `(648, 898)` and
`(810, 898)`, radius 60, traced from that sheet because it labels the box and the grid but not the
circles. The `x > 500, y > 815` keep-out is the prototype's summary of them, and its source says so:
that box starts below the grid (which ends at y 800), so no grid-aligned block can reach it.
The test that actually runs before a block is placed is nearest-point distance to a lens
centre `< radius`.

Radii are currently nine values — literals `10px, 11px, 12px, 14px, 15px, 16px` plus computed
`${radius}`, `${radius.toFixed(1)}`, `${br.toFixed(1)}` and pill `(h / 2)`. Port target is the
handoff's four-step scale: **8 / 14 / 22 / 999**.

## Fonts

Both families come through custom properties, so there is no `@font-face` and no bundled webfont:

- `--sans: Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
- `--mono: "Space Mono", ui-monospace, SFMono-Regular, Menlo, monospace`

Both are used via `font-family: var(--sans)` / `var(--mono)` with no other literal families in the
file.

The port needs neither font file added. The bundle already loads Inter (`@fontsource-variable/inter`,
imported by `src/styles.css`) and a committed IBM Plex Mono (`src/assets/library/fonts/ibm-plex-mono.woff2`,
declared with `@font-face` in the same file), so the decision is:

- `--cover-sans` → `'Inter Variable'`, the prototype's own first choice;
- `--cover-mono` → `'IBM Plex Mono'`, the mono the app already ships, instead of Space Mono.

Space Mono is dropped rather than downloaded: it is not in the bundle, nothing else in the app uses it,
and adding it would be a new dependency to imitate a label face. Both stacks keep a system fallback,
and nothing is fetched at runtime. `COVER_FONTS` in `src/os/cover/tokens.ts` is the one place the two
families are named; `scripts/verify-cover.mjs` reads `src/styles.css` and the committed `.woff2` to
prove both are really there.

## Screens and panel ids

Entry points (handoff declares all three permanent): `/` editor, `/?sheet=1` asset sheet,
`/?audit=1` audit table with the generated build brief.

Editor panels are three functions plus the face: `layersPanel()`, `editPanel()`, `dockPanel()`.
Element ids present in the file: `app`, `canvas`, `guides`, `grab`, `sheet`, `sheet-head`,
`sheetBody`, `audit`, `hint`, `gridBtn`, `pxBtn`, `duo`, and the icon sprite ids
`i-back, i-check, i-control, i-data, i-display, i-holder, i-lock, i-patterns, i-pic, i-play,
i-redo, i-search, i-shapes, i-shuffle, i-stop, i-trash, i-type, i-undo`. Tabs are
Face · Layers · Edit · +. There is no Block tab.

## Migration rule — one source of truth

The prototype persists under **two** keys: `coveros.editor.v7` (the face document) and
`coveros-sheet-prefs` (sheet UI preferences). After the port, the repo store is the only thing any
code reads or writes.

1. **Authoritative key:** `lumen.cover.v1`, owned by the repo store module (`src/os/cover/storage.ts`).
   Every read and write in the app goes through that module; nothing else touches `localStorage`
   directly.
2. **Migration runs once, on first boot after the port:** if `lumen.cover.v1` is absent and
   `coveros.editor.v7` is present, read v7, map `layouts.cover` — the background colour, the piece
   array (draw order) and the dock row — into the repo document, validate the result, then write
   `lumen.cover.v1`. Fallbacks are the prototype's own: a background that is not a `#rrggbb` colour
   becomes `#121212`, a missing dock row becomes Ink's four slots, a longer row keeps its first four,
   and an unknown slot kind reads as an app.
3. **One-way:** the migration never writes, rewrites or deletes `coveros.editor.v7`. A user's v7
   document survives untouched so the prototype still opens with their work if they go back to it.
4. **Guard:** after a successful migration, record `lumen.cover.migratedFrom` with the source key, a
   timestamp, the block count and the source length. If the guard is present, v7 is never read
   again, even if it changes.
5. **Failure is not deletion:** if v7 fails validation, leave it alone, start with a fresh repo
   document, and surface the condition in the dev console. Losing the user's saved document is
   forbidden by the handoff and by this repo's rules.
6. **`coveros-sheet-prefs`** is UI-only. Map it into repo prefs during the same migration, then stop
   reading it; it is not authoritative for anything.
7. **Schema changes bump the repo key** (`v1` → `v2`) with a migration step, exactly as the
   prototype's own rule does. The prototype's key is never the migration target again.

Consequence: exactly one function in the codebase mentions `coveros.editor.v7`, and it runs at most
once per profile. There is no dual-read path and no write-back.

## Saved document, as captured

A headless Chromium run of the staged prototype (source md5 above, Chromium 158) wrote this shape via
its own `save()`; the verbatim value is the gate fixture in `src/os/cover/fixtures/v7.ts`:

```
{ v: 7, theme, layouts: { cover: { bg, pieces, dock }, main: { bg, pieces } },
  recent, grid, px, tune }
```

A piece is the fifteen fields `mk()` writes (`id, type, parent, order, col, row, w, h, props, style,
bind, rules, act, motion, hidden`). A dock slot is `{ name, kind, on }` with `kind` one of
`app · shortcut · toggle`. The export button writes a different, `v: 2` document; that is not the
migration source.

## Status

Staged, inventoried, and the storage migration landed: `lumen.cover.v1` holds the background, the blocks
and the dock row, and `scripts/verify-cover.mjs` (registered as `cover-port`) pins the geometry, the
tokens, the exact v7 nesting and the one-way migration.

P3 adds the face itself. `src/os/cover/Face.tsx` paints a migrated document on the 948 × 1048 canvas —
the background, one tile per block, the four-slot dock at y 826 and the two lenses — from
`geometry.ts` and the `--cover-*` tokens only; it is read-only, so there is no selection or drag chrome
yet. The repo document does not carry a block's `props`, so a block paints its type on the plain tile,
not its text or ring. The shell mounts the face for the cover surface when `lumen.compose.v1` is on or
the page is opened with `?compose=1`; the editorial default and `?legacy=1` are unchanged, and the
default flip belongs to the harness step (P5).
