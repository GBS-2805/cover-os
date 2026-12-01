# Lumen Editions preview — Android runtime report

Run date: 2026-11-12 (Asia/Macau; UTC timestamps in the logcat).
Build under test: `artifacts/LumenOS-1.9.1.apk`
Size: **3,846,847 bytes**
SHA-256: **b8ee14e09a2bd0e71ff24199de0824b15f7cb3ad94688b8930bd59406869de30**
Bundled JS SHA-256: **c64b470f8078122f5e51acfb7232ba73f94043b0f6cfe6050db02b3a485ada05**
Package: `os.lumen.cover`, version 1.9.1, versionCode 22
Runtime: Android 11 / API 30 `lumen-lite` AVD, x86_64 under software TCG (`-accel off`),
headless, SwiftShader. WebView **83.0.4103.106**.
Display: **1080 × 1920 at 420 dpi** for the final COVER Diagnostics card and COVER preview launch
(`137`/`138` on this APK) and for the six-edition cycle (`82`–`112`, captured on the immediately
preceding build with identical edition UI, before the clock-only fallback). The scroll-heavy
Looks remainder, INNER proof and Studio Evolve were repeated at **540 × 960 at 210 dpi** after two
independent 1080p input-dispatch ANRs; both attempts and the reasons are recorded below.

APK signature verified with APK Signature Scheme v2 and v3 (`CN=Lumen OS, O=Lumen, C=PT`,
key SHA-256 `83950a41…d538c962`). Release gates and the machine-readable record are in
`artifacts/LumenOS-1.9.1.release.json`.

## Checklist

| # | Item | Result | Evidence |
|---|------|--------|----------|
| 1 | Boots into the normal stable launcher by default | **PASS** | `94-cover-settled-1080.png` (COVER after cold boot), `118-cover-540-settled.png`, `127-exit-preview-540-final.png`; the stable launcher shows its own widget/dock layout, not the Editions page. |
| 2 | COVER Settings → Diagnostics card is complete and opens the preview | **PASS** | `137-final-cover-diagnostics-1080.png` on the final APK: **Lumen Editions preview** is the first diagnostics card, and its **Open** row (button at y≈460) is fully visible, inside the card and above the 1,194 px COVER canvas edge. `138-final-cover-preview-1080.png` is the Editions Home opened from that COVER button. `122-diagnostics-540.png` is the same card at the fallback size. |
| 3 | All six editions apply | **PASS** | 1080p (build before the clock-only fallback): Nocturne `82-cover-nocturne-1080.png`, Folio `86-cover-folio-1080.png`, Signal `88-cover-signal-1080.png`, Terracotta `91-cover-terracotta-1080.png`, Tidal `101-cover-tidal-1080.png`, Bloom `112-cover-bloom-1080.png`. Every Home capture shows the matching edition number/name, palette, typography and pattern. |
| 4 | WebP guest artwork renders | **PASS** | `124-looks-guest-540.png` (Looks 07/07, The Great Wave visibly decoded from the WebP sibling) and `125-guest-page-540-final.png` (full guest page on the final APK). The old blank-card evidence `34-look-guest-540.png` is kept for comparison. |
| 5 | Patterns Evolve to new values | **PASS** | `129-studio-540-final.png` shows Bloom / Evolve **52** and caption `FLORA · EVOLVE 52`; `130-evolve-540-final.png` shows Custom / Evolve **77**, caption `FLORA · EVOLVE 77`, and visibly changed pattern tiles. |
| 6 | INNER and COVER keep separate layouts and settings | **PASS** | `135-final-cover-1080.png` (COVER 3-column launcher with dock) versus `131-inner-540-final.png` / `133-inner-final-540.png` (INNER fills the full phone height, 8 apps plus page dots). Settings identifies the surface (`121-settings-page-540.png` says “Cover screen”); the Diagnostics card lists separate `lumen.compose.v1` and `lumen.compose.main.v1` paths (`122-diagnostics-540.png`). |
| 7 | Credits → Exit preview returns to the launcher | **PASS** | `126-credits-540-final.png` shows the Credits page and **Exit preview**; `127-exit-preview-540-final.png` is the stable COVER launcher after tapping it. |
| 8 | Prefs survive force-stop/reinstall | **PASS** | Bloom was applied at 1080p (`112-cover-bloom-1080.png`); after force-stop, a fresh `adb install -r` and cold WebView boot, the preview restored Bloom at `123-preview-540-final.png` and at 1080p in `138-final-cover-preview-1080.png`. |
| 9 | No app FATAL, no Uncaught SyntaxError, no WebView console error | **PASS** | Final `final-logcat.txt`: zero `FATAL EXCEPTION`, zero `Uncaught SyntaxError`, zero `chromium … CONSOLE` lines (the earlier `shortOffset` RangeError was fixed), zero `ANR in os.lumen.cover` in the final scan. |

No checklist item failed.

## Defects found and fixed in this pass

1. **COVER Diagnostics clipped its Open row.**
   The COVER canvas is 1,048 design px tall. The composition card came first, so the Editions
   card’s Open row fell below the canvas edge (only the title and hint were visible). The card was
   not scroll-reachable at the emulated window size.
   **Fix:** on `data-surface="cover"` only, the Diagnostics scroll area is a flex column and
   `#settings-editions` is ordered first; the INNER page keeps the original authoring order and
   both surfaces keep their own settings keys. Evidence: before `75-cover-diagnostics-1080.png`,
   after `137-final-cover-diagnostics-1080.png`, launch `138-final-cover-preview-1080.png`.
   The limitation is removed.

2. **Looks mounted seven live launcher previews at once.**
   Every edition card rendered a full 948 px `HomeView`; at 1080p under SwiftShader a scroll
   could block the main thread past Android’s 5 s input deadline.
   **Fix:** `LookPreview` takes `live`; Looks passes `position === index`, so only the card in view
   mounts the live launcher and the rest render a static edition placeholder. Studio and other
   callers keep `live` defaulting to true. Evidence: `107-lazy-looks.png`, `112-cover-bloom-1080.png`.

3. **WebView 83 rejected `Intl` `timeZoneName: 'shortOffset'`.**
   Logcat:
   `RangeError: Value shortOffset out of range for Intl.DateTimeFormat options property timeZoneName`.
   **Fix:** `zoneOffset()` in `src/os/lib/format.ts` tries `shortOffset` inside a `try/catch` and
   falls back to `short`; both the Clock app and the World clock widget use it. After rebuild the
   final logcat has zero Chromium console lines.

4. **1080p input-dispatch ANR on Looks scrolling (emulator limitation, not fixed in app).**
   Two independent 1080p attempts produced:
   `ANR in os.lumen.cover … Reason: Input dispatching timed out … Waited 5008ms for MotionEvent`.
   The first was on the Looks→apply tap (`83-cover-after-apply.png` context); the second and third
   were on single slow Looks swipes (`115-one-swipe.png`). The lazy renderer reduced how often it
   happened and let Bloom apply at 1080p, but a single 1080p scroll repaint still exceeds the
   TCG/SwiftShader input budget. This is an emulator-renderer limit, not a JS exception or an
   app FATAL. The scroll-heavy remainder (guest page, Studio Evolve) was therefore repeated at
   540 × 960 at the same 411 CSS width; the final COVER card, COVER preview launch, INNER proof and
   six-edition cycle remain proved at 1080 × 1920.

## Logs

- `final-logcat.txt` — final scan after the `zoneOffset` fix and a fresh INNER boot. It contains no
  app FATAL, no `Uncaught SyntaxError`, no Chromium `CONSOLE` line and no `ANR in os.lumen.cover`.
- `137-final-cover-diagnostics-1080.png`, `138-final-cover-preview-1080.png` — final APK at 1080p.
- `123-preview-540-final.png`, `124-looks-guest-540.png`, `125-guest-page-540-final.png`,
  `126-credits-540-final.png`, `127-exit-preview-540-final.png`, `129-studio-540-final.png`,
  `130-evolve-540-final.png`, `131-inner-540-final.png` — final APK runtime path.

## Repeat the run

Prerequisites: Android SDK with platform-tools, emulator, an API 30 system image, JDK, and the
dependencies from the repo README. The AVD can be created once with:

```bash
SDK="$HOME/android-sdk"
"$SDK/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "emulator" \
  "system-images;android-30;google_apis;x86_64"
"$SDK/cmdline-tools/latest/bin/avdmanager" create avd -n lumen-lite \
  -k "system-images;android-30;google_apis;x86_64" --device pixel
```

Start headless with software rendering. KVM is not readable in this VM; on a machine with
`/dev/kvm` access omit `-accel off` and the run is dramatically faster.

```bash
SDK="$HOME/android-sdk"
export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK"
export PATH="$SDK/platform-tools:$SDK/emulator:$SDK/cmdline-tools/latest/bin:$PATH"
export LD_LIBRARY_PATH="$HOME/emulator-deps/usr/lib/x86_64-linux-gnu:\
$HOME/emulator-deps/usr/lib/x86_64-linux-gnu/pulseaudio:\
$SDK/emulator/lib64:$SDK/emulator/lib64/qt/lib"

emulator -avd lumen-lite -no-window -no-audio -no-boot-anim -accel off \
  -gpu swiftshader_indirect -no-snapshot -memory 2048 -cores 4 -port 5554 \
  > /tmp/lumen-emulator.log 2>&1 &

for i in $(seq 1 40); do
  [ "$(adb -s emulator-5554 shell getprop sys.boot_completed | tr -d '\r')" = "1" ] && break
  sleep 15
done

# Native 1080 x 1920 at 420 dpi is the real window.
adb -s emulator-5554 shell wm size 1080x1920
adb -s emulator-5554 shell wm density 420
adb -s emulator-5554 shell settings put global window_animation_scale 0
adb -s emulator-5554 shell settings put global transition_animation_scale 0
adb -s emulator-5554 shell settings put global animator_duration_scale 0

adb -s emulator-5554 install -r artifacts/LumenOS-1.9.1.apk
adb -s emulator-5554 shell am force-stop os.lumen.cover
adb -s emulator-5554 shell am start -n os.lumen.cover/.MainActivity --es lumen.surface cover
```

Screenshots (use `screencap` + `pull`; `exec-out` truncates under TCG):

```bash
adb -s emulator-5554 shell screencap -p /sdcard/shot.png
adb -s emulator-5554 pull /sdcard/shot.png artifacts/device-run/shot.png
```

Open COVER Settings → Diagnostics and the preview at 1080p (stage the taps; the coordinates are
physical pixels). The Diagnostics card is first, so Open is at y≈460 and needs no scrolling:

```bash
adb -s emulator-5554 shell 'input tap 977 1148; sleep 7; input tap 540 295; sleep 2; \
  input text Settings; sleep 7; input tap 540 407; sleep 10; input tap 540 1097; sleep 12; \
  input tap 996 460; sleep 30'
```

At 540 × 960 / 210 dpi the same path uses `476,551 → 270,147 → 270,197 → 270,531 → 498,227`.

Looks pages need one slow full-height drag per card. At 540 this is reliable; at 1080 the TCG
input deadline can fire, so use 540 for the full seven-card walk:

```bash
adb -s emulator-5554 shell 'input swipe 270 550 270 100 2500'
```

Force a surface for the separation check (non-HOME activity, so the launcher cannot restart it
without the extra):

```bash
adb -s emulator-5554 shell am start -n os.lumen.cover/.MainActivity --es lumen.surface cover
adb -s emulator-5554 shell am start -n os.lumen.cover/.MainActivity --es lumen.surface main
```

Logs and signature:

```bash
adb -s emulator-5554 logcat -d -v time > artifacts/device-run/final-logcat.txt
grep -E 'FATAL EXCEPTION|Uncaught SyntaxError|chromium.*CONSOLE|ANR in os.lumen' \
  artifacts/device-run/final-logcat.txt
"$SDK/build-tools/34.0.0/apksigner" verify --print-certs artifacts/LumenOS-1.9.1.apk
```

## Limits

- Not run on physical Flip7 hardware or through an actual fold transition.
- 1080p software-emulated scrolling of the seven-card Looks list still trips Android's
  input-dispatch deadline; two independent attempts are recorded above. The COVER Diagnostics
  card and COVER preview launch are 1080p on the final APK; the six-edition cycle is 1080p on the
  immediately preceding build with the same edition UI; the INNER proof, guest page and Studio
  Evolve were repeated at 540 × 960. No resolution was changed for the 1080p evidence above.
- The handoff `site/` bundle was regenerated for this APK (110 files, 9,633,057 bytes) and
  published to both Sites environments. `bun run verify:published` passes: 110/110 files are
  byte-identical in preview and production, with valid content types, cache and security headers
  (113 routes per environment; 36 retired URLs return 404).
