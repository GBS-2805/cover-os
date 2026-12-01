# Task: 2026-12-01-jdk-and-emulator-audit-spike

Request: "install the best Ubuntu jdk available and run the app there to test it as the next audit spike, that way you can truly test touch, drag, mechanics, and data"

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "install the best Ubuntu jdk available" | this task | apt is blocked in this container (`sudo` refuses: no-new-privileges), so the JDK Ubuntu 24.04 packages (Temurin 21 LTS) is installed from Adoptium's tarball at `~/jdk`, the path `verify:jvm` and `release.sh` use; `java -version` |
| 2 | "run the app there" | this task | the native app is the `android/` Gradle module (WebView shell, compileSdk 34), so "there" is an Android emulator on this VM's KVM; `bun run verify:jvm`, `./gradlew assembleDebug`, `adb install`, `adb shell am start` and a screenshot of the running app |
| 3 | "truly test touch, drag, mechanics, and data" | this task | on the emulator: `adb shell input tap/swipe`, screenshots before and after, a force-stop and relaunch showing state survives (`artifacts/evidence/android-emulator-*.png` plus the findings written below) |
| 4 | keep the repo's gates green | this task | `bun run verify:gates` → `RESULT: 26/26 units passed` |

## Notes

- Nothing in the repo changes for the install: the JDK lives in the home directory, the emulator in `~/android-sdk`, and both are environment, not source.
- `docs/flip7-device-run.md` is the device process this spike stands in for; a successful emulator pass is not a Flip 7 pass and will be reported as such.
