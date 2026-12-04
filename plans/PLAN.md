# Task: 2026-12-04-cover-cleanup

Request: "Clean up what the skin patch left behind: remove the dead CoverLiveNavChip and the unused onBackToHome/onOpenEditor/onOpenSettings parameters in CoverScreen, and give the swipe-up Apps Drawer a route or tag the Robolectric test can drive so its assertion and the test name come back."

Restated: delete the composable and the three callbacks the Dec 4 skin patch orphaned in `CoverScreen.kt` (and their wiring in `FlipOsShell.kt`), give the swipe surface a stable tag, and restore the Apps Drawer assertion so the cover-escape test is named `…escaping to Home Apps Edit Settings` again.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "remove the dead CoverLiveNavChip" | this task | `grep CoverLiveNavChip android-native/app/src` finds nothing; `bun run verify:android-native` compiles and passes 12 tests |
| 2 | "and the unused onBackToHome/onOpenEditor/onOpenSettings parameters in CoverScreen" | this task | `CoverScreen` now takes `onOpenAppsDrawer`, `onNoteClick`, `onQuickAction` only, its single call site in `FlipOsShell.kt` drops the three lambdas, and the imports those left unused are gone |
| 3 | "give the swipe-up Apps Drawer a route or tag the Robolectric test can drive so its assertion and the test name come back" | this task | `COVER_SWIPE_SURFACE_TAG` (`cover_swipe_surface`) on the gesture surface; the test swipes that node, asserts `apps_drawer_close_btn`, and its name is `cover display auto opens full bleed Cover Play and allows escaping to Home Apps Edit Settings` — all 12 tests pass |

## Steps

1. Rewrite `CoverScreen.kt` without the chip composable and the three parameters, tagging the gesture surface.
2. Drop the three lambdas (and the two now-unused imports) from the `CoverScreen(...)` call in `FlipOsShell.kt`.
3. Restore the swipe-up → Apps Drawer steps in `ExampleRobolectricTest.kt` on the tagged node, under the frozen clock, and bring the Apps word back into the test name.
4. Verify: `bun run verify:android-native`, `bun run verify:plan`, then the full `bun run verify:gates`; commit and push.

## Notes

- The gesture works on the frozen test clock once the node carries a tag of its own: the earlier failure came from injecting a drag at the activity root, whose pending animation never settled. Tagging the surface and swiping it directly is what let the assertion come back.
- The remaining `onOpenEditor`/`onOpenSettings` lambdas in `FlipOsShell.kt` belong to `MainHomeScreen`, not the cover, and stay.
