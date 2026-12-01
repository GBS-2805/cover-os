# Mockup parity

## Production contract

The reference reads the same device contract as production:

```ts
export const DEVICE = {
  cover: { width: 948, height: 1048, ... },
  main: { width: 948, height: 2106, ... }, // physical 1080 × 2400
}
```

- `src/os/types.ts` is the geometry source of truth.
- `src/os/OsRoot.tsx` selects the surface from `?surface=main`; default is the
  cover.
- The cover is an exact 948 × 1048 design grid.
- The inner is a 948 × 2106 design canvas on a 1080 × 2400 physical panel. The
  948 px design width is intentional; do not substitute the physical width for
  the CSS canvas.
- Production fits the inner height to the live window. The reference fixes the
  canvas at 2106 px so the full panel can be reviewed in one frame. This is the
  one deliberate presentation difference, and it is disclosed in the UI.

## Shared visual language

| Area | Parity |
| --- | --- |
| Cover composition | Masthead, live weather card, three built-in apps, dock |
| Inner composition | Same surfaces at inner scale; masthead and weather pinned to the top, app grid lower, dock at the bottom |
| Lock | Large clock, native notification empty state |
| Shade | Real preview controls plus labelled native-only system state |
| Typography | Fraunces, Instrument Serif, Newsreader, Bricolage Grotesque, Space Grotesk, Geist, IBM Plex Mono |
| Palette | Cobalt, Vermilion, Juniper, Ochre, Iris, Ink; dark/light mode |
| Materials | 9 patterns, 7 motifs, 5 typefaces, 6 palettes, 5 guide add-ons |
| Motion | Calm, Quick, Editorial; reduced-motion guard |

The shell (topbar, rail, layer tree, canvas, filmstrip, inspector, library,
handoff and presentation) is mockup-only. It is not part of the production; it
exists to inspect and hand off the real surfaces.

## Behaviour mapping

| Reference action | Production equivalent |
| --- | --- |
| Surface switch (Cover / Inner) | `surfaceFromUrl()` / cover vs main shell |
| Screen switch (Home / Lock / Shade) | Lock, Home and panel layers |
| Accent, dark/light, composition | Theme and composition tokens |
| Typography controls | Display/UI font tokens, size, tracking |
| Pattern/motif | Wallpaper treatments |
| App grid | Home tile grid, three built-in apps in this reference |
| Weather place | Live weather data adapter, not a static widget |
| Save | Local design state; production persists through its own store |
| Handoff JSON/CSS | Design tokens and provenance for implementation |

## Known gaps

- The reference has three built-in apps (Weather, Clock, Notes). It does not
  claim the full installed-app catalog.
- Notifications, media, quick settings and system toggles stay native-only.
- The cover is not rotated or given a fake hinge; it is shown as the real
  rectangular FlexWindow grid.
- No production source is modified by this prompt. The port is Prompt 2.
- Browser testing cannot replace a native device check for the actual cover
  cutout, hinge or system surfaces.

## How to re-check

```bash
node scripts/build-mockup.mjs
node scripts/verify-mockup.mjs
```

Then open `mockups/studio-revamp/dist/mockup/index.html` through the preview
server and measure the rendered artboard:

- cover `948 × 1048` (ratio `0.9046`)
- inner `948 × 2106` (ratio `0.4501`, matching `1080 / 2400`)
