# Task: 2026-12-04-android-native-import

Request: "Bring the native Lumen sources into the repo as android-native, and the os has auto screen adjustment."

Restated: add the native Jetpack Compose Lumen project (the AI Studio export `flipos-dec-4-2026-9-34-08-am.zip`, 51 Kotlin files / 18,210 lines) to this repository under `android-native/`, with its Gradle build intact and its automatic cover-vs-main screen switching untouched, so the repo carries both the web OS and the native one.

Assumption (one line): "the os has auto screen adjustment" is a property of the native project I must preserve, not a new feature to build — the export already resolves cover (948 × 1048) vs main (21:9) from `smallestScreenWidthDp`, display id and fold posture.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Bring the native Lumen sources into the repo as android-native" | this task | `android-native/` carries `app/src/**` (51 `.kt`, 18,210 lines), `Gradle` files, wrapper and resources; AI Studio artefacts (`public/assets/aistudio`, `.aistudio/`, build output, keystores) excluded; `cd android-native && ./gradlew :app:assembleDebug` exits 0 with an APK at `app/build/outputs/apk/debug/` |
| 2 | "the os has auto screen adjustment" | this task | `system/DisplayScreenConfiguration.kt` + `system/FoldStateMonitor.kt` imported unchanged; `android-native` Robolectric suite passes 12/12 including `Z Flip 7 cover resolution 1048x948 renders full-screen CoverScreen instead of capture frame` and `DisplayScreenConfiguration class inspects smallestScreenWidthDp for Cover vs Main profiles` |

## Steps

1. Copy the project into `android-native/`, dropping the 19 MB AI Studio image dump, the `.aistudio/` brain logs, `app/build`, `.gradle`, and the throwaway debug keystore; restore the executable bit on `gradlew`.
2. Add `android-native/README.md`: what this tree is, that it is the native Compose implementation next to the WebView `android/` wrapper, how to build and test it, and where the automatic screen switching lives.
3. Extend `.gitignore` with this tree's build caches, keystores and local SDK paths.
4. Verify: `./gradlew :app:assembleDebug` and `:app:testDebugUnitTest` from `android-native/`, plus `bun run verify:plan` and the full `bun run verify:gates` for the web OS.

## Notes

- The zip is an AI Studio export: its `gradlew` arrives without the executable bit, it ships no keystore, and its Robolectric suite needs Java 21 (`@Config(sdk = [36])`), so those are documented in the README rather than silently patched.
- Nothing in `src/`, `android/` (the WebView wrapper) or the web build changes; this is an addition of a second, independent implementation.
