# Task: 2026-12-04-cover-home-exit

Request: "The cover lost its one-tap Home when the skin patch dropped the nav chips — Home is now only reachable through Set then Done. Give the cover a visible way back to Home without bringing the frosted chip row back, using the dock circles or the Apps Drawer, and add a Robolectric step that proves it."

Restated: add a labeled Home tile to the Apps Drawer's quick-action row (the drawer the cover's dock already opens by swipe), make that action navigate to Main Home, and add a Robolectric step that swipes the cover, taps Home in the drawer and lands on Main Home — with no frosted chip row returning and no change to the approved 4x2 dock.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Give the cover a visible way back to Home without bringing the frosted chip row back, using the dock circles or the Apps Drawer" | this task | `InstalledAppsDrawerSheet`'s quick row gains a labeled `Home` tile next to Cam/Me/Net/Torch/Set (tag `apps_drawer_home_btn`); `handleCoverQuickAction` maps `home` → `navigateTo(AppDestination.HOME)`; `grep cover_live_ nav chips` and `CoverLiveNavChip` find nothing, and `CoverGlassIconDock` still lists 8 circles in a 4x2 grid |
| 2 | "and add a Robolectric step that proves it" | this task | the cover test swipes `cover_swipe_surface`, asserts the drawer's `apps_drawer_close_btn`, taps `apps_drawer_home_btn`, and asserts Main Home's `home_dock_cover` before returning to Play — `bun run verify:android-native` passes 12 tests |

## Steps

1. Add `"Home" to FlipGlyph.HOME` at the head of the drawer's quick-shortcut row, tagged `apps_drawer_home_btn`.
2. Map `"home"` to `AppDestination.HOME` in `LauncherViewModel.handleCoverQuickAction` (the drawer already closes itself before dispatching).
3. Extend the cover escape test: swipe → drawer → Home tile → `home_dock_cover` → back to Play.
4. Verify: `bun run verify:android-native`, `bun run verify:plan`, then the full `bun run verify:gates`; commit and push.

## Notes

- Assumption recorded: the Apps Drawer is the sanctioned surface for this exit, so the patch's approved 4x2 dock geometry is untouched; a ninth dock circle would have forced a 3x3 grid I cannot view on a device here.
- Cost, stated plainly: this is swipe + tap, the same two gestures as Set → Done, but it is a labeled Home control the user can see, rather than a Settings screen they have to guess leads home.
