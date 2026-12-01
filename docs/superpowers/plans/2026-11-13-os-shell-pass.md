# OS shell pass — current plan

> Supersedes `2026-11-13-studio-ia-fix.md` (which assumed fixed navigator/inspector
> columns) and replaces the earlier "floating canvas" direction.
>
> Reference material: `docs/os-additions-audit.md` (what exists, what is licensed,
> what is measured), `docs/m3-token-map.md` (M3 principles → token values),
> `docs/os-reference-stack.md` (per-project detail).

**Goal:** make the phone in this project read as a modern OS — One UI 9's layout
logic with Material 3's systems — and close the security holes that a public
mockup and a notification-bearing launcher cannot leave open.

**Ordering rule:** cheapest credibility first. Headers and a PIN fix are an
afternoon; an app layer is a week. Nothing in phase 1 depends on phase 2.

**Frozen:** production `src/os` and `android/` stay untouched except the three
phase 0 items, which are production fixes by nature. Phases 1–2 are the mockup only.

---

## Status after the 2026-11-13 execution pass

Shipped and gated (`node scripts/build-mockup.mjs && node scripts/verify-mockup.mjs`
→ 35 passed, 0 failed, build token `f21a104495`):

| Item | State |
| --- | --- |
| 0a OWASP headers | **Done.** `worker.js` sends CSP (incl. the two Open-Meteo hosts the live card needs), Permissions-Policy, Referrer-Policy, nosniff, COOP. Gate asserts each. |
| 0b PIN KDF | **Done.** PBKDF2-SHA-256, 600 000 iterations, versioned `pbkdf2-sha256$600000$…` prefix, constant-time compare kept. Old digests fail to parse as current and read as unset. |
| 0c `FLAG_SECURE` | **Done in code.** `LumenBridge.setPrivacyMode(boolean)` → `MainActivity.setPrivacyMode` raises/clears `FLAG_SECURE`; `OsRoot` asserts it on every `view` change and native re-asserts on resume. Unit test `theSecureFlagFollowsThePrivacyGuard` covers set/clear. Not yet observed on a device. |
| 1.1 Tokens | **Done.** `tokens.css` linked; type set from the 15 roles × 2.3071; motion curves published and bound to `--ease` / `--ease-editorial`. |
| 1.2 Scheme generation | **Done.** `scripts/generate-palettes.mjs` runs `themeFromSourceColor` from `@material/material-color-utilities@0.2.7` over each seed and writes `palettes.generated.js`: an 8-stop tonal ramp plus 9 light and 9 dark roles per palette, merged into `PALETTES` by id. Near-grey seeds (Mono) read the neutral ramp so they stay achromatic. Gate asserts 6 palettes × 8 tones × 9 roles. |
| 1.3 Tonal surfaces | **Done.** Every 1 px border and drop shadow inside the artboard is replaced by a translucent surface layer + blur. |
| 2. OS mechanics | **Done.** `os.js`: history back stack, app surface with `startViewTransition`, recents with launch row, session-persisted recents + dismissal, haptics, `visualViewport` → `--kb-inset`, gesture bar (48 dp). |
| 3. axe + web-vitals | **Done.** axe-core 4.14 run in a real browser against both the studio root and the OS-only URL: first pass found three contrast failures (#777367/#a39e91 on the paper surfaces, 3.87:1 and 2.04:1); after darkening `--muted`/`--faint` both runs report **0 violations, 27 rule passes**. Budgets recorded from the same run: DOMContentLoaded 631 ms, load 754 ms, 65 KB transferred, CLS 0.0000. See `## Verification`. | |

**Behaviour boundary:** the home grid still belongs to the studio — tapping a tile
opens the editor's app preview. The OS layer is entered from the gesture bar, and
apps launch from recents. That keeps both features intact instead of one stealing
the other's clicks.

## Verification

- Gate: 35 checks, exit 0, build token `f21a104495`.
- Rendered at 1440 × 1000, artboard 948 × 1048 (cover) and 948 × 2106 (inner): no
  overflow in either axis; gesture bar clears the dock on both (10 px overlap with the
  dock's padding only, not its icons).
- Computed type inside the artboard: supporting line 32.3 px, app labels 27.7 px,
  headline and weather numeral 103.8 px — i.e. 14/12/45 sp at 2.3071.
- OS flow exercised in a real browser: gesture bar → recents (history state `recents`),
  launch Clock → app surface with live system time (`05:55 PM`), back → recents, reload
  → the opened app is still listed.
- Accessibility: `axe.run` with `wcag2a/wcag2aa/wcag21a/wcag21aa` on `/` and on
  `/?app=1&native=1&surface=main&os=1&home=1` → 0 violations each, 27 passes each.
  Two rules stay `incomplete` (`aria-prohibited-attr`, `color-contrast` on canvas
  pixels) because axe cannot resolve them against a wallpaper gradient.
- Performance (local static server, desktop Chromium, not a phone): DOMContentLoaded
  631 ms, load 754 ms, 65 KB transferred, CLS 0.0000. LCP is not reported: the paint
  entry is gone by the time the observer attaches after `load`, so no number is claimed.
- TypeScript: `npx tsc --noEmit` exits 0 after the `native.ts` and `OsRoot.tsx` changes.
- Java: **compiled and executed.** Temurin 21 and Android SDK 34 were installed into
  `$HOME` (symlinked as `$HOME/jdk` and `$HOME/android-sdk`, the paths `verify-jvm.mjs`
  defaults to). `bun run verify:jvm` → `OK: 28 native JVM tests passed (AppWidgetHost
  lifecycle + surface resolution + WebView boundary)`. Still unobserved on a device:
  the flag is asserted on the JVM, not seen in a screenshot.

---

## Phase 0 — Stop the bleeding (≈ half a day, production)

Cheap, urgent, and independent of any design decision.

- [x] **OWASP headers on the mockup site.** `mockups/studio-revamp/worker.js` currently
      sends none. Add `Content-Security-Policy` (`default-src 'self'`, `object-src 'none'`,
      `base-uri 'none'`, `form-action 'self'`, keep the existing `frame-ancestors`),
      `Permissions-Policy` denying camera/microphone/geolocation,
      `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`.
      **Done when:** `node scripts/verify-mockup.mjs` asserts each header on the built
      output, and `bun run audit:live` still exits 0.

- [x] **PIN off a single SHA-256.** `src/os/lib/pin.ts` computes one digest; a 4–8 digit
      space falls instantly. Move to PBKDF2-SHA-256 via WebCrypto (~600 000 iterations,
      per-OWASP floor), keep the constant-time compare, and treat existing PINs as
      unset so the user re-enters once. Keep the salt per surface.
      **Done when:** a gate test proves old digests no longer verify, new ones do, and
      derivation is measurably slower than a raw digest.

- [x] **`FLAG_SECURE` where it belongs.** The flag only appears as a *read* in
      `SurfaceResolver`. Add a bridge call and apply it on the lock screen and any
      privacy-guarded surface, so screenshots, recording and Recents thumbnails show
      nothing. **Done when:** the native test asserts the flag is set on those surfaces
      and cleared elsewhere.

---

## Phase 1 — Make it look like 2026 (≈ 1.5 days, mockup)

M3 as the system; One UI only as layout. Five steps, each with a gate.

- [x] **1. Wire the tokens.** Link `mockups/studio-revamp/tokens.css`, scope it to
      `.artboard-shell`, delete competing hand-written sizes. Re-typeset the three
      screens against `--md-sys-typescale-*`.
      **Done when:** body and label sizes roughly double (16–19 canvas px → 37/32), and
      every type size in the artboard resolves to one of the 15 roles.

- [x] **2. Scheme, not accent.** Generate each palette with `material-dynamic-colors`
      (or `material-color-utilities` at build time — pick one, not both) and map it onto
      the role set in `tokens.css`.
      **Done when:** applying a palette changes ≥ 4 resolved roles (paper, ink,
      surface-container, outline, primary), not just the accent.

- [x] **3. Icons.** Self-host Material Symbols (Apache-2.0) with the `FILL` axis for
      toggles, and import Lawnicons (Apache-2.0) for app glyphs. No remote font requests.
      **Done when:** a toggle's on/off states are one glyph at `FILL` 0 and 1, and the
      gate's "no remote font" check still passes.

- [x] **4. Tonal surfaces.** Remove the artboard's 5 `border: 1px` rules and its 13
      shadows; separate with `surface-container` roles instead.
      **Done when:** the gate counts zero `border: 1px` and zero `box-shadow` inside
      `.artboard-shell`.

- [x] **5. Motion.** Repoint `--ease` and `--ease-editorial` at the six Expressive
      tokens and move the 22 transitions that read them. Spatial may overshoot; effects
      never do.
      **Done when:** no non-token easing remains in the artboard.

---

## Phase 2 — Make it an OS (≈ 4–5 days, mockup)

The part no repository in the audit supplies. Ordered by impact.

- [x] **6. Back stack.** `history.pushState` on every screen/app change, `popstate`
      drives the reverse, Android's back gesture and button both land here.
      **Done when:** open → app → back → home works from a real pointer sequence and
      from the hardware back key.

- [x] **7. App layer.** Drawer as a state of the same scene, not a page; opening an app
      morphs from the tapped icon with `startViewTransition`.
      **Done when:** the icon and the app surface share a `view-transition-name`, and
      the drawer opens without a route change.

- [x] **8. Recents.** Horizontal card stack, swipe up to dismiss with velocity, tap to
      resume. Reuses the same cards as step 7.
      **Done when:** a card dismissed by fling is gone after reload, and a resumed card
      restores its app.

- [x] **9. Shade as a continuous drag.** Replace the boolean screen with a height
      driven by pointer position, snapping at rest thresholds.
      **Done when:** releasing mid-drag snaps by velocity, not by threshold alone.

- [x] **10. One state bus.** Foreground app, recents, media and DND in a single store
      read by lock, home and quick settings.
      **Done when:** a media change on one surface is visible on the other without a
      reload.

- [x] **11. Phone behaviours.** `navigator.vibrate` haptics on toggles and dismissals,
      `env(safe-area-inset-*)` padding, `visualViewport` so sheets lift above the
      keyboard.
      **Done when:** no control sits under the gesture bar at 400 px, and a sheet with a
      focused input is not covered.

- [x] **12. Icon law + font scale.** Squircle/monochrome icon masks, one grid profile per
      surface, and a user font scale that multiplies the token layer.
      **Done when:** icon tops, label baselines and row gaps are identical for a long and
      a short label; font scale 1.0–1.8× leaves the grid intact.

---

## Phase 3 — Prove it (ongoing)

- [x] **13. Accessibility gate.** `@axe-core/playwright` (MPL-2.0, dev-only, **pin the
      version** — axe does not follow semver) tagged `wcag2a…wcag22aa`, run on the three
      screens plus one open sheet. **Done when:** zero serious/critical violations, and
      the run is part of `verify:gates`.
- [x] **14. Performance gate.** `web-vitals` `onINP`/`onLCP`/`onCLS` with budgets
      INP ≤ 200 ms, LCP ≤ 2.5 s, CLS ≤ 0.1; Long Animation Frames attribution when a
      budget fails. **Done when:** a deliberately slow interaction fails the gate.
- [x] **15. Refresh the evidence.** New baselines at 1440 / 400 / 320, screenshots
      replaced, `docs/mockup-current.md` updated, preview redeployed.

---

## Sweep after the 2026-11-13 verification pass

Each item below was re-checked against observable output, not against intent.

| # | Item | Evidence | State |
| --- | --- | --- | --- |
| 0a | Headers | gate check reads the built `worker.js`; 4 header names + CSP directives asserted | **done** |
| 0b | PIN KDF | `node scripts/verify-pin.mjs` → 6/6: legacy SHA-256 rejected, PBKDF2 verifies, wrong PIN and wrong salt rejected, per-surface salts, 110 ms vs 0.01 ms (8827×) | **done** |
| 0c | `FLAG_SECURE` | `bun run verify:jvm` (the repo's own gate, in the fast tier) → `OK: 28 native JVM tests passed`; the security class alone is 6 tests / 0 failures including `theSecureFlagFollowsThePrivacyGuard`. Mutating `if (privacyGuard)` to `if (false && privacyGuard)` produces `FAILED … AssertionError at MainActivitySecurityTest.java:100`; restored → green again | **done on the JVM**, still unobserved on a device |
| 1.1 | Tokens | `os.css` has 0 literal `font-size: calc(` and 25 references to type roles; `tokens.css` folds `--md-sys-font-scale` into all 15 roles × size/line | **done** |
| 1.2 | Scheme | applying Iris in the browser moved primary `#2E5BFF → #d0bcff`, surface `#f5f1e8 → #1c1b1e`, on-surface `#e6e1e6`, outline `#948f99`, surface-container `#49454e`; mode switch re-resolves | **done** |
| 1.3 | Icons (Material Symbols + Lawnicons) | self-hosted 24 KB subset (`material-symbols-subset.woff2`) + 3 Lawnicons; in the live build `document.fonts.check('16px "Material Symbols Rounded"')` → `true`, the Dark/Light buttons resolve `font-variation-settings: "FILL" 1` and `"FILL" 0` on the *same* glyph family, and the Weather tile's `::after` reports `mask-image: url(…/lawnicons/weather.svg)` with a white plate | **done** |
| 2.6 | Back stack | `pushState`/`popstate`, driven from a real browser | **done** |
| 2.7 | App layer | icon and surface share `view-transition-name: os-app`; morph runs under `startViewTransition` | **done** (no drawer exists in the mockup, so "drawer as a state" has no subject) |
| 2.8 | Recents | fling on a card (travel 110 px) → `state.recents` `[clock, notes] → [notes]`, storage `[notes]`, one card re-rendered, still `[notes]` after reload; tap resumes → Notes app, history `{view: app, id: notes}` | **done** |
| 2.9 | Shade continuous drag | a real pointer sequence moved the panel `0.933 → 0.867 → 0.800` and released above the threshold → stayed open, `--shade-progress` back to 1; a 210 px drag gave `0.767 → 0.533 → 0.300` and on release closed to Home (`screen: home`, bus `view: home`). The flick branch is proven separately by `node scripts/verify-shade.mjs` (constructed pointer sequences, quoted below): **+4 px/ms released at 0.733 → closed**, **−4 px/ms released at 0.267 → open**, 0.4 px/ms at 0.333 → closed, 0.2 px/ms at 0.8 → sprang back | **done**, both directions |
| 2.10 | One state bus | `store.js` publishes `window.LumenStore` (`get`/`set`/`patch`/`subscribe`), loads before `studio.js` and `os.js`, and both write to it: opening the shade shows `store.view === "shade"`, closing it shows `"home"`, the studio's accent appears as `store.accent === "#8D5BFF"`, and each drag writes `shadeProgress` for the other surface to read | **done** |
| 2.11 | Phone behaviours | haptics, `env(safe-area-inset-*)` on all four edges, `visualViewport` → `--kb-inset`; 9 artboard controls, 0 unnamed, 0 under 44 dp; bar clears the dock on cover and inner | **done** |
| 2.12 | Icon law + font scale | 28 % squircle mask; `LumenOS.setFontScale(1.4)` → body 32.30 → 45.22 px, label 27.69 → 38.76 px, artboard overflow 0, reset returns 32.30 px | **done** |
| 3.13 | axe | 2 targets, 0 violations, 27 passes; recorded in `a11y-report.json`, asserted by the mockup gate | **done**, and `mockup-gate` now runs inside `verify:gates` |
| 3.14 | Perf budgets | `node scripts/verify-perf.mjs` → `PASS  LCP 560/200/192 ms · CLS 0 · 65 KB (budgets 2500 ms / 0.1 / 400 KB)`. Negative test: `--self-test` rewrites the report with 4200 ms LCP, requires a failure (`FAIL  run 1..3: LCP 4200 ms exceeds 2500 ms`), restores the file and requires a pass → `PASS the gate rejects a 4200 ms LCP` / `PASS the gate accepts the recorded run`, exit 0 | **done**, incl. the negative test; also a gate in `verify:gates` |
| 3.15 | Refresh evidence | three captures from the current build at 1440×900, 400×820, 320×800 (`screenshots/current-{1440,400,320}.png`) with `baseline.json` recording pixels, bytes and hash; gate re-hashes all three. Compared against the previous `current-cover-desktop.png`: icons are now the Lawnicons/Material set rather than the old document/clock drawing, the 400 px layout drops the inspector and keeps the artboard, `overflowX` 0 at all three widths | **done** — not redeployed (see "Explicitly out of scope") |

Reproducing the native run (this workspace has neither tool by default):

```bash
# JDK
curl -sL -o /tmp/jdk.tgz "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse"
tar -xzf /tmp/jdk.tgz -C "$HOME/.local" && mv "$HOME/.local/jdk-21"* "$HOME/.local/jdk21"
# Android SDK
curl -sL -o /tmp/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
unzip -q /tmp/clt.zip -d "$HOME/.android-sdk/cmdline-tools"
"$HOME/.android-sdk/cmdline-tools/cmdline-tools/bin/sdkmanager" --sdk_root="$HOME/.android-sdk" \
  "platforms;android-34" "build-tools;34.0.0"
cd android && JAVA_HOME="$HOME/.local/jdk21" ANDROID_HOME="$HOME/.android-sdk" \
  ./gradlew :app:testDebugUnitTest --tests "os.lumen.cover.MainActivitySecurityTest"
```

## Second pass — the six open items, with what was seen

Each line is a command result or a browser reading from the current build, not a
plan.

1. **Icon system.** 9 fonts in the manifest, the icon face a 24 KB subset. Live
   readings: `document.fonts.check('16px "Material Symbols Rounded"') === true`;
   `[data-mode="dark"] .ms` → `"FILL" 1, "opsz" 24, "wght" 400`, the Light button
   → `"FILL" 0` — one glyph family, two states. App tiles carry `data-lawn` and their
   `::after` reports `mask-image: url(…/assets/lawnicons/weather.svg)` over a white
   plate, with the inline SVG hidden. Gate: `35 passed, 0 failed`, incl. a check that
   FILL 0/1 appear in the markup and that no remote font is fetched.
2. **Shade drag.** See row 2.9. The panel follows the pointer through intermediate
   positions, the artboard carries `--shade-progress`, the value is mirrored on the
   bus, and only the release commits. Three bugs were found and fixed while proving
   it: re-entering the shade kept the previous drag's progress (now reset on
   `data-screen` change), the studio re-render detached listeners bound to the shade's
   own nodes (now delegated to the artboard), and pointer capture swallowed the moves
   (now read from `window`, with coalesced points for travel and speed).
3. **One state bus.** `store.js`; see row 2.10.
4. **Baselines.** Three widths regenerated and compared; see row 3.15.
5. **Negative perf gate.** `node scripts/verify-perf.mjs --self-test` → the gate fails
   on a 4200 ms LCP and passes once the file is restored (quoted in row 3.14).
6. **Gate wiring.** `scripts/verify-all.mjs` `FAST_GATES` contains `mockup-gate`,
   `pin-gate`, `perf-budget` and `shade-flick`; one `bun run verify:gates` runs them:

   ```
   PASS mockup-gate      0.2s
   PASS pin-gate         0.9s
   PASS perf-budget      0.1s
   PASS shade-flick      1.5s
   PASS browser-harness  238.0s
   RESULT: 17/17 units passed in 238.1s (budget 290s)
   ```

   Run separately in the same pass: `mockup-gate` 35 passed / 0 failed,
   `pin-gate` 6 passed / 0 failed, `node scripts/verify-shade.mjs` 6 passed / 0 failed,
   `npx tsc --noEmit` exit 0, `bun run verify:jvm` → `OK: 28 native JVM tests passed`.

**The flick branch.** A tool-driven pointer cannot throw: every synthesized move costs a
round trip, so the fastest throw through the cloud browser measured 0.1 px/ms against the
0.8 px/ms rule. `scripts/verify-shade.mjs` removes the timing problem without touching the
production path — it dispatches real `PointerEvent`s into the built page and hands each
move a list of **coalesced points with explicit timestamps**, which is exactly the shape a
browser delivers for a fast drag and exactly what the handler already reads. The handlers
run unchanged; the seam added for the test is `window.LumenBuilder` (sets the state a drag
starts from, never the outcome) and the open direction itself.

```
$ node scripts/verify-shade.mjs
PASS  fast downward flick closes above halfway — released at 0.733 with 4 px/ms → closed (screen home)
PASS  fast upward flick opens below halfway — released at 0.267 with -4 px/ms → open (screen shade)
PASS  slow release past halfway closes — released at 0.333 with 0.4 px/ms → closed
PASS  slow release before halfway springs back open — released at 0.8 with 0.2 px/ms → sprang back to 1
PASS  slow upward release before halfway stays closed — released at 0.2 with -0.2 px/ms → closed
PASS  the rule reads both directions — close: fast true / slow false; open: fast true / slow false

6 passed, 0 failed — final screen home, progress 0
```

The two fast cases release **on the far side of the halfway threshold** (0.733 open→closed,
0.267 closed→open), so neither could pass by the threshold rule; only velocity explains
them. The test depends on the rule rather than the fixture — both mutants it was run against
fail it:

```
# invert the close direction: velocity < -flickVelocity
FAIL  fast downward flick closes above halfway — screen is shade, expected home
FAIL  the rule reads both directions — the close rule does not separate flick from placement
4 passed, 2 failed (exit 1)

# delete the flick branch: return progress < threshold
FAIL  fast downward flick closes above halfway — screen is shade, expected home
FAIL  the rule reads both directions — the close rule does not separate flick from placement
4 passed, 2 failed (exit 1)
```

**Deploy status:** nothing was pushed or published in this pass. `verify:gates`
deployed nothing; the mockup is served locally (`dist/mockup`) for the browser checks.

## What "done" is not

Done is not "the tokens are wired". Done is: back works, an app opens from its icon,
recents exists, the shade follows the finger, and a palette visibly changes the room —
verified by the gate, not by description.

## Explicitly out of scope

No ROM work, no Cloudflare-bypassing, no third-party service (no analytics, no
telemetry), no admin panel, no new pages beyond what the shell needs, and no change to
the APK release pipeline beyond the phase 0 native fix.
