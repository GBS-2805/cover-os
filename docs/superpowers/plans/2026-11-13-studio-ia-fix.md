# Studio UI Information-Architecture Fix Implementation Plan

> **SUPERSEDED** by `2026-11-13-os-shell-pass.md`. This plan assumed a fixed
> navigator/inspector column layout, which was rejected. The screen-switcher and
> canonical-naming decisions below still hold; the layout and library tasks do not.
> Kept for the record.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Studio mockup explain itself: one stable document, one surface switch, one persistent screen switch, a contextual inspector, and a library whose categories and counts match what its controls actually do.

**Architecture:** Keep the existing static HTML/CSS/vanilla-JS mockup and its real 948 × 1048 / 948 × 2106 geometry. Remove duplicate navigation instead of adding more chrome. Split the inspector into `Inspect` (selected layer and data), `Theme` (global tokens), and `Motion` (global motion). Rename and prune the library so every category names its real effect. Preserve the editorial visual language and the no-fake-data rules.

**Tech Stack:** HTML, CSS, vanilla JavaScript, Node verification scripts, Sites preview deployment.

**Spec:** `docs/studio-2-plan.md` (editor principles and scope model), `docs/mockup-current.md` (current truth/provenance contract), `docs/truth-brief.md` (no invented data).

## Global Constraints

- Production `src/os` is untouched. This is the mockup reference only.
- Cover geometry is `948 × 1048`; inner geometry is `948 × 2106` on the physical `1080 × 2400` panel.
- No invented weather, battery, notifications, media, system toggles, dates, counts or save claims.
- The masthead headline and supporting line remain read-only system date values. Do not reintroduce free-text date or headline inputs.
- Native Android surfaces stay labelled native-only. Do not add fake Wi-Fi, Bluetooth, Focus, brightness, volume or media controls.
- Keep the current visual language: paper/graphite shell, editorial display type, mono metadata, one signal accent, real artboards. This is an IA repair, not a restyle.
- Do not modify unrelated files already dirty in the worktree.
- Only the mockup preview site may be deployed in this plan. Do not run the production Lumen release pipeline.

## Review Focus

These are the failure modes most likely to survive a shallow implementation:

- Selecting `Lock screen` or `Quick settings` must not leave Home's Masthead/Weather/Apps content in the inspector.
- Changing `columns` must change both the handoff copy and the handoff grid graphic; a static 12-bar graphic is a failure.
- A palette card must not promise four colours while changing only the accent. The category name and the rendered effect must agree.
- At 320 px, the screen switcher, undo/redo, handoff and the selected-layer inspector must remain reachable, and no control may be 26 px tall.
- The handoff must not claim that every change is scoped when most theme controls are global.

---

### Task 1: Collapse the navigation to one document, one surface axis, one screen axis

**Files:**
- Modify: `mockups/studio-revamp/index.html`
- Modify: `mockups/studio-revamp/studio.css`
- Modify: `mockups/studio-revamp/studio.js`
- Test: `scripts/verify-mockup.mjs`

**Interfaces:**
- Consumes: `SURFACE_MODES`, `SCREENS`, `switchScreen(id)`, `setSurface(id)`.
- Produces: `DOCUMENT_NAME = "Lumen OS"`, `#screenSwitcher`, `renderScreenSwitcher(): void`.
- Removes: `#surfaceList`, `#frameList`, `#frameCount`, `#filmMeta`, `renderFrames()`, `renderSurfaces()`'s screen-list rendering, `.filmstrip` markup and its duplicate screen navigation.

- [ ] **Step 1: Add failing static checks for the target structure**

In `scripts/verify-mockup.mjs`, add checks that assert:

```js
assert(html.includes('id="screenSwitcher"'), 'persistent screen switcher missing')
assert(!html.includes('id="surfaceList"'), 'duplicate Frames list still present')
assert(!html.includes('id="frameList"'), 'duplicate filmstrip still present')
assert(!html.includes('id="filmMeta"'), 'duplicate filmstrip metadata still present')
assert(!html.includes('V</kbd> select'), 'false V shortcut still advertised')
assert(runtime.includes('const DOCUMENT_NAME = "Lumen OS"'), 'document name is not stable')
```

- [ ] **Step 2: Run the gate and confirm it fails**

Run: `node scripts/verify-mockup.mjs`
Expected: FAIL on the new structure checks.

- [ ] **Step 3: Replace the navigation markup**

In `index.html`:

- Set the document title in `.doc-name` to a static `Lumen OS` value; the button still opens the command palette.
- Keep the topbar `Cover` / `Inner` surface switch. Change `SURFACE_MODES` so the inner surface's canonical `name` is `Inner` everywhere (`frame` captions, inspector meta, handoff, payload); keep `Inner display` only as the descriptive label and `1080 × 2400` as the physical panel.
- Remove the `Frames` list from the navigator. The navigator becomes **Layers** only, followed by the existing Library/Handoff footer.
- Remove `.filmstrip` and its `Frames` heading from the workspace.
- Add a persistent screen switcher to `.canvas-bar`:

```html
<div class="screen-switcher" id="screenSwitcher" role="tablist" aria-label="Screen">
  <button role="tab" data-screen-switch="home">Home</button>
  <button role="tab" data-screen-switch="lock">Lock</button>
  <button role="tab" data-screen-switch="shade">Quick settings</button>
</div>
```

- The canvas breadcrumb keeps the surface and dimensions only. The screen switcher is the only screen label.
- Update `#surfaceSize` to show `948 × 1048` or `948 × 2106`, with the physical panel disclosed in the handoff, not duplicated in every bar.

- [ ] **Step 4: Implement the screen switcher and stable document name**

In `studio.js`:

```js
const DOCUMENT_NAME = "Lumen OS"
```

- Replace `renderSurfaces()` with `renderScreenSwitcher()`.
- `renderScreenSwitcher()` must set `aria-selected` and `is-active` from `state.screen`.
- On click of `[data-screen-switch]`, call `switchScreen(screenId)`.
- Change `SURFACE_MODES` to use `name: "Inner"` for the inner surface; no visible `This Phone` label remains.
- Remove `renderFrames()` and all `frameList`/`surfaceList` lookups.
- Set `#docName` to `DOCUMENT_NAME` in `syncControls()`.
- Update `#frameCount` references; use the existing layer count only.
- Update `#filmMeta` references; remove them.
- Keep `SCREENS` as the single source for screen names and order. Set the third screen to `{ id: "shade", name: "Quick settings" }`; `shade` remains only the internal state id and `data-screen` value.

- [ ] **Step 5: Adjust CSS for the simpler shell**

In `studio.css`:

- Remove `.filmstrip` layout and styles.
- Make `.workspace` fill the new vertical space; the canvas gets the removed filmstrip height.
- Add `.screen-switcher` as a compact, centered segmented control in `.canvas-bar`.
- Keep the topbar surface switch and the canvas screen switch physically separate and visually distinct.
- At `max-width: 760px`, the screen switcher remains visible and occupies the center of the canvas bar; do not hide it.
- Keep the existing artboard zoom and fit calculations working with the taller canvas.

- [ ] **Step 6: Run the gate and a navigation check**

Run:

```bash
node scripts/build-mockup.mjs
node scripts/verify-mockup.mjs
```

Expected: all checks pass.

Browser check at 1440 and 400:

- `Cover → Inner → Cover` changes the artboard.
- `Home → Lock → Quick settings` changes the screen.
- The selected screen is visually indicated in `#screenSwitcher`.
- The filmstrip and duplicate Frames list are gone.

---

### Task 2: Replace Design/Content with Inspect/Theme/Motion

**Files:**
- Modify: `mockups/studio-revamp/index.html`
- Modify: `mockups/studio-revamp/studio.js`
- Modify: `mockups/studio-revamp/studio.css`
- Test: `scripts/verify-mockup.mjs`

**Interfaces:**
- Consumes: `state.screen`, `state.selection`, `LAYERS`, `getLayerMeta()`, `setInspectorTab(tab)`.
- Produces: `activeTab: "inspect" | "theme" | "motion"`, `renderInspectContent(): void`, `#inspectContent`, `#layerPosition`.
- Removes: the `Content` tab and its always-Masthead panel.

- [ ] **Step 1: Add failing checks for the new inspector contract**

Add to `scripts/verify-mockup.mjs`:

```js
assert(html.includes('data-inspector-tab="inspect"'), 'Inspect tab missing')
assert(html.includes('data-inspector-tab="theme"'), 'Theme tab missing')
assert(!html.includes('data-inspector-tab="content"'), 'Content tab still present')
assert(html.includes('id="inspectContent"'), 'selection-specific inspector content missing')
assert(runtime.includes('renderInspectContent'), 'selection-specific renderer missing')
```

- [ ] **Step 2: Run the gate and confirm it fails**

Run: `node scripts/verify-mockup.mjs`
Expected: FAIL on inspector checks.

- [ ] **Step 3: Split the inspector panels**

In `index.html`:

- Tabs become `Inspect`, `Theme`, `Motion`.
- `Inspect` contains:
  - a selection scope line, e.g. `Home / Weather card`,
  - `#inspectContent`, populated per selected layer,
  - the existing Position X/Y and Opacity controls as `#layerPosition`.
- `Theme` contains the current global sections: Surface, Composition, Typeface, Guides.
- `Motion` keeps presets, speed, a preview of the selected layer, and the reduced-motion toggle.
- Delete the old `Content` panel.
- Move the old Meter/date, Weather and Apps content into named wrappers used by `renderInspectContent`:
  - `#inspectMasthead`
  - `#inspectWeather`
  - `#inspectApps`
  - `#inspectClock`
  - `#inspectNative`
  - `#inspectPreviewControls`

- [ ] **Step 4: Implement `renderInspectContent()`**

In `studio.js`, `renderInspectContent()` must select exactly one content wrapper based on `state.screen` and `state.selection`:

| Screen / layer | Inspect content |
| --- | --- |
| Home / Masthead | Headline and supporting line previews, read-only system date helper |
| Home / Weather card | Weather provenance, location action, unit action |
| Home / Built-in apps | Three built-in app rows and source labels |
| Home / Dock | The same app list, plus a `Dock` explanation |
| Lock / Clock | Current time and date, read-only |
| Lock / Native notification state | Native-only explanation; no fake notification |
| Quick settings / Preview controls | A short explanation that these controls preview global appearance, with a button that switches to Theme |
| Quick settings / Native system state | Native-only explanation; no fake controls |

Rules:

- `Inspect` never shows global type/composition/guide controls.
- The selected layer name is in the header; the screen/layer path is visible as scope metadata.
- `#contentAppsMeta` becomes `3 built-in apps` (not `3 visible`). If the Apps layer is hidden, say `Apps layer hidden` rather than claiming visibility.
- Selecting a layer sets `activeTab = "inspect"` and calls `renderInspectContent()`.
- Switching screens keeps `activeTab = "inspect"` and rerenders the selected screen's first layer.
- On mobile, tapping a layer opens the inspector on Inspect, not Surface.
- `Theme` remains global across screens and surfaces; add a visible `Global` kicker so the scope is explicit.

- [ ] **Step 5: Remove the fake three-track timeline**

Replace the fixed `Masthead / Weather / Apps` timeline rows with a single preview row for the selected layer:

```html
<div class="timeline-track"><span id="motionTrackLabel">Masthead</span><i class="timeline-bar"></i></div>
```

`renderInspectContent()` or `syncControls()` updates `#motionTrackLabel` from the selected layer. The play button animates the selected layer and the preview card; do not imply that three independent tracks are being edited. Label the section `Preview selected layer`, not `Timeline`.

- [ ] **Step 6: Run the gate and browser acceptance**

Run:

```bash
node scripts/build-mockup.mjs
node scripts/verify-mockup.mjs
```

Browser checks:

- Select Lock → Clock: Inspect shows Clock time/date, not Masthead/Weather/Apps.
- Select Weather: Inspect shows weather only.
- Select Masthead: Inspect shows date previews only.
- Select Quick settings → Preview controls: Inspect explains that appearance is global and links to Theme.
- Switch to Theme: Surface/Composition/Typeface/Guides are visible and global.
- At 400 px, tapping any layer opens Inspect on the relevant content, not Surface.

---

### Task 3: Make the library taxonomy honest

**Files:**
- Modify: `mockups/studio-revamp/index.html`
- Modify: `mockups/studio-revamp/studio.css`
- Modify: `mockups/studio-revamp/studio.js`
- Test: `scripts/verify-mockup.mjs`

**Interfaces:**
- Consumes: `PATTERNS`, `MOTIFS`, `TYPE_CARDS`, `PALETTES`, `state.pattern`, `state.motif`, `state.font`, `state.accent`.
- Produces: `ASSET_COUNT`, `TYPE_CARDS` with six faces, `ACCENTS` replacing the palette strip, `data-accent-apply`.
- Removes: `PLUGINS`, `NONE_COUNT`, the `Add-ons` library tab, `#navAddonCount`, and the four-colour palette promise.

- [ ] **Step 1: Add failing library checks**

Add to `scripts/verify-mockup.mjs`:

```js
assert(html.includes('data-library-tab="motifs"'), 'Motifs tab missing')
assert(html.includes('data-library-tab="display"'), 'Display faces tab missing')
assert(html.includes('data-library-tab="accents"'), 'Accents tab missing')
assert(!html.includes('data-library-tab="shapes"'), 'Shapes label still present')
assert(!html.includes('data-library-tab="addons"'), 'Add-ons library tab still present')
assert(!html.includes('id="navAddonCount"'), 'Add-ons footer count still present')
assert(runtime.includes('const ASSET_COUNT'), 'asset count is not explicit')
```

- [ ] **Step 2: Run the gate and confirm it fails**

Run: `node scripts/verify-mockup.mjs`
Expected: FAIL on the new taxonomy checks.

- [ ] **Step 3: Rename and prune the library**

In `index.html` and `studio.js`:

- `Patterns` keeps the eight real patterns. `None` becomes a **Clear pattern** action in the section header, not an inventory card.
- `Shapes` becomes `Motifs` with the six real motifs. `None` becomes **Clear motif**.
- `Typefaces` becomes `Display faces`; include all six display choices, including IBM Plex Mono. It must match `#fontSelect`.
- `Palettes` becomes `Accents`; each card shows one accent swatch, its name and hex. Remove the four-colour strip because only the accent is applied.
- Remove the `Add-ons` tab and footer count. Guide toggles remain in Theme → Guides; reduced motion remains in Theme and Motion.
- The library has four tabs: `Patterns`, `Motifs`, `Display faces`, `Accents`.

- [ ] **Step 4: Replace the counts**

Define:

```js
const ASSET_COUNT = PATTERNS.filter((item) => item.id !== "none").length
  + MOTIFS.filter((item) => item.id !== "none").length
  + TYPE_CARDS.length
  + ACCENTS.length
```

Target: `8 + 6 + 6 + 6 = 26`.

- `#libraryMeta` becomes `26 assets`.
- `#navLibraryCount` becomes `26`.
- Remove `#navAddonCount`.
- Remove Add-ons from command-palette commands and handoff counts.
- `handoffPayload.counts` becomes `{ assets: 26 }` or equivalent; do not keep a misleading `materials` count.

- [ ] **Step 5: Implement the accent behavior**

- Rename `PALETTES` to `ACCENTS`.
- Apply `state.accent = accent.accent` only; the card label and single swatch must match that behavior.
- Use `data-accent-apply` and a handler that calls `commit()` and toasts `Accent: Name`.
- Keep the existing six accent colours; do not introduce unused palette roles.

- [ ] **Step 6: Update library counts and card checks in the gate**

Assert:

```js
assert(/data-library-tab="patterns"/.test(html))
assert(/data-library-tab="motifs"/.test(html))
assert(/data-library-tab="display"/.test(html))
assert(/data-library-tab="accents"/.test(html))
assert(!/data-library-tab="addons"/.test(html))
assert(/const ASSET_COUNT =/.test(runtime))
```

Browser checks:

- Four tabs only.
- Counts are 8, 6, 6, 6.
- The header and footer say 26.
- Applying `Ember` changes only the accent; there is no four-colour promise.
- `IBM Plex Mono` appears in both the library and the display-face select.

---

### Task 4: Make the handoff, shortcuts and document identity truthful

**Files:**
- Modify: `mockups/studio-revamp/index.html`
- Modify: `mockups/studio-revamp/studio.js`
- Test: `scripts/verify-mockup.mjs`

**Interfaces:**
- Consumes: `state.columns`, `MOTION`, `DOCUMENT_NAME`, `SURFACE_MODES`.
- Produces: `#handoffCalm`, `#handoffQuick`, dynamic `#handoffGrid`, stable `handoffPayload.name`.

- [ ] **Step 1: Add failing truth checks**

Add to `scripts/verify-mockup.mjs`:

```js
assert(!runtime.includes('Array.from({ length: 12 }'), 'handoff grid still hardcoded to 12')
assert(html.includes('id="handoffCalm"'), 'Calm motion value is not data-bound')
assert(html.includes('id="handoffQuick"'), 'Quick motion value is not data-bound')
assert(!/Every change is scoped/.test(html + runtime), 'false scoping claim remains')
assert(runtime.includes('const DOCUMENT_NAME = "Lumen OS"'), 'document name is unstable')
```

- [ ] **Step 2: Run the gate and confirm it fails**

Run: `node scripts/verify-mockup.mjs`
Expected: FAIL on handoff truth checks.

- [ ] **Step 3: Make the handoff grid follow the column setting**

In `renderHandoff()`:

- Render exactly `state.columns` bars:

```js
grid.innerHTML = Array.from({ length: state.columns }, () => "<i></i>").join("")
grid.style.setProperty("--grid-columns", state.columns)
```

- Update the CSS so `#handoffGrid` uses `grid-template-columns: repeat(var(--grid-columns, 12), 1fr)`.
- Verify at `columns = 4`: copy says 4, graphic has four bars.

- [ ] **Step 4: Bind the motion values**

In `index.html`, replace the static motion spec values with:

```html
<span>Calm</span><b id="handoffCalm">1200 ms · cubic-bezier(.2,.8,.2,1)</b>
<span>Quick</span><b id="handoffQuick">420 ms · cubic-bezier(.2,.9,.1,1)</b>
```

In `renderHandoff()`:

```js
setText("#handoffCalm", `${MOTION.calm.duration} ms · ${MOTION.calm.curve}`)
setText("#handoffQuick", `${MOTION.quick.duration} ms · ${MOTION.quick.curve}`)
```

The Calm curve must be `cubic-bezier(0.2, 0.8, 0.2, 1)`, not the Editorial curve.

- [ ] **Step 5: Remove the false claims and unstable document name**

- Replace the handoff “Every change is scoped” sentence with: “Global theme tokens and per-layer position/opacity are separate scopes. Undo covers design changes.”
- Remove “one cascade” from the handoff copy; the state is a flat document.
- Set `DOCUMENT_NAME = "Lumen OS"` and use it for `#docName` and `handoffPayload.name`.
- Keep the masthead headline as the current weekday; do not derive the document name from the date.
- Remove the `V select` hint from `.canvas-foot`. Keep `G guides` and `⌘K commands`; V has no handler.
- Update the handoff footer and surface labels to `Cover` / `Inner` consistently. No visible “This Phone” label.

- [ ] **Step 6: Run the gate and browser checks**

Run:

```bash
node scripts/build-mockup.mjs
node scripts/verify-mockup.mjs
```

Browser checks:

- Set columns to 4 and open Handoff: four bars, copy says four.
- Set columns to 8: eight bars.
- Inspect the motion spec: Calm uses `.2,.8,.2,1`.
- Topbar document name remains `Lumen OS` after reload and after the date changes.
- Canvas footer has no `V select`.
- No visible `This Phone` label anywhere; `Inner` is canonical.

---

### Task 5: Make mobile an editor, not a cropped desktop shell

**Files:**
- Modify: `mockups/studio-revamp/studio.css`
- Modify: `mockups/studio-revamp/index.html`
- Modify: `mockups/studio-revamp/studio.js`
- Test: `scripts/verify-mockup.mjs`

**Interfaces:**
- Consumes: `#screenSwitcher`, `.rail-tools`, `.rail-bottom`, `selectLayer()`, `setZoom()`.
- Produces: mobile screen switching, 44px targets, visible undo/redo at 320, command access, inspector opening on Inspect.

- [ ] **Step 1: Add failing mobile checks**

Add to `scripts/verify-mockup.mjs`:

```js
assert(/@media \(max-width: 760px\)[\s\S]*\.screen-switcher/.test(css), 'mobile screen switcher is hidden')
assert(!/\.history-actions \{ display: none; \}/.test(css), 'undo/redo still disappear at 320')
assert(!html.includes('class="rail-tools rail-bottom"'), 'duplicate bottom rail is still present')
assert(html.includes('class="rail-tools"'), 'main tool rail missing')
```

- [ ] **Step 2: Keep the primary controls reachable**

- Keep `#screenSwitcher` visible in the canvas bar at 320, 400 and 760.
- Remove the duplicate `.rail-bottom`; move its Command action into `.rail-tools` so it is available on mobile. Keep the topbar Handoff action; do not keep a second Handoff in the rail.
- Present remains reachable from the command palette.
- Do not hide `.history-actions` at 390; reduce icon width/gap so Undo/Redo remain at 320.
- The topbar at 320 must have: brand mark, Cover/Inner, Undo, Redo, Handoff. Save state and document name may remain hidden.
- The canvas bar at 320 must have: screen switcher, zoom controls. Overlay buttons may remain hidden.

- [ ] **Step 3: Raise touch targets**

At `max-width: 760px`:

- `.rail-button` becomes at least `44 × 44`.
- `.scope-switch button` becomes at least `40 px` high; the whole scope control at least `44 px`.
- `.button` and `.handoff` actions become at least `40 px` high; primary actions 44 px.
- Layer rows become at least `40 px` high.
- Inspector tabs become at least `44 px` high.
- Range thumbs stay at least `18 px`; select controls at least `40 px`.

- [ ] **Step 4: Make selected-layer inspection the mobile default**

- `selectLayer()` sets `activeTab = "inspect"` before opening the mobile inspector.
- `compactInspector()` opens the selected content group first; Position is the next group.
- Tapping a layer must not open Surface or Theme first.
- The inspector close button and sheet grip remain visible and usable.

- [ ] **Step 5: Allow inspection of the zoomed artboard**

- Add a `canvas.is-zoomed` state when `readZoom()` is above the fit zoom.
- At mobile, allow `.canvas` to scroll (`overflow: auto`) in that state; keep the artboard centered when it fits.
- Do not clip the inner display with no way to pan when the user zooms in.
- Keep the fit button working.

- [ ] **Step 6: Verify at 320 and 400**

Browser checks:

- 320: screen switcher visible; Cover/Inner visible; Undo/Redo visible; Handoff visible.
- 400: tap Weather; inspector opens on Inspect with weather content.
- 400: tap Lock then Clock; inspector shows Clock, not Masthead.
- 320: no horizontal overflow in the topbar or canvas bar.
- 320: rail buttons and scope switch are at least 40–44 px.
- Zoom in on the inner surface; confirm the canvas can be panned/scrolled rather than clipped.

---

### Task 6: Verification, screenshots, docs and preview deployment

**Files:**
- Modify: `scripts/verify-mockup.mjs`
- Modify: `docs/mockup-current.md`
- Modify: `docs/mockup-parity.md`
- Modify: `docs/mockup-stale.md`
- Modify: `docs/truth-brief.md` only if a truth rule changed
- Modify: `mockups/studio-revamp/screenshots/*.png`

**Interfaces:**
- Consumes: the final build output and preview site.
- Produces: a passing gate, current screenshots, current docs, and an anonymously verified preview.

- [ ] **Step 1: Run the full gate**

```bash
node scripts/build-mockup.mjs
node scripts/verify-mockup.mjs
```

Expected: all checks pass. Record the final count.

- [ ] **Step 2: Browser acceptance at three widths**

At 1440:

- Surface switch works.
- Screen switcher works.
- Inspector Inspect/Theme/Motion scopes are distinct.
- Library has four honest tabs and 26 assets.
- Handoff grid follows columns.
- No false `V select`, `This Phone`, or “every change is scoped” text.

At 400 and 320:

- Screen switcher remains visible.
- Undo/Redo and Handoff remain reachable.
- Tapping a layer opens the correct Inspect content.
- No control is below 40 px in the primary mobile path.
- The selected surface and screen are both visible.

- [ ] **Step 3: Rebuild and redeploy the preview**

- Build the canonical output.
- Deploy only the mockup preview site.
- Do not run the production release workflow or touch `src/os`.
- Verify anonymous root, CSS, JS, fonts and version JSON return 200 with expected content types.
- Verify the published preview status.

- [ ] **Step 4: Replace screenshots**

Capture clean current screenshots at:

- `1440 × 900` cover
- `1440 × 900` inner
- `400 × 699` cover
- `400 × 699` inspector open on a selected layer
- optionally `320 × 699` topbar/screen switcher

Use a cleared local state so no prior drag offsets or saved weather contaminate the captures.

- [ ] **Step 5: Update current documentation**

Update:

- `docs/mockup-current.md`: gate count, deploy receipt, new IA, library counts, mobile behavior, screenshots.
- `docs/mockup-parity.md`: surface switch naming, screen switch, inspector scopes, library categories, handoff counts.
- `docs/mockup-stale.md`: remove references to filmstrip/Frames/Add-ons as current categories.

- [ ] **Step 6: One completion notification**

After the preview is verified and all docs/screenshots are current, send exactly one notification. Do not send another for intermediate work.

---

## Self-Review Against the Critique

- **Inspector scope confusion:** Task 2 removes global controls from Inspect and routes selection to the correct content.
- **Content tab misnomer:** Task 2 removes the tab and makes selection data explicit.
- **Motion fake timeline:** Task 2 replaces three static tracks with one honest selected-layer preview.
- **Frames/filmstrip duplication:** Task 1 removes both duplicates and adds one persistent screen switcher.
- **Inner / This Phone naming:** Tasks 1 and 4 make `Inner` canonical everywhere.
- **Library categories/counts:** Task 3 renames Shapes, Palettes, Typefaces and Add-ons; removes None cards and duplicate counts.
- **Handoff truth errors:** Task 4 fixes dynamic grid bars, Calm curve, scoped claim and document identity.
- **V shortcut:** Task 1 removes the false hint.
- **Mobile hidden navigation and small targets:** Task 5 keeps screens, undo/redo and Handoff reachable and raises touch targets.
- **Date repetition / document name:** The date remains truthful; Task 4 stabilizes the document identity and Task 3 removes unnecessary duplication where it affects inventory.

## Out of Scope

- Porting any of this into `src/os` production.
- Adding a real vector-shape engine, image uploads, installed-app catalogue or native bridge UI.
- Adding new fonts, external services or dependencies.
- Replacing the editorial visual language.
