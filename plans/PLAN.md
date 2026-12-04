# Task: 2026-12-04-android-native-gate

Request: "Nothing in CI builds android-native yet, so it will rot. Add it to the verification pipeline the same way the JVM tests run, with JDK 21 and SDK 36.1, so a broken native build fails instead of going unnoticed."

Restated: give `android-native` a gate script of the same shape as `scripts/verify-jvm.mjs` (build + test, minimum counts enforced), register it as a unit of the fast tier so `bun run verify:gates` covers it locally, and run it in GitHub Actions on the toolchain that tree needs — JDK 21 and Android SDK 36.1 — so a break fails the pipeline rather than sitting in the tree.

Assumption (one line): the tier workflow only runs the release and faults tiers, so the gate also needs its own CI job; the existing JDK 17 / SDK 34 job is left alone because `android/` (AGP 8.5.2) builds on that toolchain.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Add it to the verification pipeline the same way the JVM tests run" | this task | `scripts/verify-android-native.mjs` builds + tests `android-native` and enforces minimum counts, registered as the `native-android-build` unit of the fast tier; `bun run verify:gates` reports 28/28 units |
| 2 | "with JDK 21 and SDK 36.1" | this task | the gate resolves a JDK 21 (refuses 17 with a named error), checks `platforms/android-36.1` and `build-tools/36.0.0`, and the new `android-native` CI job installs exactly those; gate log names `Java 21` and `android-36.1` |
| 3 | "so a broken native build fails instead of going unnoticed" | this task | `bun run verify:android-native` with a syntax error appended to `android-native/app/src/main/java/com/example/MainActivity.kt` → exit 1 with `:app:compileDebugKotlin FAILED` and "build or tests failed (exit 1)"; restored → exit 0, `OK: … passed 12 tests` |

## Steps

1. Write `scripts/verify-android-native.mjs` (JDK 21 + SDK 36.1 checks, debug keystore generation, `assembleDebug` + `testDebugUnitTest`, APK size and test-count assertions including the two cover/main switching tests) and the `verify:android-native` script.
2. Register the unit in `scripts/verify-all.mjs`, and exclude the tree's build caches from fault-tier shard copies.
3. Add the `android-native` job to `.github/workflows/verify-tiers.yml` with JDK 21, SDK 36.1 and the Gradle cache.
4. Update the counts that name the unit total (`AGENTS.md`, `CONSTRAINTS.md`) and the README verify list.
5. Verify: `bun run verify:android-native`, the injected-fault run, `bun run verify:plan`, and the full `bun run verify:gates`.

## Notes

- The gate generates `android-native/debug.keystore` when it is missing; the export signs its debug build from that file and it is gitignored, so CI has to mint it exactly as the README instructs.
- JDK 21 is not taken from `JAVA_HOME` blindly: the gate checks the major version, because a Gradle run under 17 fails with Robolectric's "requires Java 21" wall instead of a useful message.
