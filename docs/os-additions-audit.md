# OS additions audit — final

13 Nov 2026. Consolidates every finding so far into one decision list. Supersedes §9
of `os-reference-stack.md`; `m3-token-map.md` remains the token detail.

Nothing here is installed yet. Each row states **what it brings to Lumen**, not what
its README claims.

Effort is a working estimate for one agent, including wiring and the gate check.

---

## A. Adopt — licence-safe, real value, low cost

| # | Addition | Licence | What it brings | Cost | Effort |
| --- | --- | --- | --- | --- | --- |
| A1 | **material-dynamic-colors** ([source](https://github.com/leonardorafael/material-dynamic-colors)) | MIT | Seed colour, image or file → a complete scheme. Kills "palette changes only the accent" and makes the OS / Lumen / app scopes genuinely different instead of three tints of one hue. | 52 kB standalone, no build step, works from a `<script>` | ~2 h |
| A2 | **M3 token layer** (`mockups/studio-revamp/tokens.css`, already written) | ours, from Apache-2.0 spec values | True device type scale (×2.3071), shape scale, 8/10/10/16 % state layers, elevation as tint opacity, the six Expressive motion curves. | already in the repo, unwired | ~3 h |
| A3 | **material-color-utilities** ([repo](https://github.com/material-foundation/material-color-utilities)) | Apache-2.0 | HCT tone ramps at build time, instead of a 52 kB runtime. Pick this **or** A1, not both. | one node step in `build-mockup.mjs` | ~3 h |
| A4 | **Material Symbols** ([guide](https://developers.google.com/fonts/docs/material_symbols)) + **Lawnicons** ([repo](https://github.com/LawnchairLauncher/lawnicons)) | Apache-2.0 | `FILL` 0→1 gives both states of every toggle from one glyph (One UI's tile behaviour); Lawnicons gives real monochrome brand icons instead of invented ones. | font + SVGs, must be self-hosted (the gate forbids remote fonts) | ~3 h |

A1/A3 and A4 together are the whole visual modernisation. Nothing else in this document
changes how the phone *looks*.

---

## B. Conditional — only if we choose not to hand-roll

| # | Addition | Licence | What it brings | Why conditional |
| --- | --- | --- | --- | --- |
| B1 | **Beer CSS** 5.0.3 ([repo](https://github.com/beercss/beercss)) | MIT | M3 components with no build step: navigation, dialog, slider, select, overlay, ripple, real `surface-container` roles. Would give quick-settings tiles and sheets for free. | 88 kB and it imposes its class vocabulary on our markup; the shipped file has **no** Expressive motion, so it does not replace A2. Adopt only if we abandon the editorial skin. |
| B2 | **Base UI Drawer** ([docs](https://base-ui.com/react/components/drawer)) or **@monetr/vaul** ([docs](https://monetr.github.io/vaul)) | MIT | Velocity-aware drag-to-dismiss, snap points, keyboard lift, safe-area padding — the shade and recents physics, already solved. | React only → `src/os`, not the vanilla mockup. Original `vaul` is unmaintained; both alternatives above are maintained. |
| B3 | **use-gesture** ([repo](https://github.com/pmndrs/use-gesture)) | MIT | Drag, fling and velocity in a vanilla build — shade drag, recents swipe, drag-to-reorder. | Only needed if we don't write it by hand; ~10 kB. |

---

## C. Read-only reference — bring ideas, ship nothing

| # | Source | Licence | What it brings | Why not ship |
| --- | --- | --- | --- | --- |
| C1 | **SamsungInternet/OneUI-Web** ([repo](https://github.com/SamsungInternet/OneUI-Web)) | MIT | Samsung's own component inventory: 22 stylesheets (`_appbar`, `_tab`, `_toggle`, `_slider`, `_dialog`, `_bubble`, `_toast`, `_menu`, `_search`, `_badge`…), light + dark themes, an easings util, icons and fonts. This is the authoritative list of what One UI decomposes into. | Last commit **Oct 2020** → One UI 2/3 (Android 10). Shipping it would undo the whole point. |
| C2 | **Gaia** ([repo](https://github.com/mozilla-b2g/gaia)) | Apache-2.0 | The only complete phone shell ever shipped as HTML/CSS/JS: `apps/system` (status bar, quick settings, sleep), `apps/homescreen`, `apps/lockscreen`, plus the Building Blocks CSS. The layer split is exactly what we lack. | Archived, 2013 visuals, pre-custom-properties CSS. |
| C3 | **AOSP Launcher3 + SystemUI** ([Launcher3](https://android.googlesource.com/platform/packages/apps/Launcher3/)) | Apache-2.0 | The behavioural spec: `LauncherState` flags (every surface is a state of one scene), shade as a continuous height in `NotificationPanelViewController`, `DeviceProfile` as one grid law, `DragLayer` owning all drag. | Java/Android; the value is the state machine, not the code. |
| C4 | **MEUI** ([repo](https://github.com/payrafay46-ui/MEUI)) | **none** | Closest behavioural reference in our exact medium: 8 CSS + 8 JS vanilla — boot, lock with PIN shake, home pager, dock, control centre with sliders and media, spring app-open, and `scale.js` for device scaling. | **No licence file → no copying.** Read it, then write our own. |

---

## D. Skip — with reason

| Source | Reason |
| --- | --- |
| **one-ui-kit-galaxy** ([repo](https://github.com/lavazlife/one-ui-kit-galaxy)) | Claims One UI 8/8.5/9. Its `components/` folders contain **only `README.md`**, and the tokens are Material 2 defaults (`#1976D2`, `#42A5F5`, 8 px grid, five shadow levels). Misleading, not malicious — but useless. |
| **Material Web** | In maintenance mode, and Material 3 Expressive is explicitly not implemented on web. Adopting it freezes us behind the target. |
| **Puter** | AGPL-3.0 — network use triggers source publication. Also a desktop. |
| **OS.js / daedalOS / macos-web / win11React** | Window + taskbar desktop metaphors; a phone is not a small desktop. Only relevant for a DeX-style mode. |
| **Tizen TAU** | Samsung's own, MIT, mobile profile — but an ES5 widget engine last built on Node 6 (2019). Reading it shows Samsung's decomposition; importing costs more than writing. |
| **Phosh / Plasma Mobile / Lomiri / GNOME Shell Mobile** | Real phone shells, but GTK/Qt/Wayland. Ideas only. |
| **Lawnchair / Kvaesitso** | Lawnchair is Apache-2.0 (AOSP-derived) so it is compatible, but it is a Java launcher — behavioural value only. Kvaesitso is GPL-3.0: reference only. |

---

## E. What none of them give us — still ours to write

Ordered by how much each changes the "is this an OS" answer:

1. **Back stack** — no `history.pushState` / `popstate` anywhere today, so Android's back gesture does nothing.
2. **App layer** — open an app from its icon, shared-element transition (`startViewTransition`), and a way back.
3. **Recents / overview** — absent entirely.
4. **Gesture model** — pointer events exist, but no `touchmove`, velocity, fling, or drag-to-dismiss.
5. **Shade as a continuous drag** rather than a boolean screen.
6. **Haptics / safe area / keyboard** — no `navigator.vibrate`, no `env(safe-area-inset-*)`, no `visualViewport`.
7. **One system state bus** — foreground app, recents, media, DND in one store instead of per-screen flags.
8. **Adaptive icon masks** — squircle / monochrome masking and a per-surface grid profile.
9. **Font scale** — Android `font_scale` multiplying the token layer.

---

## F. Sequencing

| Step | Adds | Proof |
| --- | --- | --- |
| 1 | A2 wire-up: link tokens, re-typeset the three screens | body and labels roughly double; type roles resolve to the 15 M3 values |
| 2 | A1 or A3: scheme generation | gate asserts ≥4 resolved token values change when a palette is applied |
| 3 | A4: system glyphs + real app icons | no remote font request; toggles use one glyph with `FILL` 0/1 |
| 4 | Surface separation: tone instead of 38 borders and 44 shadows | gate counts zero `border: 1px` inside the artboard |
| 5 | Motion: repoint `--ease` and `--ease-editorial` at the six tokens | no non-token easing in the artboard |
| 6 | E1 + E2: back stack and app open | open → back → home round trip on a real pointer sequence |
| 7 | B2/B3: shade drag and recents physics | sheet follows the finger and dismisses on velocity |
| 8 | E5: single state bus | one store read by lock, home and quick settings |

Steps 1–5 are the visual modernisation and are cheap. Steps 6–8 are the OS and are not.

---

## G. Where M3 went, and what M2 is worth

The audit is organised by *artifact*, which makes M3 look absent. It is not: M3 is a
specification, not a package, so it appears as its parts. Everything in tier A except
the Lawnicons brand glyphs **is** M3.

| M3 system | Ship it as | Tier |
| --- | --- | --- |
| Type scale (15 baseline + 15 emphasized) | A2 `tokens.css` | adopt |
| Shape scale + shape morph | A2 `tokens.css` | adopt |
| Colour system (HCT, roles, tones) | A3 material-color-utilities, or A1 material-dynamic-colors | adopt |
| State layers (8/10/10/16 %) | A2 `tokens.css` | adopt |
| Elevation (levels 0–5 as tint) | A2 `tokens.css` | adopt |
| Motion (six Expressive springs) | A2 `tokens.css` | adopt |
| Icons (`FILL` axis) | A4 Material Symbols | adopt |
| Components (buttons, nav, dialogs, sliders) | B1 Beer CSS, or hand-rolled | conditional |
| Accessibility principles | `m3-token-map.md` §1 | adopted as rules, not code |

So the honest summary is: **we are building M3 with One UI's layout, not building One UI
with M3's paint.** That is the right way round, because One UI 9's own redesign is
closest to M3 Expressive of any public spec.

### M2: what is usable, and what is a trap

Material 2's code is effectively retired:

| Package | Latest | Published | Status |
| --- | --- | --- | --- |
| `material-components-web` (M2 CSS/JS) | 14.0.0 | **2022-04-28** | Four and a half years stale; not marked deprecated on npm, but dead in practice |
| `material-components-android` | 1.14.0 | 2026-05-13 | **Final** Views release; Google is Compose-first as of I/O 2026 |
| `material-icons` (M2 flag icons) | 1.13.14 | 2025-02-12 | Alive, but the old filled/outlined flag set |
| `material-symbols` | 0.49.0 | **2026-11-12** | Actively published — use this one |

What M2 still legitimately contributes:

- **The 4 dp / 8 dp spacing grid.** Still correct, and close to One UI's own rhythm.
  Take it.
- **Density guidance.** Worth reading for how to compress a phone UI without shrinking type.
- **Nothing visual.** M2's identity is drop-shadow elevation, 4 dp corners, 36 dp buttons
  and card-heavy surfaces. That is precisely the "2018" read, and it is further from
  One UI 9 than M3 is.

Verdict: take M2's spacing grid and its density notes; take none of its components,
shadows, radii or elevation model. If a UI decision can be made from M2 or M3, M3 wins
every time — and where M3 is silent, Samsung's One UI structure (C1) is a better tiebreaker
than M2 ever was.

---

## H. Platform hardening — protection, safety, optimisation

An OS is also the thing that keeps your notifications off other apps' screenshots and
stays responsive at 120 Hz. This section is the same audit applied to security,
privacy and performance, and it is where three real holes in our own code turned up.

### Already covered — do not buy these again

CSP and a private `lumen.local` origin in the native host; APK signature, dex, manifest
and byte-identical-rebuild audits; the site budget gate; `audit:live`; pixel baselines;
a settings schema with a validator; privacy guard for lock-screen previews; a Playwright
harness with touch checks.

### Gaps found in our code (measured this session)

| Gap | Evidence | What to use | Licence |
| --- | --- | --- | --- |
| **The published mockup site sends no security headers** | `mockups/studio-revamp/worker.js` contains no `Content-Security-Policy`, `Permissions-Policy`, `Referrer-Policy` or `X-Content-Type-Options` | Add them per the OWASP Secure Headers baseline: `default-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors` as already configured, plus a deny-all `Permissions-Policy` | spec |
| **The app PIN is a single fast hash** | `src/os/lib/pin.ts` computes one `SHA-256` of `lumen:<salt>:<pin>`; the compare is constant-time, but a 4–8 digit space is 10⁴–10⁸ candidates against a GPU-fast digest | **PBKDF2-SHA-256 via WebCrypto** (built in, no dependency; OWASP floor ≈600 000 iterations), or better, an Android Keystore key through the existing bridge | built in |
| **No `FLAG_SECURE` on the window** | `android/` mentions the flag only as a *read* in `SurfaceResolver` (display diagnostics); it is never applied | On lock screen and privacy-guard surfaces, set `FLAG_SECURE` via the bridge so screenshots, screen recording and Recents thumbnails show nothing (OWASP MASTG-BEST-0014) | platform |
| **No Trusted Types** | Notification titles and bodies are third-party strings rendered into the DOM; no `require-trusted-types-for` directive | Declare `require-trusted-types-for 'script'` plus a named policy; add **DOMPurify** only if an HTML sink survives | DOMPurify: MPL-2.0 OR Apache-2.0 |
| **No automated accessibility check** | No axe dependency; the 506-check harness asserts behaviour, not WCAG | **@axe-core/playwright** inside the existing suite, tagged `wcag2a…wcag22aa`. Dev dependency only, and pin it — axe does not follow semver | MPL-2.0 |
| **No performance instrumentation** | No `web-vitals`; frame cost is unmeasured | **web-vitals** `onINP` / `onLCP` / `onCLS`; budgets INP ≤ 200 ms, LCP ≤ 2.5 s, CLS ≤ 0.1 | Apache-2.0 |
| **No attribution for slow frames** | Nothing observes long tasks or forced layout | Long Animation Frames API (`styleDuration` vs `layoutDuration`) and `scheduler.yield()` when breaking up work | platform |
| **Biometric unlock, when added** | — | `BiometricPrompt` with a Keystore `CryptoObject` (`setUserAuthenticationRequired(true)`), not the event-bound success callback (OWASP MASTG-BEST-0036) | platform |

### Optimisation that follows from the design work

- The 44 drop shadows are both a look problem and a paint problem; replacing them with
  tonal surface roles (A2) removes real rendering cost, not just visual noise.
- `contain: paint` on the phone root, `content-visibility: auto` on off-screen pages,
  and `will-change` only during an active gesture.
- The drag work is the layout-thrash risk: never read `getBoundingClientRect()` inside
  `pointermove` after a write. Batch reads, then writes.
- Keep every animation on `transform` / `opacity`; anything else drops the 120 Hz budget.

### Verdict

Security and performance are the cheapest credibility this project can buy: none of the
rows above is a redesign, and two of them (headers, PBKDF2) are small enough to land in
an afternoon. The PIN one is the most urgent, because a launcher holds notification text
the user would not want read out of local storage.

---

## I. Verification log

Measured this session, by opening the archive or reading the licence file — not quoted
from a README.

| Claim | Evidence |
| --- | --- |
| OneUI-Web is MIT and real | `LICENSE` reads "MIT License, Copyright (c) 2019 Diego"; 76 files under `oui-css`, 22 component sheets, archive stamped Oct 2020 |
| one-ui-kit-galaxy is scaffolding | archive is 28 kB; `components/*/` contain only `README.md`; tokens show `#1976D2`, `#42A5F5`, 8 px grid, five shadow levels |
| Beer CSS has no Expressive motion | shipped `beer.min.css` is 88,944 bytes: 53 distinct custom properties, 38 `surface-container` uses, 9 plain `ease`, **0** occurrences of `expressive`, 0 `cubic-bezier` |
| material-dynamic-colors works standalone | 52,485-byte minified CDN file, MIT per source repo |
| MEUI has no licence | archive contains no `LICENSE` / `COPYING` |
| Gaia is Apache-2.0 | `LICENSE` reads "Licensed under the Apache License, Version 2.0" (the 2012 "BSD-like" claim is wrong) |
| Puter is AGPL-3.0 | `LICENSE.txt` reads "GNU AFFERO GENERAL PUBLIC LICENSE Version 3" |
| Lawnchair is Apache-2.0 | `LICENSE.txt` carries the AOSP Apache header plus a Lawnchair copyright line |
| Kvaesitso is GPL-3.0, Plasma Mobile GPL-2.0-or-later | repo licence metadata and `LICENSES/GPL-2.0-or-later.txt` |
| Lucide is ISC | `LICENSE` reads "ISC License" (already a dependency: `lucide-react`) |
| The phone is typeset at ~43 % of device size | `surface.css` body sizes 16–19 canvas px against a 948 → 411 px mapping (×2.3071) |
| M2 web is stale, M3 icons are current | npm registry: `material-components-web` 14.0.0 published 2022-04-28; `material-symbols` 0.49.0 published 2026-11-12; `material-icons` 1.13.14 published 2025-02-12 |
| MDC-Android feature line has ended | repo README is headed `[MAINTENANCE MODE]`; 1.14.0 (2026-05-13) is documented as the final stable Views release, Material Android is Compose-first |
| The mockup site has no security headers | `grep` for `Content-Security-Policy` in `mockups/studio-revamp/worker.js` returns nothing |
| The PIN is one SHA-256 digest | `src/os/lib/pin.ts`: `crypto.subtle.digest('SHA-256', …)` once, no iteration count |
| `FLAG_SECURE` is never applied | only occurrence in `android/` is a read of `Display.FLAG_SECURE` in `SurfaceResolver.java` |
| Hardening libraries are current | npm: `web-vitals` 6.2.3 (Apache-2.0), `axe-core` 4.14.0 (MPL-2.0), `@axe-core/playwright` 4.14.0 (MPL-2.0), `dompurify` 3.4.17 (MPL-2.0 OR Apache-2.0) |
| INP / LCP / CLS budgets | web.dev: INP ≤ 200 ms, LCP ≤ 2.5 s, CLS ≤ 0.1 at the 75th percentile |

All links in this document returned HTTP 200 when fetched unauthenticated, except the
npm page for `material-dynamic-colors` (403 to non-browser clients; the source repo and
the CDN file were both fetched successfully).
