# Task: 2026-12-03-cover-sheet-measurements

Request: "The camera circles were traced by eye — confirm them against the second sheet, or take exact numbers from me, and fix the constants and gate if they're off. Also decide the dock: the sheet says y 820 but the code draws 826." — then: "I dont have the camera numbers so just put it over your image and match it"

Restated: stop eyeballing the sheet. Measure the sheet's own 948 × 1048 render and its `cover_grid.json` source, land the measured lens circles and dock box in `geometry.ts`, and pin them in the gate.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "confirm them against the second sheet … and fix the constants and gate if they're off" | this task | measured from `cover_grid_1x.png` (Drive file `1LsgeXfwcKg4k6xRlToXK36CVAEN4mQLJ`, 948 × 1048): ring edges x 582–698 / 742–858, y 860–976 → centres `(640, 918)` / `(800, 918)`, outer radius 58.5; `bun run verify:cover` pins them |
| 2 | "decide the dock: the sheet says y 820 but the code draws 826" | this task | the sheet's own data says **826**: `cover_grid.json` dock `y 826` and the rendered panel measures 36–482 / 826–1008. My 820 came from misreading the label, so the dock is back at 826 with its 40 px band |
| 3 | "just put it over your image and match it" | this task | `artifacts/cover-overlay.png` — the sheet PNG blended 50/50 over the rendered face at 948 × 1048, viewed: grid lines, dock panel and both rings land on the rendered ones |

## Notes

- The sheet prints the keep-out box and the grid; the circles were only ever in the render, which is why the trace drifted 20 px. Measuring the PNG is the confirmation the user asked for.
- A radius of 58.5 is the sheet's measured outer edge (117 px across), not a rounded design token; the gate pins the half-pixel so a future edit cannot quietly round it.
- The sheet's printed dock label says `y820`, but its own drawing measures 36–482 / 826–1008 and `cover_grid.json` says 826. The label is the outlier, so the code keeps 826.
