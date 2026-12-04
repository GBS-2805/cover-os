# Lumen Cover

A native, installable **launcher for the Galaxy Z Flip7**, built as a real Android app. It ships two surfaces: a HOME activity for the inner display at 1080 × 2400, and the 948 × 1048 cover interface for the 4.1″ FlexWindow. Both are fed from live Android APIs: installed apps, battery, connectivity, Bluetooth, Do Not Disturb, notifications and media sessions. The shade keeps **Alerts**, **Media** and **Quick** as independent tabs, so a playing song never displaces notifications.

## Boot and customization

Lumen opens on **Home**, not on a design-system demo and not on Studio. The shipped browser build boots straight into the real launcher; the explicit lock-first demo path is `?lock=1`, and the native HOME intent uses `?app=1&native=1&surface=main&os=1&home=1`. Studio is a deliberate Advanced destination reached from **Customize → Advanced Studio** (or Settings → Appearance); `/studio` and `?studio=1` are explicit deep links to it, while no query still boots Home.

From Home, **Customize** offers four consumer choices — **Look**, **Wallpaper**, **Layout** and **Text size**. **Look** is a full-screen gallery of the eight complete presets (Mono, Abyss, Bloom, Ember, Paper, Terminal, Blue Marble, Terracotta), each with a real Home preview, name and description. Applying one is at most three taps from Home and returns to Home with a visible **Saved** message and **Undo**. The token editor, radius, tracking, spring, lint, region map and packs stay in Studio behind Advanced.

The consumer customization UI renders at real viewport CSS pixels (16 px body, labels at least 12 px, controls at least 44 × 44), not inside the scaled 948 px device. Studio owns the full 411 × 960 viewport at that size; its real-Home artboard remains a preview.

```sh
bun run verify:consumer
```

This builds the browser bundle and runs the 411 × 960 product proof: Home boot with zero taps and the content-first Today widget, the Android HOME URL, the four consumer sections at 16/12/44, eight Looks, a three-tap apply with Saved/Undo, and full-viewport Studio. It writes the eight evidence screenshots under `artifacts/evidence/product-*.png`.

It is **not** a ROM and does not replace One UI. Android and One UI keep running underneath; Lumen Cover is a normal app you install and open (or set as the HOME app). On a retail Flip7 the physical cover display is still owned by Samsung's FlexWindow, so a third-party APK cannot paint the closed-phone cover without Samsung's cover-screen permission/partner APIs. That limitation is unavoidable here and is stated in the app too.

## Two surfaces, two layouts

`MainScreenActivity` is the HOME activity (`CATEGORY_HOME`), so choosing Lumen as the Home app opens the full launcher on the inner display. `MainActivity` stays the cover app with its own launcher entry. Both host the same shell and bridge; only the `?surface=` parameter differs.

Which surface loads is decided by **the display the window is actually on**, not by its shape. `SurfaceResolver` asks `Activity.getDisplay()` (then `WindowManager.getDefaultDisplay()`) and `DisplayManager` for the display id, its physical mode/real size, rotation, refresh rate, flags and state. A display id other than the default panel means the FlexWindow; otherwise the panel's own long side decides (1048 px cover, 2400 px inner). The window aspect ratio is used only when the platform reports no usable display identity. Resolution runs on create, configuration change, resume, new intent, and every display-added/removed/changed event — a fold changes which display is active, so it is the fold-change trigger. When the answer differs, Lumen tears down and rebuilds the WebView and widget host with the matching `?surface=` and settings key; when it does not, nothing is recreated. A caller-forced `lumen.surface` extra still takes precedence. Settings → **Diagnostics & platform → Cover surface** shows the chosen surface, the driving signal, display id/name/mode/rotation/refresh/flags, the fold state and its source, the window metrics, the active display list, and how many times the resolver re-evaluated and rebuilt. The decision function, the fold rule (cover panel ⇒ folded, inner panel ⇒ unfolded) and the rebuild comparison are covered by 15 JVM tests that run in `bun run release`.

**Fold state.** The public folding API is Jetpack WindowManager, which this javac/AAPT build does not link, and `DeviceStateManager` is a `@SystemApi`. Lumen therefore states that the fold reading is *derived from the display the window occupies* (cover panel = folded, inner panel = unfolded) and labels that source in the diagnostic instead of presenting a value it never received. There is no invented fold-state class or reflection guess. The decision, the alternatives it rejected and what it costs are recorded in [the fold-state ADR](docs/adr/0001-fold-state-derived-from-occupied-display.md).

Each display persists its own settings: `lumen.settings.main.v1` for the inner screen and `lumen.settings.v1` for the cover. Apps, dock, folders, widgets, wallpaper, grid, hidden apps, drawer and lock widgets therefore edit one screen at a time, and Settings names the surface it is editing. A fresh inner screen lays every installed app across multiple pages and fills the dock as a starting point; the cover keeps its curated default. The main screen has its own lock surface (clock face, widget stack, notification previews), drawer, folder sheets and drag-to-reorder behaviour.

### Home label size and grid geometry

The inner launcher is a 948 px design canvas scaled to the phone's 411 × 914 CSS viewport at DPR 2.625, so a label that looks fine in the 1080 px browser harness can still be physically small. **Settings → Home & cover → App label size** is a per-surface, persisted control from **1.0× to 1.8× in 0.1× steps**, defaulting to **1.4×** on the inner screen. It applies immediately and survives a restart; the cover keeps its own value.

The grid no longer sizes labels from their text. Every tile reserves a fixed number of whole label lines (three on the inner screen, one on the cover and two in Studio's shorter 1500 px artboard), and every row track has the same height. That keeps icon tops, label tops, baselines and row gaps identical even when one app has a long name. A label whose longest word still exceeds its cell is fitted down just enough to keep the word whole; it never breaks a word or changes its row's height. The 411 × 914 / DPR 2.625 harness renders this at 1.0×, 1.4× and 1.8×, with `ALDI GROCERY PICKUP`, and checks column widths, label-slot heights, icon heights, row alignment, overflow and word integrity.

## Version source

`version.json` at the repository root is the only version source. Gradle reads it for the manifest, `scripts/build-apk.sh` and `scripts/release.sh` read it for filenames and records, and the web About/boot UI imports the same JSON. No version literal is repeated in the app, Gradle file or build scripts.

### Surface diagnostics fields

Settings → **Diagnostics & platform → Cover surface** renders the JSON below, published on the `surface` bridge event. This table is the contract: `SurfaceDiagnosticsContractTest` compares it with the payload the native bridge actually emits, so a field added, renamed or removed on either side fails `bun run release`.

| Field | Meaning |
| --- | --- |
| `available` | `true` when the resolver produced a real snapshot |
| `surface` | Surface currently loaded: `main` or `cover` |
| `signal` | `forced`, `display-id`, `display-size`, `aspect-fallback` or `unknown` |
| `reason` | Human-readable explanation of the decision |
| `forced` | `true` when a `lumen.surface` extra was accepted |
| `forcedSurface` | The accepted forced surface, or `null` |
| `resolvedAt` | Epoch milliseconds of the last evaluation |
| `evaluations` | Resolutions since the activity started |
| `changes` | Resolutions that produced a different surface |
| `recreates` | Shell rebuilds recorded by the resolver |
| `lastRecreateAt` | Epoch milliseconds of the last rebuild |
| `lastTrigger` | Trigger of the last evaluation |
| `triggers` | Newest-first array of `{trigger, surface, signal, at}`, capped at 8 |
| `displays` | `DisplayManager` array of `{id, name, state, isDefault, width, height}` rows |
| `foldState` | `folded` on the cover panel, `unfolded` on the inner panel, `unknown` |
| `foldStateSource` | Always `display`: the state is derived from the occupied display |
| `foldStateDetail` | States why the platform offers no fold API to this build |
| `foldStateApi` | `unavailable` — no folding API is linked |
| `androidSdk` | `Build.VERSION.SDK_INT` |
| `model` | `Build.MODEL` |
| `manufacturer` | `Build.MANUFACTURER` |
| `display.id` | Display id, or `null` when Android reports no display |
| `display.name` | Display name, or `null` when Android reports no display |
| `display.isDefault` | `true` when the window is on the default panel |
| `display.state` | `ON`, `OFF`, `DOZE`, `DOZE_SUSPEND`, `VR`, `ON_SUSPEND` or `UNKNOWN` |
| `display.rotation` | Surface rotation in degrees |
| `display.refreshRate` | Current refresh rate in Hz |
| `display.modeWidth` | Physical width of the active mode in px |
| `display.modeHeight` | Physical height of the active mode in px |
| `display.modeRefreshRate` | Refresh rate of the active mode |
| `display.modeId` | Id of the active mode |
| `display.panelWidth` | Panel width the platform reports, in px |
| `display.panelHeight` | Panel height the platform reports, in px |
| `display.realWidth` | Real width in px |
| `display.realHeight` | Real height in px |
| `display.densityDpi` | Real density in dpi |
| `display.flags` | Array of `SUPPORTS_PROTECTED_BUFFERS`, `SECURE`, `PRIVATE`, `PRESENTATION`, `ROUND` |
| `display.presentation` | `true` when the display is flagged for presentation |
| `display.private` | `true` when the display is private |
| `display.modeCount` | Number of supported modes |
| `display.hdr` | `true` when the display reports HDR support |
| `window.width` | Window width in px |
| `window.height` | Window height in px |
| `window.densityDpi` | Window density in dpi |
| `window.aspectRatio` | Height divided by width, rounded to two decimals |

## Download / build

```sh
bun install
bun run build          # browser demo: dist/client
bun run build:native   # native-only UI: dist-native/client (no demo sample data)
bun run apk            # build:native + release APK via the aapt2/javac/d8 script
```

APK output (both toolchains):

| Build | Artifact |
| --- | --- |
| Release artifact | `artifacts/LumenOS-1.12.0.apk` (3,097,091 bytes, plus `.sha256`) — the single APK to install |
| Gradle (`assembleRelease`) | `android/app/build/outputs/apk/release/app-release.apk` (intermediate; not shipped) |

```sh
bun run build:native
ANDROID_HOME="$HOME/android-sdk" JAVA_HOME="$HOME/jdk" \
  /path/to/gradle-8.7/bin/gradle -p android --no-daemon assembleRelease
```

Gradle: Android Gradle Plugin 8.5.2, compileSdk/targetSdk 34, minSdk 26, JDK 17. The release build is signed with the local development keystore at `android/lumen-release.jks`; Android only installs updates signed with that same key.

```sh
# if Gradle is not installed, use the bundled wrapper-free script
bash scripts/build-apk.sh
```

## Release checks

`bun run release` runs these gates in order and stops at the first failure:

| Check | What it proves |
| --- | --- |
| `tsc --noEmit` | Every TypeScript/TSX file compiles |
| `verify:capabilities` | The capability registry covers all fifteen areas; every row has a scope, type, renderer hook, inspector control, accessibility rule, phase and validator phase; all five document interfaces exist |
| `verify:design` | Every design rule has severity, scope, capability, message and remediation; the composition recipes and cover constraints are valid |
| `verify:theme` | ThemeDoc v2 defaults, limits and validator; Settings v1 migration; per-scope persistence and cascade; legacy settings write-through in both directions; resolver output |
| `verify:platform` | Twelve WebView feature contracts have declared fallbacks; this tree carries a real Flip 7 report (`SM-F766U`, Android 17, WebView 156) with 12/12 supported, so the device-required gate passes instead of accepting the static contract |
| `verify:import` | The `.slbk` fixture maps wallpaper/theme/accent/grid and fails safe on bad input |
| Native JVM tests | Robolectric drives the real host through bind consent, provider configuration, placement, RemoteViews update, resize/reflow, removal and restore-after-restart for inner and cover, including stale provider IDs |
| Surface resolution | 9 JVM tests over synthetic display/window data prove the precedence (forced extra, non-default display id, panel size, aspect only when nothing usable exists), that a short mirrored window never overrides a reported panel, that degenerate input keeps the loaded surface, and that the fold state follows the decided surface for every signal |
| Fold-state rebuild rule | 5 Robolectric tests on the real activity: an unchanged answer never tears down or rebuilds; a changed answer rebuilds the WebView and widget host exactly once with the matching `?surface=` and `main.ids`/`cover.ids` key; resume, configuration, new intent, display-added and display-removed share that comparison; a fold switches the layout with the occupied display and a repeated trigger never reports the previous display's fold state |
| Surface diagnostics contract | `SurfaceDiagnosticsContractTest` builds the payload through `SurfaceResolver.diagnostics()`, flattens its field set and compares it with the README table above; a field added to the payload without documentation, or documented but no longer emitted, fails the release |
| Manifest audit | `MainScreenActivity` and its `Lumen Home` label exist, exactly one `HOME` filter, cover app still `LAUNCHER` |
| Version + permissions | `versionName` matches the build file; wallpaper and Bluetooth permissions are declared |
| Dex audit | `MainScreenActivity` is compiled into `classes.dex` |
| Signature | APK verifies, signer DN is `CN=Lumen OS, O=Lumen, C=PT`, key SHA-256 is pinned |
| Bundle parity | Packaged `index-*.js` equals `dist-native`; no `demo-*.js` chunk |
| UI strings | Surface, import, wallpaper, folder and native-widget strings are present |
| Byte-identical rebuild | A second build produces the same SHA-256 (skip with `LUMEN_SKIP_REPRO=1`) |
| Docs metadata | README and handoff state this build's version, size, SHA-256, signer key, bundled-JS hash, home activity and gate list, and no other 64-hex literal appears in either; compared with `LumenOS-<version>.release.json` |
| Handoff bundle | `site/` is reassembled from the staged APK and its APK, record, README and page all match; a failing gate above leaves the published bundle untouched |
| Site budget | `verify:site-budget` checks the assembled `site/` before Publish: at most 10 MiB and 1,000 assets, the Sites upload allowance, so an over-budget bundle can never replace the live one; it also refuses a bundle that leaves less than 256 KiB of that allowance free, because publishing onto the exact limit only defers the failure to the next release |

`verify:baselines` is separate from `bun run release`: it captures the ten approved Phase 0 screens and compares them with `artifacts/baselines/phase-0/`, but it never writes the approved set. The captured screens are lock, home, shade, drawer and Settings at 948 × 1048 (cover, `?app=1`) and 1080 × 2400 (inner, `?app=1&surface=main`). Conditions are pinned in the manifest — app version, Playwright version, the `prepare-browser-runtime.sh` fonts and libraries, viewport, device scale factor, a frozen clock, cleared storage and animations disabled at screenshot time — so a rerun on the same pinned browser is comparable. A changed, missing or extra capture fails the command: images are compared pixel by pixel, and a capture fails when more than 600 pixels differ by more than 12 levels or the size changes, so font anti-aliasing noise cannot fail a run while an intentional visual change still does. The actual images are copied to `artifacts/evidence/baselines-actual/` for review, and `bun run baseline:update` is the only command that refreshes the approved PNGs; review `git diff artifacts/baselines` before committing that. `bun run verify:theme` is the Phase 1 contract gate: it validates the ThemeDoc defaults and limits, migration from Settings v1, the per-scope store and cascade, the legacy settings write-through and the token → CSS-variable resolver. It runs in `bun run release` and in the fast gate tier.

`bun run verify:gates` is the composite, and its tiers carry explicit wall-clock budgets. `--tier=fast` (the default, 420 s) runs typecheck, design contract, capability coverage, import fixture, platform contract, the native JVM tests, docs metadata, the site budget and the browser harness as independent processes with their own logs, fails if any one exits non-zero, times out or is killed, and names the gate that broke; the gates run concurrently, so it costs about as long as the browser harness alone (around 4 minutes here, measured at 238–242 s on an idle host and given the same 360 s gate timeout as the release tier, because a Gradle build sharing four cores once pushed a green harness past a tighter 260 s kill). `--tier=release` (420 s) runs the whole `bun run release --with-browser` pipeline, APK build, byte-identical rebuild and audits included. `--tier=faults` (1800 s) runs the fault-injection proof, which is also available directly as `bun run verify:faults`: `bash scripts/verify-release-gates.sh` proves the table itself: it injects one genuine fault into each gate's input in turn, requires `bun run release` to exit non-zero with the gate named, checks that `artifacts/`, `site/`, the README and the handoff page were not written, and restores every faulted file byte-for-byte. For `browser-harness` a non-zero exit and the gate's error line are not enough: the case also requires the suite's own `FAILED after N checks: CHECK FAILED: …` line, so a host where Chromium cannot launch or has no usable system font reports an invalid case instead of a pass. The harness restores every faulted file on `EXIT`, `INT`, `TERM` and `HUP`, and refuses to start at all when the tree still carries a fault marker from a killed run, so a leftover fault cannot be backed up and silently restored by the next case.

Both tiers run in CI in `.github/workflows/verify-tiers.yml`, one job per tier and each with the tier's own budget enforced by the script, so a slow run or a single surviving fault fails the workflow instead of passing quietly. A third job runs `verify:baselines` on its own runner, so screenshot drift fails a pull request too; it needs only Bun and Chromium, not the Android toolchain. The jobs provision Bun 1.4.4, JDK 17, Android SDK 34 with build-tools 34.0.0 and Playwright Chromium, warm the Gradle distribution before the clock starts, and restore the release signing key from repository secrets: `LUMEN_KEYSTORE_B64` is the base64 of `android/lumen-release.jks` (the key the signature gate pins; create it with `base64 -w0 android/lumen-release.jks | gh secret set LUMEN_KEYSTORE_B64`) and `LUMEN_KEYSTORE_PASS` is that key's password. Without the key the job stops with an explicit error, because `build-apk.sh` would otherwise mint a throwaway key and the signature gate would reject the release it produced.

The release tier was profiled under a four-core restriction rather than assumed: `browser-harness` measured 178.8 s and `release-pipeline` 60.4 s, 239.1 s of the 420 s budget, leaving 181 s of headroom, and the harness runs the same on four cores as on eight because it is latency-bound rather than CPU-bound. Its 47 page-settle fixed delays (24 after navigation and 23 after an unlock or return) are now condition-based waits that resolve when the page's finite CSS animations finish, with the old delay kept only as a ceiling; the suite now runs 506 checks and writes 75 screenshots, including the Studio shell, compare, region map, asset shelf, lint and pack; the Studio run, including the live real-HomeScreen artboard, all four OFL faces, all six shelf wallpapers and six patterns, eleven non-writing preset compares, undo/redo, pack round-trip, design lint, the inner-page cross-surface proof and the OS/user/app cascade, passed 506/506. About 37 s of explicit waits remain, mostly interactive (long press, camera capture, photo save) rather than page settling. The browser gate's own timeout is 360 s, above the harness's measured cost, so a run that is slow but still inside the tier budget is not killed by a tighter gate timeout.

The browser harness prepares its own runtime by running `scripts/prepare-browser-runtime.sh`. Missing Chromium libraries come from distro packages resolved against private APT lists and extracted with `dpkg -x` into `~/chromium-libs` (override with `LUMEN_CHROMIUM_LIBS`), with no root and nothing installed system-wide. The extracted set contains **no font package**: `fontconfig-config` — the one package whose dependencies pull in DejaVu, Liberation, Croscore, FreeFont, URW, TeX Gyre and Noto — is excluded, and its config is replaced. The `fontconfig` CLI, `libxfont2` and `libfontenc1` are excluded too: no object in the extracted set declares any of them as a runtime dependency. `libfontconfig1` stays because the extracted `libcairo.so.2` declares it NEEDED, which is the concrete reason it is kept.

Fonts are supplied as two files instead: `DejaVuSans.ttf` and `DejaVuSansMono.ttf` from the pinned `dejavu-fonts-ttf@2.37` release, each verified against a SHA-256 in the script. The runtime needs at least one real system font because Chromium aborts in `SkFontMgr_FontConfigInterface` with none, and this repo ships only woff2 web fonts, which fontconfig cannot use as system fonts. Fontconfig's only directory is exactly those two files, so fallback metrics are identical on every machine; the pin guarantees determinism, it does not hide extra packages. The script also gives fontconfig a private cache directory and drops a stale `~/.cache/fontconfig` that would otherwise make it trust fonts that are not there.

`--check` validates the runtime without writing, downloading or touching the network. Set `LUMEN_BROWSER_BOOTSTRAP=0` to forbid downloads; when the libraries or fonts are then genuinely absent the script names them, the launch fails, and the case is reported as invalid rather than as a pass.

`bun run release:full` adds the 506-check Playwright harness (including 44 real-touch checks, a both-geometry readability audit of all three shade tabs and Settings at 948 × 1048 and 1080 × 2400, and reload-persistence assertions for every home-gear customization) before the build. Use it as the pre-push check. The script removes a stale Gradle duplicate, then writes the APK, its `.sha256` and `LumenOS-<version>.release.json`; exactly one APK remains for the version.

**Reproducibility.** Before aligning, `scripts/normalize-apk.py` rewrites the unsigned package with entries sorted by name, all timestamps fixed to 1980-01-01, normalised permissions and extra fields, and a fixed deflate level, while preserving each entry's compression method so `resources.arsc` stays stored. `zipalign` and `apksigner` then run over deterministic bytes, so two builds with the same JDK, build-tools and Python/zlib produce the same SHA-256.

### Release build (one APK)

`bun run release` is the canonical build. It runs the gates (TypeScript, the Smart Launcher import fixture, the native JVM tests — AppWidgetHost lifecycle, surface resolution and the WebView boundary), builds the native bundle and the signed APK, then audits the result: manifest HOME activity and label, version, permissions, signer key, packaged-JS parity with `dist-native`, absence of demo chunks and the required UI strings. The APK is built and audited in a staging directory, so a failed gate leaves `artifacts/`, the README and the handoff page untouched. It removes a stale Gradle duplicate, compares the docs with the machine-readable record, and at the end publishes `LumenOS-<version>.apk`, its `.sha256`, `LumenOS-<version>.release.json` and a freshly assembled `site/` handoff bundle. `bun run release -- --with-browser` adds the Playwright harness. It stops at the first failed gate, so no second APK is produced.

**Publishing the live site.** The production root is the app; the build handoff and release files stay under `/handoff/` and `/artifacts/`. Run `bun run deploy:prepare`; it builds the app, refreshes the handoff's version, APK size/hash, check counts and live URL from the current release record and browser evidence, composes `dist/site`, and runs the site budget gate. Deploy that bundle with `site-app-deploy.json`, which uses `scripts/site-app-worker.js` for SPA fallback and the app CSP. `bun run audit:live` is the required anonymous production audit. The upload itself runs through the Freebuff Sites deploy tool, because the site lives in the Freebuff-managed Cloudflare account and this host has no Sites CLI or Cloudflare token — so publishing is a required platform step, checked rather than assumed.

**Auditing the live site.** `bun run audit:live` is the anonymous production check for the actual app root. It fetches the root HTML, the JS/CSS it references, the same assets from a deep SPA route, the Studio control markers in the served JS, the handoff page and its images, and the signed APK/record; it fails if the handoff does not name the current version, check count or live URL. `bun run audit:studio` adds a Playwright assertion that `/studio` renders the full editor, including its category rail and Canvas and ink controls. The scheduled audit runs that browser check after installing Chromium. Run the audit after every deploy and before calling the site current.

`bun run verify:handoff` loads the preserved `/handoff/` in both public environments in Chromium, checks the security headers, inline styling and every evidence image, fails on any console, page or request error except the known Cloudflare Insights beacon that the CSP intentionally blocks, and proves that a non-Freebuff parent cannot frame the handoff. The successful run is recorded under `liveVerification` in the release record. Framing defaults to `'self' https://freebuff.com https://*.freebuff.com`, matching Freebuff's own policy; set `FRAME_ANCESTORS` in the Sites environment and update `security.frameAncestors` in `site.publish.json` when the allowed origins change.

The WebView assets are bundled inside the APK (`assets/www`) and served from a private `https://lumen.local` origin. Every non-local request is refused, so the launcher has no network dependency and cannot fall back to a remote UI.

## Build handoff

`handoff/` is a single-page keeping place for the current build: the short state summary, the current editorial captures, the signed release receipt and the open work. The page is plain HTML with inline CSS and no scripts, so it runs under the published handoff CSP. Every `bun run release` reassembles `site/` from the verified build and checks the bundled APK, record, README and handoff against each other, so the published handoff always carries the current digest.

```bash
scripts/serve-handoff.sh          # http://localhost:3000/handoff/
```

## Install on the phone

There is no Play Store listing; the APK is a normal sideloaded build (~3.0 MB).

1. Copy `artifacts/LumenOS-1.12.0.apk` to the phone — Google Drive, Quick Share, or a USB cable.
2. Tap the file in **My Files**. Android asks once to allow installs from that app; allow it, then tap **Install**. Keep Play Protect on.
3. Optional integrity check: `artifacts/LumenOS-1.12.0.apk.sha256` records the expected digest (currently `ba3f6812fd8f3244cea397c1fc7e4b73ba708633db382567a3b874338e3fa030`). The APK and its `.sha256` record the same digest.
4. Press Home and pick **Lumen Cover** in Android's chooser, or set it explicitly under Settings → Apps → Choose default apps → **Home app**. Smart Launcher stays installed and selectable; switching back is one tap.
5. Open Lumen's Settings to import a Smart Launcher backup, adopt or choose a wallpaper, and grant notification access (see [Move your Smart Launcher look into Lumen](#move-your-smart-launcher-look-into-lumen)).

### Install over USB with adb

With Developer options → USB debugging enabled and the phone's RSA prompt accepted:

```sh
adb devices                                 # phone must be listed as "device", not "unauthorized"
adb install -r artifacts/LumenOS-1.12.0.apk  # -r keeps Lumen's existing settings
adb shell am start -n os.lumen.cover/.MainActivity
adb logcat | grep -i -E "lumen|wallpaper"   # bridge errors while exercising the UI
```

`adb uninstall os.lumen.cover` removes Lumen and its own settings only; Smart Launcher and its data are untouched. Wireless `adb connect <phone-ip>` works only from a machine on the same network as the phone — a cloud workspace cannot reach it.

**Device platform proof is recorded.** The in-app probe from the 1.7.3 build (the platform feature set is unchanged in 1.12.0) ran the twelve probes on a Samsung **SM-F766U** (Android 17, Android WebView 156.0.8078.47) on 11 Nov 2026: all twelve features are supported. The validated report is [`artifacts/platform-report.json`](artifacts/platform-report.json), and `bun run verify:platform:device` exits 0 against it. To reproduce, open **Settings → About → Platform check** in the release build and tap **Copy JSON**; the debug-build probe in [docs/flip7-device-run.md](docs/flip7-device-run.md) remains available when you want the report produced over DevTools.

### If the install is refused

- **"App not installed"** over an existing Lumen build means the APK was signed with a different key. Both toolchains here use `CN=Lumen OS` (SHA-256 `a5da18d3b013127b4ee91c452baabf3effd740933ef2d1adebf395b2720509b8`), so this only happens with a foreign build; uninstalling Lumen is the only fix and it discards Lumen's settings, never Smart Launcher's.
- **Play Protect warning** for an unknown developer: continue with "Install anyway".
- **The closed cover still shows One UI after installing** — that is the FlexWindow limitation above, not a failed install. The app's own cover UI runs as a full-screen window when Lumen is the Home app.

## What is real on the device

Everything below is backed by an Android API in `android/app/src/main/java/os/lumen/cover/`.

- **Surface detection** — `SurfaceResolver` reads the display the window occupies from the platform (`Activity.getDisplay`, `Display.getMode`/`getRealSize`, `DisplayManager`), re-resolves on create, configuration, resume, new intent and display topology changes, and rebuilds the shell only when the surface changes. Settings → **Diagnostics & platform → Cover surface** shows the decision and its driving signal; the browser demo says the native values are unavailable rather than inventing them.
- **Inner-screen home** — `MainScreenActivity` declares the `HOME` category and renders the shell at a **live** phone height: width still anchors the 948 px design scale, but the canvas height comes from the window Android actually gives it, so the grid and lock surface reflow instead of letterboxing into a fixed 2106 px frame. It keeps a separate settings key, so its grid, dock, folders, widgets, wallpaper and lock screen never leak into the cover.
- **Real Android widgets** — `LumenWidgetHost` is a genuine `AppWidgetHost` layered above the WebView, not a screenshot or a React imitation of a widget. It lists installed `AppWidgetProviderInfo` providers, uses `ACTION_APPWIDGET_BIND` so the user explicitly consents to each binding, runs the provider's configuration activity when one exists, and restores bound host IDs per surface from `SharedPreferences`. The React slot reports its on-screen rectangle; the native layer creates the real `AppWidgetHostView`, forwards its size in dp and leaves every tap, scroll and update inside the provider's `RemoteViews` live. Inner and cover widgets are tracked on separate host IDs and settings keys. Settings → **Diagnostics & platform → Widget host diagnostics** shows, for both surfaces, the bound provider, binding consent state, granted size and last layout/reflow timestamp; in the browser it shows explicit placeholders instead of inventing native values.
- **Installed apps** — `PackageManager.queryIntentActivities(ACTION_MAIN/CATEGORY_LAUNCHER)`, sorted by label, with real package icons encoded as base64 PNG. Tapping a row calls `getLaunchIntentForPackage()` and starts it. Rows that have no launch intent are filtered out and a failed launch shows a toast instead of pretending.
- **Device status** — battery level and charging (`BatteryManager`), Wi-Fi (`ConnectivityManager` transports across all networks, not only the default route), Bluetooth (`BluetoothAdapter`, with the Android 12+ runtime grant), Do Not Disturb (`NotificationManager.getCurrentInterruptionFilter`), airplane mode (`Settings.Global`), brightness (`Settings.System`) and media volume (`AudioManager`). Updates arrive from `ACTION_BATTERY_CHANGED`, `ACTION_POWER_*`, `ACTION_AIRPLANE_MODE_CHANGED`, `ACTION_TIME_TICK`, network callbacks, `BluetoothAdapter.ACTION_STATE_CHANGED`, and the interruption-filter broadcast — not from a timer pretending to be the OS. If Android returns no value, the bridge returns `null` and the cover renders "unavailable"/"—" instead of a plausible number.
- **Notifications** — a declared `NotificationListenerService` with the `BIND_NOTIFICATION_LISTENER_SERVICE` permission. Posted notifications render with the real app label, app icon, title, body and timestamp. Dismiss and clear call `cancelNotification()` on the listener and verify success; a failed cancel is surfaced as a toast and the row is re-read from Android instead of being removed locally. Before the grant, the cover shows a visible "notification access is off" state with a button that opens the exact system listener detail; if the grant exists but Android has not connected the listener yet, the cover says so rather than claiming "all caught up".
- **Media** — `MediaSessionManager.getActiveSessions()` + `MediaController`, with metadata, playback state, artwork, and play/pause/skip/seek sent through `TransportControls`. Lumen now holds callbacks for **every** active session, exposes a source picker and routes transport actions to the selected package. The Media tab also reads real output sinks from `AudioManager.getDevices(GET_DEVICES_OUTPUTS)` (speaker, wired, USB, Bluetooth, hearing aid, dock, HDMI) and opens Android's Bluetooth & devices screen for route changes; Android owns media routing, so Lumen lists the real sinks rather than pretending to switch them locally. Transport buttons are only enabled for actions present in `PlaybackState.getActions()`, and the bridge refuses unsupported actions instead of silently no-oping. Callbacks refresh the cover when metadata or playback changes. Media sessions require the same notification-listener grant, which Android enforces; the UI says so and opens the grant when it is missing.
- **Quick actions and settings** — Wi-Fi, Bluetooth, display, sound, DND, airplane, battery saver and notification-listener rows open the corresponding `Settings.ACTION_*` activities. Android exposes no public API for a third-party launcher to silently toggle Wi-Fi/Bluetooth/DND, so the cover opens the real system panel rather than flipping a local fake switch.
- **Built-in surfaces** — clock and timer (system clock), Camera (real `getUserMedia` through the WebView permission flow, saved captures), Photos (your captures), Notes/Calculator/Breathe (local, user-created), Music (the active media session), Layout and Settings (persisted cover configuration).

## Customisation

The visual design and customisation system covers light/dark theme, eight accent presets plus a custom colour, built-in wallpapers plus an image picked from the phone, dim, six clock faces, seconds, 24-hour time, always-on display, corner shape, app icon shape (Auto, Round, Circle or Sharp), typeface, animations, haptics, grid columns (2–4), app labels, battery percentage, dock apps, apps on the cover, notification style, and per-surface widget stacks.

**Settings → Appearance** is the theme editor. A live miniature cover redraws on every change; accent, wallpaper, icon shape, grid density and the folded-cover layout are all written to the same per-surface state the launcher renders from. The folded-cover presets (**Glance**, **Media first**, **Apps first**) rewrite that surface’s existing widget stack and column count, so the Layout editor keeps working on the same data. **Export JSON** produces a deterministic theme file (appearance, icon shape, grid, dock, pages, folders and widget stacks); **Import JSON** validates it before applying anything. Exporting after an import is byte-identical, and every choice survives a restart. **Home** is the default entry: loading the app with no query opens the launcher; **Customize → Advanced** opens Studio, and `?lock=1` preserves the lock-first demo. `?os=1` opens the OS directly for native and OS-specific runs. Studio (also Settings → Appearance → **Open Studio**, or the Studio app) is the per-scope theme editor over that document. It opens into a minimal three-column workspace: a category rail (Look, Type, Form, Motion, Assets, Share), a centered artboard that renders the real HomeScreen read-only, and a focused inspector. Instrument Serif headings, Inter UI text, pill scopes, a dot-grid canvas and restrained blue motion make the hierarchy easy to scan. A region map whose taps focus the matching controls, a before/after compare that previews a preset without writing, and inline lint all read the same resolved document the launcher reads. **This Phone**, **Cover** and **Inner** each resolve through the store as a single cascade, so the most specific layer wins. Editing a token writes that layer's document; **Reset** drops the override so it inherits the layer below (resetting OS returns that layer to the defaults). The wallpaper picker is one shared component used by both the OS Appearance page and Studio's app-level editor. It edits the full token set the stylesheet reads — canvas, ink, muted ink, hairline and nested surfaces, accent and second accent, contrast and state layers, corner/radii/border, icons, type family/scale/weight/tracking/line height plus the four measured display/title/body/caption sizes, spacing including the baseline step and density, motion, and wallpaper with dim and grain — plus eleven presets expressed as complete ThemeDoc v2 documents. Every change repaints the live shell immediately and is mirrored into the legacy per-surface settings keys. **Undo/redo** steps through the session's writes, including the edit that created an override (undoing it restores inheritance). **Export pack** writes the scope's document as a versioned JSON pack and **Import pack** validates the whole document before writing, rejecting a bad pack with its failing token and leaving the current theme untouched. A live **design lint** panel checks the resolved scope as tokens change: accent/canvas contrast below 3:1, hairlines under 10%, hover layers that match rest, text scale outside 95–125%, compact spacing that undershoots tap targets, margins under 8 px, and a 0× speed that is not reduced motion.

**1.7.5 replaces the single Settings wall with nine categorized pages**, so appearance, home/cover layout, lock screen, notifications, access/security, system, diagnostics, import and About each open as a short focused page instead of one long scroll. The earlier 1.7.4 fix that removed the app-drawn brightness veil remains in place, so Settings and every app render at normal contrast on top of Android’s own display brightness.

**Security & privacy** lives under `Settings → Access & security`. A 4–8 digit app PIN is stored as a salted SHA-256 digest, never in plain text. Apps you mark as locked ask for the PIN on every launch from Lumen — including from the drawer, dock, folders, search and notification rows — and locking, sleeping or restarting clears the session unlock. **Privacy guard** replaces lock-screen notification titles and bodies with a hidden preview. This is a launcher-level gate, not a replacement for Android's lock screen or file-based encryption, which One UI keeps.

**Accessibility** includes S/M/L/XL text scaling for app labels, notifications and settings, high-contrast outlines, reduced motion and haptic feedback. Text size and security settings are saved per surface, like the rest of the layout.

**Multitasking** opens from the layers button in the home status bar. The overview can build a split from any two Lumen apps, resume the last pair, or launch a floating pop-up. Split panes have a draggable divider, a **Swap** action and per-pane close buttons that return the remaining app to full screen. The pair, divider ratio and target display are saved in the same surface settings, so **Resume last split** restores them after a restart. A pop-up can be moved by its title bar, resized from the corner, minimized to a bubble and restored or closed; only one pop-up is live at a time. Every split, pop-up and drag launch still passes through the app PIN gate.

Drag an app card onto **Split left**, **Split right** or **Pop-up** for pointer drag-and-drop. The overview's **Fold to cover** control simulates the open→closed transition while dragging and reveals **Cover split** and **Cover pop-up** targets; dropping there records the cover target and badges the resulting split/pop-up. On a physical Flip7 the same transition needs the native fold-state callback; the browser fallback is the demonstrable path here.

Folders group several apps behind a single tile with four preview icons and open into a sheet (`Settings → Home & cover → Home screen → Folders`). Hidden apps stay installed but disappear from both the cover and the drawer. The quick settings shade is a real ordered tile list: add, remove and reorder Wi-Fi, Bluetooth, Do-not-disturb, Airplane, Battery, Settings, Lock and Sleep under `Settings → Notifications & quick → Quick settings`. Alerts, Media and Quick are separate shade tabs; Quick shows a compact media entry, while Alerts contains only notifications.

**Settings navigation and readability.** Settings opens on a three-group directory — **Make it yours**, **System** and **Tools** — with nine pages: **Appearance**, **Home & cover**, **Lock screen**, **Notifications & quick**, **Access & security**, **System**, **Diagnostics & platform**, **Import & backup** and **About**. Each page renders only its own controls, the header names the current page and surface, Back returns to the directory, and **All settings** is always one tap away. Global search deep-links to the owning page and scrolls to the exact control. The larger headings, taller rows, larger body copy and spacing from the readability pass are retained on every page.

### Composition flag (Phase 0 handoff)

Each display has its own opt-in switch for the Phase 2 composition renderer: `lumen.compose.v1` for the cover and `lumen.compose.main.v1` for the inner screen. Both default to **off**, and an absent key is off — the flag is not part of `Settings` v1, so no existing settings payload is migrated to carry it. The shell reads the flag through `src/os/compose.ts` and calls the single documented entry point, `composeEntry()`. While the flag is off the legacy surface renders exactly as before and the shell adds no composition markup.

An enabled flag is honoured per surface. The inner display reports the registered `layout-document` renderer; the cover reports the ported face (`cover/register.ts`), which paints `lumen.cover.v1` from its own document, and never the layout renderer. A surface with no painter resolves to an explicit fallback rather than a blank surface: the UI the shell already paints stays on screen, the shell marks the state with `data-compose="fallback"`, and **Settings → Diagnostics & platform → Composition flag** shows both surfaces with their key, flag, path, status (legacy, fallback, rendered or not opened yet), reason and painter. Turning the cover flag on never changes the inner screen and vice versa.

**Rollback** is removing the key (`localStorage.removeItem('lumen.compose.v1')`, or `writeComposeFlag('cover', false)`), which returns that surface to the legacy path immediately on the next load. **Phase 2 handoff:** construct a `CompositionRenderer` against `src/os/contracts/render.ts`, declare the surfaces it paints, and pass it to `registerCompositionRenderer(id, renderer)`; the same entry point then reports `rendered` for exactly those surfaces, with no shell change. A painter that is not a renderer declares its surface through `registerSurfacePainter()`, as the cover face does.

### Lumen Editions (default Home)

The editorial Folio edition is the default Home with no query flag: paper and ink, signal orange and cobalt rules, a composed time / next-event hero, monochrome Android app specimens and the Folio lock ledger. `?legacy=1` is the explicit fallback to the pre-Editions launcher. In the installed build, **Settings → Diagnostics & platform → Lumen Editions** returns from legacy Settings to the editorial Home; **Credits → Open legacy launcher** is the explicit fallback from Studio. Nocturne, Folio, Signal, Terracotta, Tidal and Bloom are complete palette/type/icon/pattern systems; the Studio offers one Evolve dial, twelve deterministic original patterns, seed, display face, accent, icon style, density and radius. State stays under `lumen.editorial.*` and never writes the legacy theme store. The guest slot is one fixed public-domain print, **The Great Wave off Kanagawa** by Katsushika Hokusai.

The design rationale, Book of Shapes reference limits, guest credit, security caps and review path are in [docs/lumen-editions.md](docs/lumen-editions.md). The editorial gate is `bun run verify:revamp`; the fallback and the rest of the release still run the existing checks.

**Layout** is the composition studio: Home/Lock tabs, a live cover preview, a widget catalog, add/remove, and up/down reordering. On Android the built-in catalog is restricted to the four widgets fed by real data — **Battery, Now playing, Quick controls and World clock** — and a separate **Real Android widgets** picker binds installed `AppWidgetHost` providers. Weather, fitness, calendar and pinned-note cards are browser-demo only; stored stacks are sanitised on load so a fake card can never reach the device UI. Native widgets are stored as `native:<id>` on the surface where they were added, so removing or reordering them never touches the other display.

## Permissions

| Permission | Why |
| --- | --- |
| `INTERNET` | WebView's private origin; no remote loading is allowed |
| `CAMERA` | In-app camera, requested at runtime by the WebView permission flow |
| `VIBRATE` | Haptic feedback |
| `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE` | Real Wi-Fi/connectivity state |
| `BLUETOOTH` (≤ Android 11), `BLUETOOTH_CONNECT` | Real Bluetooth state; runtime grant on Android 12+ |
| `READ_EXTERNAL_STORAGE` (≤ Android 12 only, `maxSdkVersion="32"`) | Reading the current system wallpaper for adoption; Android 13+ blocks the API, so the permission is not present there |
| `<queries>` MAIN/LAUNCHER, APPWIDGET_UPDATE | Package visibility for the app list and installed widget providers |
| `BIND_NOTIFICATION_LISTENER_SERVICE` (service) | Real notifications and media sessions, granted in system settings |
| `BIND_APPWIDGET` | Hosting real `AppWidgetHost` widgets; the system still asks the user to approve each widget binding |

No `QUERY_ALL_PACKAGES`, no location, no contacts and no broad storage access. The one storage permission above is capped to Android 12 and only reads the system wallpaper; no file or media listing is exposed.

## Demo mode

Opening the web build in a browser (no `window.LumenNative` bridge) runs the original visual demo. Weather, Calendar, Messages, Health and Wallet are sample-data apps in a **separate lazily-loaded chunk** (`dist/client/assets/demo-*.js`).

The APK is built with `bun run build:native` (`LUMEN_NATIVE=1`). That build resolves the demo apps, the sample playlist and every seed provider to empty stubs, so the packaged JavaScript contains **no sample weather, health, wallet, messages, notes, events, threads, photos or tracks**, and both APK builds also exclude `assets/demo-*.js` from the package. The demo is for reviewing the interface, not a claim about device data.

```sh
# prove it: these return no matches in the native bundle
grep -l "Soft Focus\|Dinner with Maya\|Clear skies\|Studio 5G" dist-native/client/assets/index-*.js
```

## Using alongside Smart Launcher (or another launcher)

A launcher cannot be merged into another closed-source launcher APK without repackaging and re-signing it, and this is especially impractical for the Smart Launcher 6 build shared in this project's chat:

- It is `ginlemon.flowerfree`, version 6.6 build 000, native Android (Hilt, DataStore and a SQLite database) with no WebView shell to swap for Lumen's UI.
- It is a third-party MOD signed by an APKMODY certificate, not the Play Store build. Its ZIP contains an extra 3 KB `classes3.dex` and a large `liba.so` per ABI (`m/i/n` update/URL dialog classes) added after the rest of the APK. Treat modified APKs from APK-sharing sites cautiously, keep Play Protect enabled, and prefer the official launcher build for daily use. Lumen does not modify or redistribute it.
- **Your personalization is not inside that APK.** Layouts, icons, wallpaper choices and preferences live in the app's private data on the phone (Smart Launcher's `ginlemon.flowerfree` preferences/database), which Android prevents another app from reading.
- Repackaging it with Lumen would require reverse-engineering its native UI, a matching signing key and a full replacement of its launcher surfaces. A different signature also means Android would force an uninstall — which is exactly how the existing data would be lost.

What preserves the setup is coexistence:

1. Keep Smart Launcher installed. Installing Lumen Cover is a separate package (`os.lumen.cover`) and does not touch Smart Launcher's data.
2. Open **Settings → System → Device access → Default launcher**. It opens Android's real Home-app chooser (`Settings.ACTION_HOME_SETTINGS`). Pick Lumen Cover when you want the cover; pick Smart Launcher when you want your original setup. Both keep their own customization.
3. Do not uninstall Smart Launcher to "replace" it. Uninstalling is what deletes its private data.
4. Lumen's own settings are stored by its WebView profile. Both APK toolchains use the same Lumen signing key (`CN=Lumen OS`, SHA-256 `a5da18d3b013127b4ee91c452baabf3effd740933ef2d1adebf395b2720509b8`), so installing an updated Lumen APK over the previous one preserves Lumen's personalization. Installing a build signed with a different key would not.

### Move your Smart Launcher look into Lumen

1. In Smart Launcher, open its settings and create a backup. Save the resulting **`.slbk`** file somewhere Lumen can read (Downloads is fine). Smart Launcher stores the file in the folder you choose from Android 11 onward.
2. In Lumen, open **Settings → Import & backup** and select that `.slbk` file. The file is read in memory. If it is not a valid backup, Lumen reports the error and changes nothing.
3. Read the report. Lumen applies only what it can genuinely map and lists every field it left alone. Importing the same file twice produces the same result.
4. For the phone wallpaper, open **Settings → Appearance → Phone wallpaper**. On Android 12 and older, **Use current wallpaper** asks for the single Photos/media permission `WallpaperManager.getDrawable()` requires, then adopts the wallpaper as soon as it is granted. On Android 13+ Android blocks third-party apps from reading the real image (and Android 14 throws `SecurityException` even for `getWallpaperFile`), so Lumen states that restriction and the **Choose an image** picker applies the same wallpaper without any storage permission. Lumen deliberately does not request all-files access (`MANAGE_EXTERNAL_STORAGE`), the only other route Android offers.
5. Open **Settings → System → Device access → Default launcher** and choose Lumen. Smart Launcher remains installed with its own data; switch back at any time with the same Android chooser.

| Transfers today | Does not transfer |
| --- | --- |
| Wallpaper image from `currentWallpaper.png` | Home-screen icon positions, folders and widget placement (Smart Launcher SQLite layout) |
| Dark/light theme when the backup stores an explicit preference | Smart Launcher theme names (Liquid Glass, Material You, etc.) |
| Accent colour when stored as an RGB value | Icon-pack artwork; Lumen uses the installed Android app icons |
| Grid column count, mapped to Lumen's 2- or 3-column cover | Dock arrangement, dock pages and folder contents |

A synthetic fixture built from the confirmed `.slbk` ZIP layout (`shared_prefs/ginlemon.flowerfree.xml`, `currentWallpaper.png`, `database/ginlemon.flower.db_v1.db`) is committed at `artifacts/fixtures/smartlauncher-6.6-sample.slbk` and exercised by `bun run verify:import`. It is **not** a genuine Smart Launcher export. The exact SQLite home-layout schema and proprietary theme names are not decoded, so those fields are deliberately reported as unmapped. To extend the mapping, the one file needed is a genuine `.slbk` exported from Smart Launcher settings.

## Third-party notices

**Motion and interaction-state specifications.** The easing curves and the 175 / 250 / 350 ms duration scale in `src/os/contracts/documents.ts` and `src/os/lib/motion.ts` are adapted from **Google Material Design 2** ([m2.material.io](https://m2.material.io)). The interaction-state opacities — rest 0, hover 8%, focus 10%, pressed 10%, dragged 16% — are adapted from **Google Material Design 3** ([m3.material.io](https://m3.material.io)). Both specifications are published under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). Only the numeric specifications are used and adapted into Lumen's own motion and colour-role tokens; no Material component, component CSS, ripple, icon set or design file is included, and the editorial design rules (flat material, one accent, hairline rules, 44 px targets) are unchanged. Material Design and Google are trademarks of Google LLC; Lumen is not affiliated with, endorsed by or sponsored by Google. **Data-visualisation and token-tier guidance.** The separate data palette, its sequential / categorical / divergent sequences, the 3:1 non-text contrast rule and the constant / semantic / contextual token tiers are adapted from **GitLab Pajamas** ([design.gitlab.com](https://design.gitlab.com)), published under the MIT License (Copyright GitLab B.V.). The 55 palette steps are Lumen's own OKLCH ramps, generated and verified against Lumen's widget surfaces; no GitLab palette value, component, stylesheet, icon or illustration is copied, and GitLab is not affiliated with or endorsing Lumen. The full notice is in [NOTICE.md](NOTICE.md).

## Honest scope and known limits

- **Runs on top of One UI.** Not a flashable ROM, not a bootloader unlock, no kernel or system partition changes. A custom ROM is out of reach for this workspace (no device tree, locked retail bootloader, no flashing path).
- **FlexWindow ownership.** Samsung does not expose a public third-party cover-screen API. The app is a full-screen native launcher; showing it on the physical cover display while the phone is closed requires Samsung's cover-screen permission/partner path. The HOME intent filter lets it act as a launcher where Android allows it.
- **Control limits are explicit.** DND uses notification-policy access; flashlight, brightness, rotation and volume use their Android APIs. Wi-Fi, Bluetooth and airplane are shown disabled because Android reserves them for system apps; no control opens full Settings as its primary action.
- **Flashlight** uses CameraManager.setTorchMode and only enables when Android reports camera permission and a flash.
- **Signal strength, weather, health, wallet and sample messages** are not implemented on the native path. They are not invented anywhere in the shipped UI.
- **Unknown values stay unknown.** Battery, charge state, Wi-Fi, Bluetooth, DND, brightness and volume have explicit `null` states. They are never coerced to 0%, 50%, "off" or "discharging" while Android has not reported a value.
- **Permission states are visible and escapable.** Missing notification-listener, camera or Bluetooth permission produces a named state with a button that opens the exact Android settings screen (including the app-details page when a runtime prompt will no longer appear).
- **Media position** reflects the session snapshot delivered by Android callbacks; it is not extrapolated by a local timer.
- **Media routing is system-owned.** Lumen can select among active media sessions inside its UI, but Android/One UI chooses the physical output route. The Media tab lists the sinks Android reports and hands actual switching to Bluetooth & devices instead of showing a fake output picker.
- **Device pass recorded; folds and widget touch still unverified.** On the SM-F766U (Android 17, WebView 156), installing 1.7.6 over the existing build and setting Lumen as Home both work, both surfaces render at their geometries, and the notification, media and permission flows work. Fold diagnostics, on-device AppWidgetHost touch and the manual 44 px audit were not re-checked, so no claim is made for them.
- **Real Android widget hosting is JVM-tested, not device-tested.** Robolectric runs the real `LumenWidgetHost` through bind consent, provider configuration, placement, `RemoteViews` update, resize/reflow, removal and restore-after-restart for both surfaces; those tests run in `bun run release`. Physical provider discovery, the system binding dialog, widget touch and Samsung's cover-display behaviour still need a Flip7 pass. The browser path renders explicit placeholders and never pretends a native widget is live. Surface precedence and rebuild-on-change are JVM-tested too; the display ids and fold readings a real Flip7 reports still need a device. The physical provider, binding dialog, touch and 44 px checks, like fold diagnostics, are deferred to a later device session.

## Project layout

```
android/
  app/src/main/java/os/lumen/cover/
    MainActivity.java             WebView host, private asset origin, surface re-detection, permission flow
    LumenWidgetHost.java          Real AppWidgetHost overlay, binding, layout and persistence
    LumenBridge.java              Every real Android API the cover uses
    LumenNotificationService.java NotificationListenerService
  app/src/main/AndroidManifest.xml Native permissions, HOME filter, listener service
  app/build.gradle                Gradle build (AGP 8.5.2)
src/os/
  native.ts                       Typed JS bridge + event subscription
  store.tsx                       Native adapters, media/status providers, empty native data
  components/NativeWidget.tsx     Native slot registration and overlay layout bridge
  apps/registry.ts                Built-in real apps + installed-app rows
  apps/demo.tsx                   Demo-only sample apps (lazy chunk)
  screens/, components/, apps/    Cover UI
scripts/build-apk.sh              aapt2/javac/d8/apksigner build without Gradle
android-native/
  README.md                       Native Jetpack Compose implementation (AI Studio import), build, tests, auto screen switching
  app/src/main/java/com/example/  Compose screens, editor, blocks, faces, effects, fold/display system
  app/build.gradle.kts            Gradle build (AGP 9.1.1, compileSdk 36.1, package com.aistudio.flipos.xkqmzp)
```

## Verify

```sh
bun run typecheck
bun run verify:suggestions:static  # fast-tier source/ranker guard; no build required
bun run verify:suggestions         # browser migration, first-paint, reload and shared-storage proof
(cd android && ./gradlew :app:testDebugUnitTest --no-daemon)  # 27 native JVM tests: widget host, surface resolution, fold rule, docs contract, WebView boundary
bun run verify:android-native       # android-native debug APK + Robolectric suite; needs JDK 21 and SDK 36.1
bun run build:native
bash scripts/build-apk.sh
$ANDROID_HOME/build-tools/34.0.0/apksigner verify --verbose artifacts/LumenOS-1.12.0.apk
```

### Bridge audit

The native bundle only calls `window.LumenNative` when the interface is injected by `MainActivity`. Each JS method maps to one Java method in `LumenBridge.java`:

| JS method | Java implementation | Android API |
| --- | --- | --- |
| `getApps()` | `appsJson()` | `PackageManager.queryIntentActivities`, `getLaunchIntentForPackage` |
| `getStatus()` | `statusJson()` | `BatteryManager`, `ConnectivityManager`, `BluetoothAdapter`, `NotificationManager`, `Settings.Global/System`, `AudioManager` |
| `getNotifications()` / `dismissNotification()` / `clearNotifications()` | `notificationsJson()`, service `active/dismiss/clear` | `NotificationListenerService.getActiveNotifications`, `cancelNotification` |
| `getMedia()` / `mediaAction()` / `selectMediaSession()` | `mediaJson()`, `mediaAction()`, `selectMediaSession()`, `audioOutputsJson()` | `MediaSessionManager.getActiveSessions`, `MediaController`, `TransportControls`, `AudioManager.getDevices` |
| `getWallpaper()` | `getWallpaper()` | `WallpaperManager.getDrawable` on Android 12 and older; Android 13+ reports the platform restriction and the UI uses the image picker |
| `launchApp(pkg)` | `launchApp()` | `PackageManager.getLaunchIntentForPackage` + `startActivity` |
| `openSettings(panel)` | `openSettings()` | `Settings.ACTION_*`, `ACTION_APPLICATION_DETAILS_SETTINGS` |
| `requestNotificationAccess()` | `requestNotificationAccess()` | `ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS` (API 30+) |
| `requestBluetoothAccess()` | `requestBluetoothAccess()` | `requestPermissions(BLUETOOTH_CONNECT)` |
| `isNative` capability flag | `MainActivity.addJavascriptInterface(…, "LumenNative")` | WebView bridge injection |

The browser harness (`bun run verify:browser`) runs 506 checks, including 44 real-touch checks with `hasTouch` at 412 × 448 (cover) and 412 × 915 (inner). A readability audit renders the Alerts, Media and Quick shade tabs and Settings at both 948 × 1048 and 1080 × 2400 and asserts no horizontal overflow, no clipped or truncated text, a 44 px minimum tap target for every visible control, and that each scroll container reaches its final row; it also checks that the surface diagnostic is reachable from Settings at both sizes and that the browser build states its native values are unavailable. It exercises unlock, quick controls, horizontal paging, vertical gestures, tap, long-press, edge resistance and pointer-cancel recovery against the scaled cover canvas and the live-height inner canvas, and re-renders the inner surface in 1080 × 2000, 1080 × 1600 and 1080 × 3200 windows to prove it reflows. It is not a substitute for on-device testing of the Android bridge.
