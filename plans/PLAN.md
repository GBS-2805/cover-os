# Task: 2026-12-04-skin-fix-merge

Request: "os in drive/ merged here has auto screen detection"

Restated: merge the newest OS artifact in Drive — `lumen-skin-fix-patch-dec-4.zip`, the Dec 4 skin-fix patch (8 Kotlin files, visual layer only) — onto `android-native`, and keep the OS's automatic screen detection intact: `system/DisplayScreenConfiguration.kt` and `system/FoldStateDetector.kt` stay as imported and their tests stay green.

Assumption (one line): "os in drive/" is that patch zip, "merged here" is the instruction to apply it, and "has auto screen detection" is the property that must survive the merge.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "os in drive/ merged here" | this task | the patch's 8 files placed over their paths in `android-native/app/src/main/java/com/example/` (FaceModels, DefaultLumenPresets, LumenShaders, LumenEditorInspectors, LauncherViewModel, LumenEditorScreen, LumenSettingsScreen, CoverScreen); `bun run verify:android-native` builds the 19.8 MB debug APK and passes 12 tests, with the four tests that drove the removed nav chips retargeted at the dock and Home tile |
| 2 | "has auto screen detection" | this task | `android-native/app/src/main/java/com/example/system/DisplayScreenConfiguration.kt` and `FoldStateDetector.kt` unmodified by the merge (`git diff --name-only` lists no `system/` file); the gate's required tests `Z Flip 7 cover resolution 1048x948 renders full-screen CoverScreen` and `DisplayScreenConfiguration class inspects smallestScreenWidthDp for Cover vs Main profiles` pass |

## Steps

1. Copy the patch over `android-native`, keeping the tree's other files untouched.
2. Verify: `bun run verify:android-native` (build + suite on JDK 21 / SDK 36.1), `git diff --name-only` to prove `system/` and the manifest are untouched, then the full `bun run verify:gates`.
3. Commit and push.

## Notes

- The patch's own `SKIN-FIXES-README.md` is a delivery note, not project documentation; its content is summarised in the commit message instead of leaving an orphan file in the tree.
- The patch adds `StyleFillMode.THERMAL` between `NOISE` and `DITHER` and recolours gradient/mesh/dither defaults; it states geometry, block registry and theme tokens are untouched, which the build and the cover-geometry tests confirm.
- The patch deletes the frosted Home/Apps/Edit/Set chips, which four Robolectric steps drove. The merge keeps that design and moves those steps onto the controls it kept: `cover_dock_*` tags on the dock icons (Tips opens the editor, Set opens settings) and Home's `home_dock_cover` tile. The Apps Drawer is now reachable only by the swipe-up gesture, which never settles the frozen test clock, so that step is dropped and the test is renamed to "…escaping to Home Edit Settings" instead of claiming coverage it no longer has.
