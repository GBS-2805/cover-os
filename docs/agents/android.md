# Android work

Source: `AGENTS.md` commands table (2026-11-14 baseline) and `docs/flip7-device-run.md`.
When to read this: changing the Gradle project, running the phone, or checking device gates.

- Do not change the Android build without being asked; `android/` is otherwise read-only for app work.
- JVM tests: `bun run verify:jvm` — 28 tests across 5 classes; needs JDK 21 at `$HOME/jdk` and SDK 34
  at `$HOME/android-sdk`.
- Device platform gate: `bun run verify:platform:device` (requires an attached device).
- Device probe and the full phone run: `docs/flip7-device-run.md`.
- The app bundle is produced by `bun run apk` (`build:native` + `scripts/build-apk.sh`), not by hand.
