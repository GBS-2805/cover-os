# Task: 2026-12-03-cover-camera-cutout

Request: "check these two images, visually analyze them, these are the grid and layout order. camera cutout should match second one. its the most accurate rn"

Restated: the two reference sheets (948 × 1048 canvas template; 6 × 6 grid with the dock and camera keep-out) are the layout truth, and the cover face's camera cutout must take the second sheet's geometry — two lenses inside the printed `x > 500, y > 815` keep-out, traced from that sheet — instead of the older prototype pair the face paints today.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "check these two images, visually analyze them" | this task | both read at 948 × 1048; the second sheet's printed numbers (margin 36, gap 14, dock 446 × 182 at y 820, keep-out x 500 / y 815) compared against `geometry.ts` in the report |
| 2 | "these are the grid and layout order" | this task | `bun run verify:cover` pins grid 36 / 876 × 764 / 6 × 6 / gap 14 and the eight-slot 446 × 182 dock, which are the sheet's numbers |
| 3 | "camera cutout should match second one" | this task | `CAMERA.lenses` set to the sheet's circles and pinned by `bun run verify:cover`; face screenshot at 948 × 1048 viewed |

## Notes

- The sheet prints the keep-out box and the grid but not the lens centres or radii, so those two circles are traced from the image; the constants carry that provenance in `geometry.ts`.
- The dock stays at y 826 (bottom-anchored, 40 px band) while the sheet's label reads y 820. Moving it is a separate decision, not part of the cutout.
