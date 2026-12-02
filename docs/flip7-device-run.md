# Flip 7 device run

This is how `artifacts/platform-report.json` gets real: the phone's own system
WebView evaluates every probe, and the report names the device, Android release
and WebView build it came from. Desktop Chromium is not device proof, and the
report is never hand-written — `bun run device:probe` is the only writer.

`bun run verify:platform:device` exits 1 without this file, so a release that
claims device proof cannot pass on a machine that has never seen a Flip 7.

## Prerequisites

- Galaxy Z Flip 7 (any model whose `ro.product.model` identifies a Flip).
- USB-C data cable, or `adb connect <phone-ip>` from a machine on the same network.
- `adb` from Android platform-tools on `PATH`; `adb devices` must show one device
  in state `device` (not `unauthorized`).
- Repo checkout at the release commit, with `artifacts/LumenOS-1.12.0.apk` present.
- For the probe build only: JDK 17 and Android SDK 34 (`ANDROID_HOME`), which the
  Gradle wrapper uses.
- The phone's system WebView is up to date (Play Store → WebView).

## Rebuild and reinstall after changes

```sh
bun run release:full        # 16 gates, the 506-check browser suite, signed APK, audits, handoff bundle
# APK only, no gates: bun run apk
sha256sum artifacts/LumenOS-1.12.0.apk
adb devices
adb install -r artifacts/LumenOS-1.12.0.apk
adb shell am start -n os.lumen.cover/.MainActivity
```

`-r` keeps Lumen's settings. A signature mismatch ("App not installed") means the
APK came from another key; `adb uninstall os.lumen.cover` first, which discards
Lumen's settings only, never Smart Launcher's data. The debug probe build in
Part B replaces the release APK — reinstall the release build afterwards if the
phone should carry the shipping APK.

## Part A — release APK, behavioural pass

```sh
sha256sum artifacts/LumenOS-1.12.0.apk   # must print ba3f6812fd8f3244cea397c1fc7e4b73ba708633db382567a3b874338e3fa030
adb devices
adb install -r artifacts/LumenOS-1.12.0.apk
adb shell am start -n os.lumen.cover/.MainActivity
```

Exercise the release build and tick each item:

- [ ] Lumen becomes the Home app (Settings → Apps → Choose default apps → Home app).
- [ ] Closed cover: full-screen Lumen surface, readable at 948 × 1048, no One UI fallback.
- [ ] Open the phone: inner-screen Lumen home at the live height, no letterboxing.
- [ ] Fold and unfold while running: the surface rebuilds, settings do not leak between surfaces.
- [ ] Settings → **Cover surface** reports the platform signal that chose the surface.
- [ ] Real widget: bind one via `ACTION_APPWIDGET_BIND`, consent prompt appears, widget updates live.
- [ ] Settings → **Widget host diagnostics** shows bound provider, consent, size and reflow time.
- [ ] Import a Smart Launcher backup; icons, folders and grid survive a force-stop and relaunch.
- [ ] Wallpaper: pick one, set it on cover and inner separately; both persist after reboot.
- [ ] Notification access granted; shade lists real notifications; quick panel actions work.
- [ ] `adb logcat` shows no `LumenNative` / wallpaper bridge errors while doing the above.

## Part B — probe build (debuggable, so WebView DevTools is exposed)

The WebView only exposes DevTools when the app is debuggable, so the probe runs
against a debug build of the same code and the same system WebView. The
`supported` values describe the phone's WebView, not the signing key.

```sh
bun run build:native
(cd android && ./gradlew assembleDebug)
adb uninstall os.lumen.cover          # debug and release keys differ
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n os.lumen.cover/.MainActivity
```

Keep Lumen in the foreground; the probe attaches to its running WebView.

## Part C — probe and gate

Simpler path: in the installed release build, open **Settings → About → Platform check** and tap **Copy JSON**. It runs the same twelve probes in the phone’s own WebView and records the device, engine and capture time. Save the copied JSON as `artifacts/platform-report.json`, then run the gate. The debug-build probe below remains available when you want a report produced over DevTools instead.

```sh
bun run device:probe
bun run verify:platform:device
```

`device:probe` checks for one ready device, a running Lumen process, the
`webview_devtools_remote_<pid>` socket, and a page target, then evaluates the
same twelve probes the static gate declares. It writes:

```json
{
  "device": "<ro.product.model> (Android <release>)",
  "webview": "<package> <version>",
  "serial": "<adb serial>",
  "capturedAt": "<ISO-8601>",
  "features": { "css-variables": { "supported": true }, "...": { "supported": true } }
}
```

If a probe is unsupported, the report records `false`; the gate then requires
that face to have a declared fallback (they all do, listed in
`scripts/platform-features.mjs`).

## Part D — record and restore

- [x] Record `artifacts/platform-report.json` with the release it proves. Captured
      2026-11-11T01:40:23.778Z on `samsung SM-F766U (Android 17)`, Android WebView
      `156.0.8078.47`; all twelve probes report supported.
- [x] Paste the report's `device` / `webview` / `capturedAt` into the README and handoff page.
      The validated report ships in the handoff bundle.
- [ ] Reinstall the release build and confirm it still updates cleanly:

```sh
adb uninstall os.lumen.cover
adb install -r artifacts/LumenOS-1.12.0.apk
bun run verify:platform:device        # still 0, reading the recorded report
```

## Troubleshooting

- `need exactly one device`: unplug other phones or pass nothing — the probe
  deliberately refuses to guess between devices.
- `unauthorized`: accept the RSA prompt on the phone, then `adb kill-server && adb start-server`.
- `app is not running`: `adb shell am start -n os.lumen.cover/.MainActivity`.
- `no WebView devtools socket`: the installed build is not debuggable. Repeat
  Part B; the release APK never exposes DevTools.
- `the WebView exposes no page target`: Lumen is backgrounded or still loading;
  bring it to the front and retry.
- `could not read the system WebView package/version`: update Android System
  WebView, then `adb shell dumpsys webviewupdate`.
- Never edit the report by hand. If a probe fails, fix the app or the device and
  re-run; the gate checks the report against the twelve feature ids.

## 2026-11-11 — 1.7.6 partial pass

Reported by the owner on the SM-F766U (Android 17, WebView 156) after installing 1.7.6 over the
previous build.

| Check | Result |
| --- | --- |
| Install 1.7.6 over the existing build | pass |
| Set Lumen as Home and return to it | pass |
| Exercise the inner and cover surfaces | pass |
| Notification access, rows, dismiss and clear | pass |
| Media sessions and transport actions | pass |
| Wallpaper/permission flow | pass, within the Android 13+ restriction the app records |
| Fold diagnostics (display id, panel mode, derived state, rebuilds) | unknown, not run |
| AppWidgetHost bind/configure/resize/touch on device | unknown, not run |
| Manual 44 px / clipping audit at both geometries | unknown, not run |
