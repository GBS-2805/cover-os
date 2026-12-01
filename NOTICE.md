# Third-party notices

## Bencho — Heat map and Stacked bars, visual reference

Two cover pieces are inspired by **Bencho** (<https://bencho.dev>), by Lorenzo Cabra; its free blocks are
published under the [MIT License](https://github.com/cabralorenzo/bencho).

No code was copied. Bencho's blocks are React components built from `<div>`, `className` and imported
stylesheets, which this app's Astryx rules forbid and the cover face — a `RenderNode` tree painted by
`layout/DocumentSurface` — cannot host. What was taken is the idea of the two pieces and the temperature
ramp: `heatNode` and `stackNode` in `src/os/cover/render.ts`, `coverThermalStops`' five stops, and the
`heatmap` / `stacked` entries in `src/os/cover/library.ts`.


## Google Material Design 2 — motion

Adapted from **Google Material Design 2** (<https://m2.material.io>), published by
Google under the [Apache License, Version 2.0](https://www.apache.org/licenses/LICENSE-2.0).

What was adapted, and where:

- The standard (`0.4, 0, 0.2, 1`), deceleration (`0, 0, 0.2, 1`) and acceleration
  (`0.4, 0, 1, 1`) easing curves, and the short / medium / long duration scale
  (175 / 250 / 350 ms), in `src/os/contracts/documents.ts` (`MATERIAL_MOTION`) and
  `src/os/lib/motion.ts`.

## Google Material Design 3 — interaction states

Adapted from **Google Material Design 3** (<https://m3.material.io>), published by
Google under the [Apache License, Version 2.0](https://www.apache.org/licenses/LICENSE-2.0).

What was adapted, and where:

- The state-layer opacities — rest 0, hover 8%, focus 10%, pressed 10%, dragged
  16% — in `src/os/contracts/documents.ts` (`MATERIAL_STATE_LAYERS`), emitted as
  `--state-*` by `src/os/lib/motion.ts` and applied to existing press targets,
  keyboard focus and the recents drag interaction in `src/styles.css`.

## GitLab Pajamas — data visualisation and token tiers

Adapted from **Pajamas**, GitLab's design system (<https://design.gitlab.com>),
published under the [MIT License](https://gitlab.com/gitlab-org/gitlab-services/design.gitlab.com/-/blob/main/LICENSE)
(Copyright GitLab B.V.).

What was adapted, and where:

- The governance model for data visualisation colour — a separate palette from
  the UI palette, three sequence types (sequential, categorical, divergent),
  a 3:1 non-text contrast requirement against the surface, the `500` base step
  that works on both modes, hue-and-step alternation for categorical series,
  a bordered neutral centre for divergent series, and surface-coloured
  separators between adjacent marks — in `src/os/contracts/data-viz.ts` and
  `src/os/lib/charts.ts`.
- The three-tier token model (constant, semantic, contextual) with constants
  read-only, in `src/os/contracts/tokens.ts` and `src/os/lib/packs.ts`.

No palette values, component, stylesheet, icon or illustration is copied from
GitLab: the 55 palette steps are Lumen's own OKLCH ramps, generated for and
verified against Lumen's widget surfaces. The GitLab name, logo and Tanuki mark
are trademarks of GitLab B.V.; use of this guidance does not imply any
affiliation with, endorsement by or sponsorship from GitLab.

## Scope

No Material source code, component library, component stylesheet, ripple
implementation, icon set, font, design file or motion-physics/spring runtime is
distributed with this project. Only the numeric specifications above were
re-expressed as Lumen's own motion and colour-role tokens; Lumen's flat material
default, single accent and editorial composition rules are its own.

Material Design and Google are trademarks of Google LLC. Use of these
specifications does not imply any affiliation with, endorsement by or sponsorship
from Google.
