# android-native — native Lumen

The native Jetpack Compose build of Lumen for the Galaxy Z Flip 7, imported on 2026-12-04 from the
Google AI Studio export `flipos-dec-4-2026-9-34-08-am.zip` (version 7.0, versionCode 7). It is a second,
independent implementation: the web OS lives in `src/`, and `android/` is the thin WebView wrapper around
its native bundle.

- 51 Kotlin files, 18,210 lines, one module (`app`).
- `applicationId com.aistudio.flipos.xkqmzp`, minSdk 24, targetSdk 36, compileSdk 36.1, AGP 9.1.1, Kotlin 2.4.21.
- Different applicationId and signing key from `android/` (`os.lumen.cover`), so it installs alongside that
  APK and cannot update it.
- AI Studio's own trees (`public/assets/aistudio` screenshots, `.aistudio/` brain logs, `metadata.json`)
  were not imported; they are not source.

## Build

Needs JDK 21 and Android SDK platform 36.1 with build-tools 36.0.0. The export ships `gradlew` without its
executable bit and with no keystore, so a fresh checkout needs both fixed once:

```sh
chmod +x gradlew
keytool -genkeypair -keystore debug.keystore -storepass android -keypass android \
  -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=Android Debug,O=Android,C=US"
./gradlew :app:assembleDebug
```

The APK lands in `app/build/outputs/apk/debug/app-debug.apk`. Release builds read `KEYSTORE_PATH`,
`STORE_PASSWORD`, `KEY_PASSWORD` from the environment (`app/build.gradle.kts`); the AI Studio export's
`README.md` instruction to delete the release `signingConfig` line applies only when re-publishing this
package under your own upload key.

## Tests

```sh
./gradlew :app:testDebugUnitTest
```

12 tests: 11 Robolectric (fold postures, cover resolution, display configuration, manifest, boot receiver,
cover wake service) plus one unit test. They need JDK 21 — the suite is annotated `@Config(sdk = [36])` and
Robolectric refuses to create that sandbox under Java 17.

## Automatic screen adjustment

The shell decides per window which screen it is drawing, and the app switches between the 948 × 1048 cover
surface and the 21:9 main surface with no user setting:

| Piece | File | What it does |
| --- | --- | --- |
| Display spec | `app/src/main/java/com/example/system/DisplayScreenConfiguration.kt` | Resolves `DisplayLayoutSpec` / `NavHostRenderMode` (`COVER_948X1048_FULL_BLEED` vs `MAIN_21_9_DESKTOP`) from `smallestScreenWidthDp`, bounds, display id and fold posture |
| Fold posture | `app/src/main/java/com/example/system/FoldStateDetector.kt` | Classifies `FOLDED` / `HALF_OPEN_FLEX` / `UNFOLDED` from `DisplayManager` state and `TYPE_HINGE_ANGLE` at 15°/165° |
| Compose bridge | `app/src/main/java/com/example/system/FoldStateMonitor.kt` | Feeds `WindowManager` `FoldingFeature` and the display spec into Compose state |
| Window behaviour | `app/src/main/java/com/example/MainActivity.kt` | Full-bleed setup, immersive bars on the cover surface, wake-on-cover flags, configuration changes without recreation |
| Wake on fold | `app/src/main/java/com/example/system/CoverWakeService.kt`, `BootAndFoldReceiver.kt` | Foreground `specialUse` service and boot/fold receiver that open the cover surface when the phone folds |

Pinned by `Z Flip 7 cover resolution 1048x948 renders full-screen CoverScreen instead of capture frame`,
`DisplayScreenConfiguration class inspects smallestScreenWidthDp for Cover vs Main profiles`,
`fold state detector classifies Z Flip 7 postures accurately` and
`FoldStateMonitor updates Compose foldState from WindowManager FoldingFeature and DisplaySpec` in
`app/src/test/java/com/example/ExampleRobolectricTest.kt`.
