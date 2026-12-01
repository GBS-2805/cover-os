# OS reference stack

Research note, 13 Nov 2026. **No code changed.** This is the "what already exists"
survey behind the question *is there an OS we can use as reference or build with?*

Scope: the shell layer (wallpaper, status bar, lock, home, quick panel, recents,
app transitions, motion, icons). Not the platform layer — Lumen is already a real
Android app and is not trying to become a ROM.

---

## 1. Why it does not read as an OS yet

An OS shell is not a set of screens. It is six layers that stay true at the same
time. Measured against that, the current mockup is a document editor wrapped
around a phone picture.

| Layer | What a real phone OS does | What the mockup does |
| --- | --- | --- |
| System chrome | Status bar and navigation handle are one object that never unmounts; only its tint and content change | Chrome is redrawn per screen; lock, home and quick panel each own their own header |
| Spatial model | Home → app → recents → home is one stack with a back direction | Three sibling screens with no app layer and no recents at all |
| Motion | Movement is continuous: the tile you tap becomes the surface, springs carry velocity, gestures retarget mid-flight | Per-screen CSS transitions; nothing is shared between states |
| State ownership | One authoritative system state (foreground app, recents, media, DND) that every surface reads | Each screen keeps its own local flags |
| Icon + density system | One grid law across home, drawer, folder, recents and settings | Hand-placed cards at bespoke sizes |
| Input model | Touch with gestures, long-press, drag, fling, edge swipes | Click-only |

The single biggest gap is the **missing app layer**. One UI 9 is: lock → home →
app → recents → back. The mockup is lock / home / quick panel, so there is nowhere
to go and nothing to come back from. That is why it reads as a mockup of a phone
rather than a phone.

---

## 2. Short answer

**There is no drop-in "One UI in the browser".** Nothing open source ships a
Samsung-grade phone shell as reusable web components. There are four things that
genuinely reduce work, and they are all permissive-licensed:

1. **Gaia** (Firefox OS UI) — a complete phone shell written in HTML/CSS/JS,
   Apache-2.0. The closest structural precedent to what this project is doing.
2. **AOSP Launcher3 + SystemUI** — Apache-2.0. The behavioural specification for
   workspace, drawer, folders, widgets, drag and the shade. Copy the state machine,
   not the code.
3. **Material 3 Expressive motion tokens** — published CSS curves and spring
   constants. Replaces hand-tuned easings with the same physics Android 17 uses.
4. **material-color-utilities** — Apache-2.0 HCT colour engine. Turns a seed colour
   into a full scheme, which is what makes palettes and the scope cascade honest.

Plus **Lawnicons** (Apache-2.0) for real monochrome brand icons.

---

## 3. Candidate table

Verdicts: **Build with** = import code/assets. **Reference** = read for structure
and behaviour. **Skip** = wrong model, wrong licence, or unmaintained.

| Project | What it is | Stack | Licence | State | Verdict |
| --- | --- | --- | --- | --- | --- |
| [Gaia](https://github.com/mozilla-b2g/gaia) | Firefox OS phone UI: lock, home, system, dialer, settings | HTML/CSS/JS | Apache-2.0 | Archived (~2018) | **Build with** (structure, CSS) |
| [AOSP Launcher3](https://android.googlesource.com/platform/packages/apps/Launcher3/) | Android's default home app | Java | Apache-2.0 | Active | **Reference** (behaviour) |
| [AOSP SystemUI](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/packages/SystemUI) | Status bar, shade, QS, keyguard | Java | Apache-2.0 | Active | **Reference** (shade/keyguard state) |
| [M3 motion specs](https://m3.material.io/styles/motion/overview/specs) | Spring → CSS curve table | Spec | Apache-2.0 | Active | **Build with** (tokens) |
| [material-color-utilities](https://github.com/material-foundation/material-color-utilities) | HCT dynamic colour | TS | Apache-2.0 | Active | **Build with** (palettes) |
| [Material Symbols](https://fonts.google.com/icons) | Variable icon font, FILL axis | Font | Apache-2.0 | Active | **Build with** (system glyphs) |
| [Lawnicons](https://github.com/LawnchairLauncher/lawnicons) | Monochrome brand icons, thousands of SVGs | SVG | Apache-2.0 | Active (2.19.0, Oct 2026) | **Build with** (app icons) |
| [Samsung TAU](https://github.com/Samsung/TAU) | Samsung's own web UI widget library for Tizen | ES5 + CSS | MIT | Stale (2019, Node 6 era) | **Reference** only |
| [Enact / Sandstone](https://github.com/enactjs/enact) | webOS (LG) React UI kit | React | Apache-2.0 | Active | **Reference** (focus + density) |
| [Vulpes OS](https://vulpes-os.org/) | Live Gaia fork on modern Gecko | Gaia | Apache-2.0 | Active | **Reference** |
| [Phosh](https://phosh.mobi/) | GNOME phone shell | GTK/Wayland | GPL | Active | **Reference** (gestures) |
| [Plasma Mobile](https://github.com/KDE/plasma-mobile) | KDE phone shell | Qt/Kirigami | GPL-2.0-or-later | Active | **Reference** (action drawer) |
| [Lomiri](https://ubuntu-touch.io/) | Ubuntu Touch shell | Qt/QML | GPL | Active | **Reference** |
| [Lawnchair](https://github.com/LawnchairLauncher/lawnchair) | Pixel-style launcher, Launcher3 fork | Java | Apache-2.0 (AOSP-derived) | Active | **Reference** (verify per-file headers) |
| [Kvaesitso](https://github.com/MM2-0/Kvaesitso) | Search-first launcher | Kotlin | GPL-3.0 | Active | **Reference** — do not copy |
| [Material Web](https://github.com/material-components/material-web) | M3 web components | Lit | Apache-2.0 | Maintenance mode; **M3 Expressive not implemented on web** | **Skip** |
| [Puter](https://github.com/HeyPuter/puter) | Browser "internet OS" desktop | JS | **AGPL-3.0** | Active | **Skip** (network copyleft + desktop model) |
| [OS.js](https://github.com/os-js/OS.js) | Web desktop platform | JS | BSD-2 | Active | **Skip** (desktop model) |
| [daedalOS](https://github.com/DustinBrett/daedalOS) | Browser desktop, Next.js + BrowserFS | React | MIT | Active | **Skip** (desktop model) |

Two licence notes worth stating plainly:

- **Gaia is Apache-2.0**, not the "BSD-like" that 2012 blog posts claim. I read
  `LICENSE` directly. That means its shell CSS and JS can be copied into this
  project with attribution.
- **Puter is AGPL-3.0.** Embedding it in a served site obliges us to publish the
  combined source. It is not a candidate for reuse.

---

## 4. What to take, specifically

### 4.1 Gaia — the only complete phone shell in HTML/CSS/JS

Repository layout worth copying conceptually:

- `apps/system/` — status bar, quick settings, sleep/lock, volume, orientation.
- `apps/system/js/` — the state layer (`statusbar`, `quick_settings`,
  `sleep_menu`, `app_window`), which is the part that makes Gaia read as an OS.
- `apps/homescreen/` — pages, dock, drag-to-reorder, folder-like collections.
- `apps/lockscreen/` — clock, notifications, camera/phone affordances, unlock.
- `shared/style/` — the "Building Blocks": headers, lists, buttons, switches,
  toolbars, progress, scrollers, as plain CSS.

This is exactly the shape the mockup needs: one persistent `system` layer, a
`homescreen` layer and a `lockscreen` layer, all reading one state object.

Caveats: pre-2018 CSS (no custom properties, vendor prefixes), 320×480-era
geometry, no touch-gesture model beyond edge swipes. Take the **structure and the
state split**, restyle from scratch. Do not take its visuals — it looks like 2013.

### 4.2 Launcher3 + SystemUI — the behavioural spec

Port the *state machine*, not the Java. The classes that map onto our needs:

| Launcher3 / SystemUI | What it defines for us |
| --- | --- |
| `LauncherState` | States as flags (`HOTSEAT_ICONS`, `ALL_APPS_CONTENT`, `OVERVIEW_ACTIONS`, `WORKSPACE_PAGE_INDICATOR`, `FLOATING_SEARCH_BAR`) — one state object drives every element's visibility |
| `Workspace` / `PagedView` | Pages, paging, drag between pages |
| `CellLayout` / `DeviceProfile` | One grid law: cell size, padding, icon size, label size, indicator height |
| `DragLayer` / `DragController` | A single overlay that owns drag, drop targets, and the return animation |
| `allapps/` | Drawer as a state, not a page, with its own scrim |
| `folder/` | Folder open/close as a floating view |
| `widget/` | Widget host rectangle and resize frames |
| `NotificationPanelViewController` | Shade expansion as a continuous height, not a boolean |
| `QSController` | Tile grid, per-tile state, edit mode |
| Keyguard quick affordances | Lock-screen shortcuts as configurable slots |

The usable insight: **every surface is a state of one scene**, and the shade is a
drag-controlled height. Our mockup flips screens with `display: none`, which is why
nothing feels connected.

### 4.3 Material 3 Expressive motion — real physics

Published web equivalents, straight from the spec:

| Token | Curve | Duration |
| --- | --- | --- |
| expressive fast spatial | `cubic-bezier(0.42, 1.67, 0.21, 0.90)` | 350 ms |
| expressive default spatial | `cubic-bezier(0.38, 1.21, 0.22, 1.00)` | 500 ms |
| expressive slow spatial | `cubic-bezier(0.39, 1.29, 0.35, 0.98)` | 650 ms |
| expressive fast effects | `cubic-bezier(0.31, 0.94, 0.34, 1.00)` | 150 ms |
| expressive default effects | `cubic-bezier(0.34, 0.80, 0.34, 1.00)` | 200 ms |
| expressive slow effects | `cubic-bezier(0.34, 0.88, 0.34, 1.00)` | 300 ms |

Spring constants behind them (damping ratio ζ / stiffness k, mass 1):

| Spring | Expressive | Standard | Use |
| --- | --- | --- | --- |
| fast spatial | 0.6 / 800 | 0.9 / 1400 | switches, tiles, icon buttons |
| default spatial | 0.8 / 380 | 0.9 / 700 | sheets, app open, partial screen |
| slow spatial | 0.8 / 200 | 0.9 / 300 | full-screen transitions |
| effects (all speeds) | 1.0 / 3800, 1600, 800 | same | colour, opacity, dim |

Rules that matter and are easy to get wrong:

- **Spatial** may overshoot; **effects** never overshoot. Do not apply an
  overshooting curve to opacity — it clips to 255 and looks like a stutter.
- Expressive default spatial overshoots only **1.5%**. The Expressive feel comes
  from lower stiffness (380 vs 700), not from bounce. Exaggerating it is wrong.
- CSS has no spring primitive. Either use the official curve approximations above
  or emit a sampled `linear()` easing from the ζ/k pair.

Current shortcut in the mockup (`motion` v14 `spring` in the production app, plain
`ease` in the mockup) uses none of this, which is why transitions read as CSS.

### 4.4 material-color-utilities — honest palettes

`themeFromSourceColor(seed)` produces primary/secondary/tertiary/error plus neutral
and neutral-variant ramps with tone stops. That directly fixes two known defects:

- "Palette changes only the accent" — a palette is a **scheme**, so ink, paper,
  surface, container and outline all move together by tone.
- The scope cascade is meaningless if a scope can only change one hue. With tone
  ramps, OS / Lumen / app scopes resolve to genuinely different schemes.

It can be vendored as one ES module and precomputed at build time into a small JSON
of six palettes × tones, which fits the current no-bundler mockup (`build-mockup.mjs`
copies files; it does not bundle).

### 4.5 Icons

- **Material Symbols** variable font, `FILL` 0→1 axis: one glyph for both states of
  Wi-Fi, Bluetooth, DND, brightness, auto-rotate. This is exactly One UI's toggled
  tile behaviour and removes the need for a second icon set.
- **Lawnicons** Apache-2.0 monochrome SVG brand icons: real coverage for real apps,
  and they match the "themed icon" look rather than inventing logos.

---

## 5. What to skip, and why

- **Material Web** — officially in maintenance mode, and *M3 Expressive is not
  implemented on web*. Adopting it would freeze us at a design language older than
  the one we are chasing.
- **Puter / OS.js / daedalOS / macOS-web / win11React** — desktop metaphors
  (windows, taskbar, menu bar, file manager). A phone is not a small desktop. Only
  relevant if we build a DeX-style mode later.
- **TAU** — tempting because it is *Samsung's own* web UI library, MIT, and ships a
  mobile profile. But it is an ES5 widget engine last built on Node 6, tied to Tizen
  profiles, with no maintenance since 2019. Reading it is useful (it shows Samsung's
  own component decomposition); importing it would cost more than writing the shell.
- **Phosh / Plasma Mobile / Lomiri / GNOME Shell Mobile** — real phone shells, but
  GTK/Qt/Wayland; they cannot run in a browser. Take gesture and state ideas only.
- **Kvaesitso** — GPL-3.0. Reading is fine; copying code or assets into a
  non-GPL product is not.
- **Lawnchair** — its `LICENSE.txt` is Apache-2.0, inherited from AOSP and extended
  with a Lawnchair copyright line, so it is licence-compatible with us. It is still
  a Java/Android launcher, so the value is behavioural, not copy-paste; individual
  files can carry their own headers, so check before lifting anything.
- **One UI itself** — proprietary. Study screenshots and behaviour. Do not copy
  Samsung One UI Sans, icon art, wallpapers or any extracted asset.

---

## 6. Licence red lines

| Licence | Can we copy code/CSS/assets? | Obligation |
| --- | --- | --- |
| MIT, BSD-2/3 | Yes | Keep copyright + licence text |
| Apache-2.0 | Yes | Keep `NOTICE` and licence text; state changes |
| GPL-2/3 | No (for this project) | Derivative must be GPL |
| LGPL | Linking only | Relinkable, notice |
| AGPL | No | Network use triggers source publication |
| Proprietary (One UI) | No | Study only |

Verdict: the whole "build with" list above is MIT/Apache-2.0, so nothing here
forces a licence change on Lumen.

---

## 7. The five moves, in order of "feels like an OS" per unit of work

**M1 — Continuous chrome.** One status bar + nav handle component that mounts once,
above every screen and every app, changing only tint and content. Kills the
per-screen header duplication. Proof: a gate check that the chrome node is not
re-created when the screen changes.

**M2 — Motion tokens.** Six tokens from §4.3 in `studio.css`, applied to screen
changes, sheet opens, tile toggles, focus rings. Proof: no `ease`/`ease-in-out`
literals left in transition declarations.

**M3 — Scheme, not accent.** `material-color-utilities` tone ramps per palette.
Proof: selecting a palette changes ink, paper, surface and accent; a gate check
asserts at least four resolved token values differ.

**M4 — The app layer.** This is the missing half of the OS: drawer as a state with
a scrim, an app surface that opens from the tapped icon (shared-element), recents as
a horizontal stack, back gesture. Proof: open → recents → home round trip, with the
same app card visible in both.

**M5 — Icon law.** One grid (`DeviceProfile`-style: cell, padding, icon size, label
size, indicator height), Material Symbols for system glyphs, Lawnicons for apps.
Proof: icon tops, label baselines and row gaps identical across a long label and a
short one.

M4 is the one that changes the answer to "is this an OS". M1–M3 are what make the
existing screens stop feeling like a design tool.

---

## 8. What "close to One UI 9" concretely means

Verified behaviour of One UI 9 (Android 17, rolled out from 16 Sep 2026), all of it
cheap to mirror honestly:

- Quick panel tiles are **borderless**; sliders are **thicker**; sliders and the
  media player are **resizable/reorderable**; dark mode and sound mode are their own
  buttons rather than being glued to a slider end.
- The media player's **waveform matches the album artwork**.
- Lock-screen clocks **adapt to the wallpaper**, and wallpaper setup auto-positions
  so the clock and widgets do not sit on the subject.
- Widgets can be reshaped and blended toward the wallpaper.
- Motion is described as "smoother" rather than redesigned — i.e. the Expressive
  spring timing, not new choreography.

None of these need Samsung code. They need a token system, a real grid, and an app
layer.

---

## 9. Drop-in audit (measured 13 Nov 2026)

Everything below was opened, not just cited. "Contents" is what is actually in the
archive or on the CDN, not what the README promises.

| Artifact | Licence | What is actually inside | Verdict |
| --- | --- | --- | --- |
| [SamsungInternet/OneUI-Web](https://github.com/SamsungInternet/OneUI-Web) | **MIT** | 22 component stylesheets (`_appbar`, `_toggle`, `_tab`, `_slider`, `_dialog`, `_bubble`, `_toast`, `_menu`…), light + dark themes, an `_easings` util, icons and fonts. 76 files. Last commit Oct 2020 → One UI 2/3. | **Real One UI CSS, from Samsung.** Correct component inventory and class naming; wrong era visually. Take the structure, restyle. |
| [lavazlife/one-ui-kit-galaxy](https://github.com/lavazlife/one-ui-kit-galaxy) | MIT | Style Dictionary token JSON + `components/*` folders that contain **only `README.md`**. Tokens are Material 2 defaults (`#1976D2`, `#42A5F5`, 8 px grid, five shadow levels). | Claims One UI 8/8.5/9, ships M2 scaffolding. **Do not rely on it.** |
| [beercss 5.0.3](https://github.com/beercss/beercss) | MIT | 88 KB CSS, **53 custom properties**, `surface-container` roles (38 uses), ripple, shape utilities, no build step. Nine plain `ease` transitions; the "M3 Expressive" claim is **not** in the shipped file. | Best drop-in component base for a no-bundler page. Motion and type scale are ours to add. |
| [material-dynamic-colors 1.1.4](https://www.npmjs.com/package/material-dynamic-colors) | MIT | 52 KB standalone; generates a full theme from a seed colour, an image or a file. | **Adopt.** This is the palette bug fix, already written. |
| [payrafay46-ui/MEUI](https://github.com/payrafay46-ui/MEUI) | **none** | 8 CSS + 8 JS files, pure vanilla: boot, lock screen with PIN shake, home pager, dock, control centre with sliders and media, spring app-open, and a `scale.js` that handles device scaling. | Best behavioural reference in our exact medium. **No licence file, so read-only** — no copying. |
| [chukjosh/IOS-and-Android-on-the-Web](https://github.com/chukjosh/IOS-and-Android-on-the-Web) | MIT | Next.js: lock screen, notification panel, home pages, app drawer. | MIT, but generic Material rather than One UI. |
| [vaul](https://github.com/emilkowalski/vaul) / [@monetr/vaul](https://monetr.github.io/vaul) / Base UI Drawer | MIT | React sheet with snap points, velocity dismiss, keyboard and safe-area handling. Original vaul is unmaintained; the fork and Base UI are maintained. | For `src/os` (React), not the vanilla mockup. |
| [use-gesture](https://github.com/pmndrs/use-gesture) | MIT | Drag/pinch/wheel gestures with velocity, vanilla and React builds. | For shade and recents gestures. |

### What that means, plainly

There is **no drop-in One UI 9 shell** — nobody has published one — but there are three
things worth installing today and one worth reading closely:

1. **material-dynamic-colors** — seed → full theme. Ends "palette only changes the accent".
2. **Beer CSS** — M3 components with no build step, if we want them instead of hand-rolling.
3. **Base UI Drawer / @monetr/vaul + use-gesture** — the drag physics for shade, recents and sheets in `src/os`.
4. **Samsung's OneUI-Web** — read it for the component inventory Samsung itself chose; don't ship its 2020 look.

Still nobody's: One UI 9 motion, the app layer, recents, and the back stack. Those
stay ours.

---

## 10. Sources

- [Samsung — One UI 9 rollout](https://news.samsung.com/global/samsung-begins-official-rollout-of-one-ui-9-bringing-the-latest-galaxy-experiences-to-more-devices)
- [Samsung — What's new in One UI 9](https://www.samsung.com/us/apps/one-ui)
- [9to5Google — Galaxy devices on Android 17](https://9to5google.com/samsung-galaxy-android-17-update-list)
- [SammyGuru — One UI 9 features](https://sammyguru.com/one-ui-9-features/)
- [Engadget — One UI 9 quick panel changes](https://www.engadget.com/2279220/samsung-galaxy-one-ui-9-features-you-should-use)
- [Material 3 — motion specs (spring → curve table)](https://m3.material.io/styles/motion/overview/specs)
- [Material 3 — motion overview](https://m3.material.io/styles/motion)
- [Material Web — maintenance notice](https://m3.material.io/develop/web)
- [material-color-utilities](https://github.com/material-foundation/material-color-utilities)
- [Material Symbols guide](https://developers.google.com/fonts/docs/material_symbols)
- [Gaia (Firefox OS UI)](https://github.com/mozilla-b2g/gaia)
- [Vulpes OS — Gaia on modern Gecko](https://vulpes-os.org/)
- [AOSP Launcher3](https://android.googlesource.com/platform/packages/apps/Launcher3/)
- [AOSP Launcher3 structure notes](https://aospbooks.github.io/aosp-internal-book/48-launcher3)
- [AOSP SystemUI structure notes](https://aospbooks.github.io/aosp-internal-book/48-systemui)
- [Samsung TAU](https://github.com/Samsung/TAU) · [TAU docs](https://samsung.github.io/TAU/)
- [Lawnicons](https://github.com/LawnchairLauncher/lawnicons) · [Lawnchair](https://github.com/LawnchairLauncher/lawnchair)
- [Kvaesitso](https://github.com/MM2-0/Kvaesitso)
- [Enact (webOS)](https://github.com/enactjs/enact)
- [Phosh](https://phosh.mobi/) · [Plasma Mobile](https://github.com/KDE/plasma-mobile)
