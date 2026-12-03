# Task: 2026-12-03-cover-layout-followups

Request: "The camera circles were traced by eye — confirm them against the second sheet, or take exact numbers from me, and fix the constants and gate if they're off. Also decide the dock: the sheet says y 820 but the code draws 826."

Restated: the two lens circles in `CAMERA` are a trace, not a measurement, so they need either a real confirmation against the second sheet or your numbers; the dock's top edge is the sheet's `y 820` against the code's `y 826`, and that one is a decision to make and land.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "confirm them against the second sheet, or take exact numbers from me, and fix the constants and gate if they're off" | failed | the sheet labels the keep-out box (`x > 500, y > 815`) and the grid, not the circles, and the pasted image is not a file this session can measure — so `(648, 898)` / `(810, 898)` at radius 60 stay an unconfirmed trace until you send the numbers |
| 2 | "decide the dock: the sheet says y 820 but the code draws 826" | this task | `DOCK.y` moved to the sheet's 820 (box `y 820–1002`, 46 px band), with `bun run verify:cover`, `bun run typecheck` and `bun run verify:gates` after the edit |

## Notes

- The dock follows the sheet rather than the prototype's 826: the sheet is the newest layout reference, it prints `DOCK x36 y820 446x182`, and the 6 px move keeps every slot, the panel's bottom-anchored growth and the `Edit cover` control working.
- The camera row is open, not silently accepted: the traced pair is what the face paints today, and the gate pins it so a later correction is a visible edit rather than drift.
