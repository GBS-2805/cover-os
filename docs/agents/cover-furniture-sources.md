# Cover furniture — where to take it from

The vetted list of GitHub projects whose shapes, patterns, fills and motion are worth pulling into the cover
face, each with its licence, what actually transfers to a `RenderNode` tree, and what it costs. Read it with
`cover-build-order.md` (which stage owns the piece) and `cover-os.md` (why the face exists).

"Furniture" here means the visual stock the face is built from — shapes, fills, patterns, physics and chrome —
not app furniture such as launchers or settings.

## The rule that decides everything

The face is a `RenderNode` tree painted by `layout/DocumentSurface`: `shape` kinds `rule | rect | dot | badge |
ring | dots | triangle`, a `clipPath` for the triangle, `background-image` (linear, radial and conic gradients,
`data:` SVG), `box-shadow` and `mask-image` — plus one `raster` node, a canvas running a shader. There is no
`<div>` (Astryx forbids it in Astryx app UI) and no second painter: a shader rides the same tree as a node, so
the face still composes, gates and renders to static markup. The bounds are in *the raster stage* below.

So every source below is taken one of three ways, and naming which is most of the work:

- **Bake** — run it once when the piece is added, keep the numbers (a path, dot positions, a matrix), paint
  them with the nodes that already exist. Deterministic and testable; the best fit.
- **Recipe** — re-express the formula as CSS or an inline `data:` SVG. Cheap, animates on the compositor.
- **Raster** — a shader on a canvas, through the `raster` node. The expensive one, so it is rationed: one
  raster per surface, a capped backing store, one frame and stop under `prefers-reduced-motion`, the seeded
  still as the fallback, a pixel read-back the harness can assert, and a frame-time number recorded with each
  run. Used where neither bake nor recipe can reach (metaballs, peel, a drifting shader field); never the first
  answer for a pattern a gradient can draw.

Three questions before taking anything: is the licence usable, is it a *look* rather than a *component*, and
does it need a node kind we do not have.

## The raster stage (added 30 November 2026)

`RenderNode` carries `{ kind: 'raster'; rect; shader; params; still }`, painted by `ShaderSurface` from
`paintNode`. States, in `data-shader-state`: `init`, `running`, `still` (one frame drawn, motion off),
`fallback` (no WebGL2 — the still paints), `lost` (the context was dropped; it is restored, not abandoned),
`failed` (a program that will not compile — the still paints).

- The loop pauses when the tab is hidden or the canvas leaves the viewport, and the context is released on
  unmount, because Android WebView drops GL contexts under memory pressure more often than a program fails.
- `webglcontextlost` is `preventDefault`ed and the component waits for `webglcontextrestored` to recompile;
  the still holds the look in between, so a lost context is a state, not a blank face.
- The read-back is `gl.readPixels` inside the frame callback (no `preserveDrawingBuffer`, which costs frame
  time) and lands as `data-shader-frame="<count>:<checksum>"`, so a gate can tell two frames apart.
- The still is seeded and deterministic — the same `seed` and the same grain mapping as the shader — so the
  pixel harness pins it like any other fill. A shader and its still share rules, not pixels.

## 1. Shapes and paths (stage 1, the shape wave)

| Source | Licence | What to take | Lands as |
| --- | --- | --- | --- |
| `rough-stuff/rough` ([github](https://github.com/rough-stuff/rough)) | MIT, <9 kB | The double-stroke jitter, not the library: each segment drawn twice with seeded offsets and a small bow. Becomes a `sketch` flag on line, polygon, circle and the ring. | `path` / `polygon`, once stage 1 adds them; ~60 lines of seeded jitter, no dependency |
| `simplex-noise` ([github](https://github.com/jasnell/simplex-noise.js)) | MIT | The field, not the package: an inline hash-based value noise is ~30 lines and the repo already leans on `feTurbulence`. Drives blob outlines, heat-map cell jitter, dot-grid density. | recipe, any painter |
| Blob, no library at all | — | A rect whose corner is the percentage pair `42% 58% 63% 37% / 47% 38% 62% 53%`, with a rotated copy behind it. Highest look-per-line item on this page. | one field: `radius` has to accept the `a b c d / e f g h` form (no new node kind) |
| `lucide` ([github](https://github.com/lucide-icons/lucide)) | ISC, already installed as `lucide-react` 1.60 | Icon path data for prototype block #28 `icon`, which still paints nothing. A curated set of ~24 names as inline `<svg>` data URIs in a `background-image`, in the piece's ink. | existing `shape` and `image` machinery |
| `qrohlf/trianglify` ([github](https://github.com/qrohlf/trianglify)) | **GPL-3.0** | The look only. A triangle field is a seeded Delaunay over a palette, ~80 lines, if it is ever wanted. | **reference only — do not copy the generator** |
| `zdog` ([github](https://github.com/metafizzy/zdog)) | MIT | Pseudo-3D shapes, but canvas-only. | **skip** — the raster node runs a shader, not a 3D scene |

Bencho's `blocks/particles` also contributes a shape tool: `homes()` samples N points evenly over the *inside*
of a shape on a hex grid (area over N, then trimmed to exactly N). It is why the swarm reads as a made thing.
Take the sampler with the physics, wave 4.

## 2. Fills and patterns (stage 2 has the fills; these are the textures)

| Source | Licence | What to take | Lands as |
| --- | --- | --- | --- |
| `paper-design/shaders` ([github](https://github.com/paper-design/shaders)) | Apache-2.0 | The look-book: Mesh Gradient, Grain Gradient, Dot Orbit, Dot Grid, Halftone Dots, Image Dithering, Fluted Glass, Neuro Noise, Smoke Ring. Most are GLSL and stay out. Three are pattern maths: a **fixed-cell halftone** is `radial-gradient(circle, ink 0 1.2px, transparent 1.3px) 0 0 / 8px 8px`; **dot grid / dot orbit** are the same tile at two sizes and an offset; **duotone** is the existing turbulence under `mix-blend-mode`. | a `pattern` fill kind built from `background-image`; their GLSL is a look-book, not a port — a shader only lands through the raster node, one at a time |
| `sahilsaini5/ditherwave` ([github](https://github.com/sahilsaini5/ditherwave)) | MIT | The three Bayer matrices (2×2, 4×4, 8×8). Ordered dithering is per-pixel, which CSS cannot do: bake a dithered tile as a `data:` PNG and mask a gradient with it (the cheap answer), or paint it in a raster node. | bake, not recipe |
| `Eoic/ASCIIGround` ([github](https://github.com/Eoic/ASCIIGround)) | MIT | The character ramp `' .:-=+*#'` over a noise field. The repo has a digits-only dot matrix, so this is a new text painter rather than a port. | later — the ramp transfers as data, not code |
| `Astrobubu/dithering-shader` ([github](https://github.com/Astrobubu/dithering-shader)) | MIT | Look-book only: 20 procedural sources, of which metaballs and cells are the two that reproduce as stacked radial gradients. | reference |

## 3. Physics — the question, answered

Yes, the physics can be taken from Bencho: the maths, not the component. The free blocks are MIT and the
physics is one inlined helper. Read at `blocks/particles/Particles.tsx` (MIT), it is this, in full:

- **Integrator** — semi-implicit Euler: `vx = (vx + (home.x - x) * 0.05 * dt) * 0.84 ** dt`, then `x += vx * dt`.
- **Frame-rate independence** — `dt` is in sixtieths of a second, clamped to 2.5, and the damping is *raised*
  to `dt` rather than multiplied by it, so a dropped frame decays the same energy as the two it replaced.
- **Pointer force** — radial, `(1 - d / reach) ** 2 * strength`, plus a one-shot shockwave `(1 - d / 200) * 30 *
  scale` on press.
- **Settling** — snaps to home and parks the loop when delta and velocity both fall under 0.05 and 0.02.
- **The tell** — a moving dot is drawn as an ellipse stretched along its velocity (`1 + speed * 0.12`, capped
  at 2.6). That one line is why a burst reads as a splash instead of a scatter.

That is about forty lines of real code, and it is the whole of Bencho's physics. Its drag blocks — `slingshot`,
the crumpled receipt — are the same spring with a different home and a different drawing rule.

**Where it can go here.** The painter is static data, so physics has exactly two homes:

1. **Bake a settled pose** — the good one. Run the integrator to rest at add time from a fixed seed: a pile of
   dots, a swarm ring, a crumple. The output is positions, which are `dots` nodes or a `path`. Deterministic,
   gated by `verify:cover` (same seed, same tree), zero runtime, and it survives save and reload.
2. **A motion, not geometry** — stage 4's motions are CSS on the piece wrapper (opacity and transform). A
   spring can drive `translate` or `scale` there, but the wrapper moves the whole piece and never the dots
   inside it. Per-dot motion needs a piece that owns a frame loop, so it waits rather than faking it.

**Not taken from Bencho**: `framer-motion` (already here as `motion` 14), the CSS classes, the 720-dot rAF
loop, and the `Path2D` shape sampling, which is canvas-only.

Other physics sources, and why they are not the pick:

| Source | Licence | Verdict |
| --- | --- | --- |
| `heyadam/sprung` ([github](https://github.com/heyadam/sprung)) | MIT, ~1 kB | Closed-form damped spring, exact at any timestep — the right maths for the Studio's own drag. **No dependency**: `motion` already ships springs and the face never animates geometry. |
| `skevy/wobble` ([github](https://github.com/skevy/wobble)) | MIT, 1.7 kB | Same maths, older. Read it for the closed-form solver, take neither package. |
| `matter-js` ([github](https://github.com/liabru/matter-js)) | MIT | Real rigid-body collisions. Nothing on the face collides; a ~90 kB engine to place dots is the wrong trade. **Skip** unless a mini-game surface is asked for. |
| `akihiko47/Verlet-Physics-Engine` ([github](https://github.com/akihiko47/Verlet-Physics-Engine)) | MIT | Ropes and cloth. One useful bake: a drooping chain for the ruler or a banner. **Later, if asked.** |
| `tsparticles` ([github](https://github.com/tsparticles/tsparticles)) | MIT | Full particle system, canvas, heavy. **Skip** — the bake covers the look. |

## 4. Chrome and behaviour — the parts that are not pictures

Bencho's free blocks map one-to-one onto pieces the library already has. What transfers is behaviour, not code.

| Bencho block | Lumen piece | What to take |
| --- | --- | --- |
| Stacked bars | `stacked` | Shipped; the reference is already in `NOTICE.md`. |
| Arc ring / score gauge | `ring` / `knob` | The dial closing into a dot ring — shipped as `dotted`. |
| Context meter | `barmeter` | A field-of-dots mode beside the segmented bar. The `dots` node already exists. |
| Dot swarm / dot grid | `dotgrid` | Density driven by the noise field in §1. |
| Flap board | `seven` | Split-flap character entries: a new text painter, not a port. |
| Magnifying dock | the dock band | Icons swelling toward the pointer. Needs per-slot pointer geometry; the dock is CSS-only today. **Later.** |

The dock band and `EDIT COVER` chip ink against the face colour is a separate, already-recorded follow-up and
is not part of this list.

## 5. Licence notes

- **MIT / ISC** — take and adapt freely; keep the notice if a substantial portion of source is copied. Nothing
  on this page is copied as source: the transfers are formulas, matrices, a handful of numbers and one
  border-radius. `NOTICE.md` already credits Bencho for the heat map and stacked bars, and gains a row only if
  text or code is ever lifted.
- **Apache-2.0** (Paper Shaders) — a `NOTICE` entry and a copy of the licence are required if any shader source
  or substantial portion is reused. Parameter ideas and a CSS recipe are not a reuse of source.
- **GPL-3.0** (Trianglify) — reference only. Reading it for the idea of a triangle field is fine; copying the
  generator is not.

## Wave order

Keyed to the stages in `cover-build-order.md`:

- **W1 — shapes with no new node kind.** Blob via percentage corners, seeded jitter on the ring, noise-driven
  dot density. Three pieces, no dependency, each gated by a painter check.
- **W1b — stage 1's own list.** Circle, line, polygon, path; add `sketch` from Rough once `path` exists.
- **W2 — icon.** Curated Lucide set as inked data URIs, which closes prototype block #28.
- **W3 — pattern fills.** Halftone tile, dot-grid tile, ASCII ramp on the dot matrix. Each is one fill kind or
  one text painter, not a renderer.
- **W4 — baked physics.** Settled pile, swarm ring, crumple: one seeded integrator, one gate proving the same
  seed paints the same tree.

## Not on this list, on purpose

`matter-js` (nothing collides), `tsparticles`
(canvas), `framer-motion` (already have `motion`), Trianglify (GPL), and any `<div>` component library —
including Bencho's own blocks, which is why the heat map and stacked bars were written against the painter's
vocabulary instead.
