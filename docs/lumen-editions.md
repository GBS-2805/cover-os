# Lumen Editions

Editions is the **default launcher**. With no query flag, `OsRoot` mounts the editorial Folio Home: paper and ink, a composed hero, monochrome specimen app tiles and the Folio lock surface. `?legacy=1` is the explicit fallback to the pre-Editions Home, Looks, wallpaper and boot path; it is never the default. In a native build, **Settings → Diagnostics & platform → Lumen Editions** returns from the legacy Settings view to the editorial Home.

## The six editions

| Edition | Mode | Display / sans | Pattern | Character |
| --- | --- | --- | --- | --- |
| **Nocturne** | dark | Instrument Serif / Space Grotesk | Loom | Graphite, ivory and muted brass; an editorial cover for the evening |
| **Folio** (default) | light | Fraunces / Space Grotesk | Strata | Handoff paper `#f2efe6`, ink, signal orange and cobalt; a working page that launches apps |
| **Signal** | dark | Space Grotesk / Space Grotesk | Field | Black field, lime signal and tight geometry; built for the glance |
| **Terracotta** | light | Fraunces / Space Grotesk | Ripple | Clay, chalk and a slow ring; warm without becoming soft |
| **Tidal** | dark | Instrument Serif / Space Grotesk | Current | Deep water, pale copper and a moving line; quietly technical |
| **Bloom** | dark | Instrument Serif / Space Grotesk | Flora | Plum, rose and a seeded flower; one expressive edition, not the default |

An edition is a complete art direction: palette, type pairing, icon treatment, label case, radius, density, hero composition, pattern and seed. It is not a colour swap. The cover and inner display share the edition but keep their own geometry.

## Pattern system

Twelve original recipes ship: **Field, Drift, Loom, Interference, Mycelium, Ripple, Quadrant, Orbit, Strata, Coil, Current, Flora**. Each is a pure SVG builder driven by one integer seed and one 0–100 Evolve dial. The dial changes the composition, not merely its opacity. No `Math.random`, no timers, no remote images and no arbitrary path data are accepted at render time.

The recipes are separated into grid, flow, distortion, radial, isometric, organic and physics families. A pattern must read at wallpaper scale behind text, keep a calm centre or edge for the clock and app grid, and survive both the 948 × 1048 cover and the taller inner canvas with `preserveAspectRatio="xMidYMid slice"`.

### Reference study, not a copy

Book of Shapes was studied as a *compositional reference*: modular cells, seeded variation, restraint to one or two graphic ideas, and the way a static frame can feel authored rather than randomly generated. The implementation here is original. No Book of Shapes source, node graph, pattern pack, artwork, names or exact compositions are bundled, and the app makes no request to it. Its value was in the questions it prompted — how much structure a field needs, where repetition becomes rhythm, and when a pattern should stop.

The pattern gate (`bun run verify:revamp`) renders every recipe at both ends of the Evolve range, checks determinism, checks for at least twelve glyphs, and rejects `<script>`, event handlers, `href`, `xlink`, `foreignObject` and `url(...)` in the output.

## Guest artwork

The launch guest slot is one fixed public-domain print: **The Great Wave off Kanagawa**, Katsushika Hokusai. It is bundled from the local asset shelf as `wall-great-wave`; the UI names the artist, the licence and the fact that the print is fixed and not editable or exportable. No Book of Shapes artwork is used.

The data model keeps a second, hidden "pending" entry to document the future slot without making a permission claim. Only entries marked `approved` **and** carrying an asset id are visible. A new guest artwork requires an explicit credit, licence and local shelf asset before it can join the set.

## State and security boundaries

- State lives under `lumen.editorial.edition.v1` and `lumen.editorial.wallpaper.v1`. The editorial surface does not call `setTheme`, does not write the legacy theme store and does not migrate existing settings.
- Patterns are static React SVG. The only inputs are the curated pattern id, a bounded integer seed, a 0–100 evolve value and a palette from the edition document. There is no `dangerouslySetInnerHTML`, `eval` or remote URL in the editorial source.
- Theme packs now reject oversized files, excessive nesting, more than 4,000 keys, strings over 4.6 MB and the keys `__proto__`, `prototype` or `constructor` before validation.
- The theme document accepts only bundled font families and wallpaper ids. Custom wallpaper must be a PNG, JPEG or WebP data URL under 4.5 MB; SVG and arbitrary ids are rejected.
- Wallpaper files are capped at 12 MB and 40 megapixels. SVG uploads are refused by type and extension before decoding.

## Verification

```sh
bun run typecheck
bun run verify:revamp
bun run verify:theme
bun run verify:design
```

`verify:revamp` covers the Folio default, the composed empty-data hero, the themed native icon frame, the editorial lock, all six editions, all twelve patterns, the guest credit and the absence of remote or active SVG content. It is part of the fast `verify:gates` suite.

## Review path

1. Open the launcher with no query flag (the browser harness uses `?app=1&surface=cover`); `?app=1&lock=1&surface=cover` opens the editorial lock.
2. **Folio** is selected on first run. Open **Looks** from the masthead to scroll all six editions and the guest print.
3. Open **Studio** for the one-dial Evolve control, the twelve pattern thumbnails, seed, display face, accent, icons, density and radius. **Use this edition** returns Home with a saved confirmation.
4. Use the inner surface (`surface=main`) to check the taller grid and the 20-app page.
5. Use `?legacy=1` only when you need to inspect the old launcher; **Credits → Open legacy launcher** is the explicit fallback from Studio.

## Deliberate limits

- Folio is the product default, not a second optional theme. An edition still does not touch saved presets, Studio documents or the legacy Settings payload.
- The guest print is one fixed image; there is no guest marketplace, upload or external artwork permission flow.
- Patterns are deterministic recipes, not a general node editor. The curated recipes and bounded dial are the product.
- The legacy launcher remains in the tree as a rollback path (`?legacy=1`), not as a competing default.
