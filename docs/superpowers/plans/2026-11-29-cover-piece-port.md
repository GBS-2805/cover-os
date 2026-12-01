# Porting the face's pieces from the prototype

The prototype at `_incoming/cover-os/index.html` is the newest expression of the brief ("where the two disagree,
follow the prototype and say so", `docs/agents/cover-os.md`). Its `pieceHTML` draws ~35 piece types from atoms the
port never took: one `inset(size) = max(24, 0.75 × size)` for every piece of type, strokes as a percentage of the
piece's own short side, type sized from the box, and anatomy per piece (a knob's needle and readout, a compass's
polygon needle and N/E/S/W, a ruler's `count + 1` ticks with major/minor ink, a gauge's sweep and readout).

The cover renderer (`src/os/cover/render.ts`) was written as a subset of that, with numbers chosen per piece rather
than derived. That is why the faces read as a wireframe: the same shape exists, but the parts that make it legible —
the inset, the quiet minor tick, the reading inside a dial — are missing or fixed in pixels.

| Piece | Prototype | This repo |
| --- | --- | --- |
| text / number | size 40 / 96, inset( size ), vaPad | ✔ same metrics |
| dot text | `inset(dp(20))` pad, 5 × 7 font | ✔ same font, 2 % pad |
| ring | SVG arc, stroke 4–24 % of the short side, round caps | conic gradient, thickness in px |
| bar | track + lit, thickness % of height, round caps | ✔ same |
| ruler | `count + 1` ticks, major full height in ink, minor half in 0.45, baseline | ✔ now ported |
| knob | 270° arc, ticks, needle, readout at `rad × 0.46` | ticks, dotted ring option, ✔ readout; no needle |
| compass | polygon needle rotated by transform, 12 ticks, N/E/S/W | ring + square needle, no letters |
| gauge | 180°/270° arc, 4 ticks, readout | not ported (ring is used) |
| stepper / chips | sizes from `r.h` | ✔ approximate |
| icon, polygon, blob, path, seven, marquee, pixel, sprite, dotgrid, stripes, line, circle | SVG glyphs and paths | not ported |

## Order

1. A node that can carry an SVG path or a rotation, so a needle, an icon glyph and a polygon can be drawn at all.
   Without it, compass, gauge, knob's needle and every icon piece stay approximations.
2. Port the pieces the brief's faces show first: ring (stroke %), gauge, compass, icon, then the decorative set.
3. Each piece: node geometry in the gate, one browser screenshot at cover size, and the build order updated.

Done when a face built from the library at phone size reads as the prototype's face, not as a diagram of it.
