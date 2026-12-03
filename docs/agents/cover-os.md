# Cover OS — the editor brief

The reference for the cover editor is in the user's Drive, folder **Cover OS**
(`1sNl_uLjvJYFDwxd1LOTQkUvJ3ZVcZw0B`), and this file is its copy in the repo. Every Drive artifact for this
work belongs in that folder; do not create a sibling folder. Work from this, not from a plan written
inside the repo: the port's `plans/PLAN.md` records how the face was ported, and it is not the editor's
specification.

Provenance, checked 2026-11-28:

| Drive file | What it is |
| --- | --- |
| `Cover OS/Read me` (Google Doc, Lumen Editions folder) | the brief reproduced below |
| `Cover OS/cover-os-editor/index.html` | the living prototype, 4790 lines, build **b87**, md5 `e54822fb6f3ea2f80a8496177b0ba310` |
| `Cover OS/cover-os-editor/serve.py` | static server, `no-store` so the phone never runs a stale page |
| `Cover OS/site/{manifest.json,index.js,public/index.html}` | Sites deploy; `public/index.html` is byte-identical to the editor file |
| `Cover OS/cover-os-handoff.md` | b87 state: invariants, storage key, tab names, open ends |
| `Cover OS/cover-os-asset-sheet.png` | 1938 × 8933; header: 40/40 blocks, 7 sections, 28 take live data, 27 controls, 482 checks, b87 |
| `Cover OS/cover-os-b87.zip` | the same tree, zipped |
| `Cover OS/*.jpg` (11, added 2026-11-28) | reference variants: `m3_dotmatrix`, `n4_tonal`, `f1_ink_data`, `f2_noise_style`, `f3_noise_to_gradient`, `f4_mesh_style`, `v1_aura`, `v3_poster`, `v4_speaker`, `v5_blueprint`, `v6_texture_library` |

The prototype is published as a preview build (`cover-os-editor-asxlv3-preview.freebuff.site`, badge b87).

## THE IDEA

The editor should feel like a toy and work like a tool: pieces snap together, every change shows up live, and
the controls are simple sliders with numbers. Use as few words as possible on screen and let pictures do the
explaining.

## SCREENS

- Cover screen: **948 × 1048 px**. Nothing goes in the camera area (bottom right, about `x > 500` and
  `y > 815`). Safe margin: keep every item at least **36 px** from all screen edges (the corners are rounded).
- Widgets sit on a **6 × 6 grid** inside `x 36–912`, `y 36–800` (**14 px gaps**, cells about **134 × 116**,
  card corners 34–40 px).
- The dock sits bottom left (`x 36–482`, `y 826–1008`): **8 apps in 2 rows of 4**. The arrangement is
  configuration (`DOCK.cols` × `DOCK.rows` in `src/os/cover/geometry.ts`), so a face can change it later
  without touching the renderer.
- Use the same safe margin in every theme and layout.
- Quick edit happens on the cover: long-press a widget to move or resize it, or to open a small style sheet.
- The full editor opens full screen on the main display (1080 × 2520).

## FULL EDITOR LAYOUT (main screen)

1. **Top bar**: back, a **Cover / Main** switch (which screen you're editing), and a **Play** button that
   previews it live.
2. **A big live preview**, the full width of the screen and about the real size of the cover. Tap a piece to
   select it, and it gets an orange outline. In edit mode, a dashed orange line shows the safe margin, and
   pieces snap inside it. Tap empty space to select the background.
3. **A bottom sheet** under the preview with 4 tabs: **Style, Data, Pieces, Do**. Drag it up for more room.
4. **A bottom bar** with **Shuffle, Undo, Redo, Done**.

## THEME

A theme sets the palette, fonts, corner radius and photo treatment for every widget, so everything looks like
one family. **Shuffle** remixes colours only inside the current theme.

- **Ink** (default): black `#121212`, paper `#ECEAE2`, orange `#FF5C30`. Inter for text, Space Mono for small
  labels. Photos get a duotone, black to orange.
- **Clay**: soft light grey `#E2E2E0`, raised and pressed surfaces, dark grey text, and orange only for things
  that are on (toggles, active values, play).
- **Also**: Paper, Sea, Bloom.
- The editor's own UI (top bar, sheet, bottom bar) stays dark and neutral in every theme so the cover stands
  out.

## PIECES TAB

A search box, then 3 Recent pieces as big picture tiles, then category buttons, each with an icon and one word.

- **Shapes**: Rectangle, Pill, Circle, Ring, Line, Polygon, Blob, Path
- **Text**: Text, Dot text (dot-matrix), Number, 7-segment, Marquee
- **Pictures**: Icon, Image, Pixel art
- **Displays**: Clock, Progress bar, Gauge, Graph/wave, Compass, Level, Bar meter, Page dots, Knob
- **Controls**: Button, Toggle, Slider, Stepper, Chips
- **Holders**: Group, Stack, Grid, Repeat (in a row or in a circle), Mask, Pages, Dock

## STYLE TAB

- Fill choices: **Solid, Gradient, Mesh, Noise, Image**. Every fill and style works on any piece and on the
  background. Nothing is tied to a theme or a face. Presets are optional starting points, and every value stays
  editable.
- Gradient: Linear, Radial and Sweep tiles, a colour-stop bar (drag stops, tap to add), and sliders for Angle
  and Grain.
- Mesh: 2 to 4 colour points dragged on the preview, preset swatches, sliders for Softness, Grain and Drift.
- Noise: an animated shader with picture tiles for FBM, Turbulence, Dents and Mod, plus Scale, Contrast and
  Flow. AGSL `RuntimeShader`, so it stays smooth at 120 Hz.
- At most 3 sliders show at once; everything else goes behind **More** (glow, outline, corners, shadow, blur,
  opacity, blend).
- Depth: Flat, Raised, Pressed, with Depth, Softness and Light. Works on any piece.
- Bars and rulers can have a triangle marker.

## DATA TAB (important rule)

Only show the data sources that fit the selected piece. Never list something the piece can't display. Show each
source as a tiny live preview of the piece itself — a mini ring filled to its value, a mini needle pointing at
its angle — with one word under it. Tapping a source previews it on the widget right away.

- **Numbers with a range** (Ring, Progress, Gauge, Bar): Battery, Steps (vs a goal), Fold (0–180°), Timer, Day
  progress, Sound level, Light. Add one **Full at** slider.
- **Angles** (Needle, Compass, Level): Heading, Fold, Tilt, Seconds.
- **Words** (Text, Dot text): Now playing, Weather, Date, Notifications count, Next alarm.
- **On/off** (Toggle, icon state): Charging, Open/closed, Hand wave.

Sources: hinge angle sensor (Fold), Hall sensor (open/closed), accelerometer (tilt, shake), rotation vector
(heading), proximity (wave), light, pressure, step counter, microphone level (permission), BatteryManager,
NotificationListenerService, MediaSession (now playing), Health Connect (sleep, heart rate, only if a watch
writes them). Leave a source out if the phone doesn't have it.

**What this repo ships (the Data pass):** the prototype's five sources — **Time, Date, Steps, Battery, Goal %** —
with its own `can` table as the fit rule (`src/os/cover/live.ts`), a **Full at** ceiling per bound piece, and a
one-second tick that only repaints when a reading changes. Fold, Heading, Light and Now playing are the phone's
sensors and wait for the native pass; the browser build simulates steps and reads the battery where the API
exists. A v7 `bind` migrates only when the pair fits, which is the prototype's own `bindOk` rule.

## DO TAB

- On tap, hold or swipe: Open app, Next page, Show/hide, Haptic, Flashlight, +1 / reset.
- Motion: None, Fade, Breathe, Tick, Follow, Morph, with one speed slider.
- Rules, written as short sentences: `IF battery < 20% then show the charge icon.` `WHEN fold is 60-120° then
  show the tent face.` `FROM 7:00 to 10:00 then show the morning page.` `ON hand wave then go to the next page.`

## SAVING

Save every layout as JSON: pieces, fills, data bindings and rules. Add Undo/Redo history, plus export/import
of the JSON file.

## BUILD ORDER (stop after each step so it can be tested on the phone)

1. **Editor shell**: top bar, big preview, bottom sheet with the 4 tabs, bottom bar, and the **Ink** theme.
   Pieces: Rectangle, Pill, Text, Ring, Dot text, Image. — *built: `src/os/cover/Studio.tsx` + `cover/pieces.ts`;
   done, pending the phone test.*
2. Data tab with the fit rule and mini previews: Battery, Steps, Fold, Heading, Light, Now playing.
3. Style tab: Solid, Gradient, Mesh and Noise (shader) fills, Depth, the Clay theme, presets and **More**.
4. Do tab (taps, motion, rules), Shuffle, and the rest of the pieces.

Test case — the editor alone must be able to build these faces:

- (a) An animated Dents noise background with a list of pill labels, a clock pill and the dock.
- (b) Mesh-gradient cards: a wide Steps card with a dot-text ring, a Battery bar with a marker, Sound shown as
  dots, a Fold ruler and a Light card.
- (c) Clay: a raised clock card, a battery knob with a dot ring, a pressed weather pill, toggles, a Now playing
  card with a slider and round buttons, a Fold gauge, round app buttons and a pressed dock.
- (d) Face (a) with its background switched from Noise to Gradient in one tap, keeping every pill.

## The b87 prototype, where it has moved past the brief

The living prototype is the newest expression of the brief; where the two disagree, follow the prototype and
say so. What it adds:

- The sheet's tabs are **Face, Layers, Edit, +** (not Style/Data/Pieces/Do). The `+` is a 46 px plus button in
  a 3-column + 1 row tab bar, with an orange underline on the active tab.
- The sheet is **420 px** tall on a phone (`min(52% of the window, 420)`, floor 70), has a 22 px grab handle,
  and drops to a **70 px peek** whenever a piece is picked — tapping a block, a layer row, or adding one. The
  tab stays on Edit after a pick.
- The `+` tab is the block library: a category bar (Shapes 8, Text 5, Pictures 4, Patterns 3, Displays 6,
  Controls 8, Holders 6), a "Load block" tile, and a grid of preview tiles (~111 × 112 px at 390 px wide).
- A bottom bar of **Shuffle · Undo · Redo · Done**.
- Top bar: a **Cover / Main** segmented switch and a **Play** button beside a Back control.
- Storage key `coveros.editor.v7` in the prototype; this repo writes `lumen.cover.v1` and never writes the
  prototype's key.

## Invariants (from the handoff)

1. Cover canvas **948 × 1048**, **6 × 6**, cell **134 × 116**, gap **14**.
2. Camera keep-out `x > 500, y > 815` — nothing meaningful under the lens. The two lenses are at
   `(640, 918)` and `(800, 918)`, outer radius 58.5 on a 113 px glass disc, measured from the 948 × 1048
   sheet's own render; the placement test is nearest-point distance to a centre `< radius`, not the box.
3. Dock bottom-left, **8** slots in **2 rows of 4**, `x 36–482`, `y 826–1008`. The b87 prototype's
   `DOCK_LEN = 4` in one 460 × 144 row is superseded by the spec's two-row dock; slots fill row-major and
   the arrangement stays configuration, not a shape the renderer hard-codes. The panel fits the rows it
   fills — bottom-anchored, so four apps is one full 97 px row and eight is 182 px, never a half-empty row.
   Bottom-anchoring is the point: it holds the dock's bottom edge and the 40 px band (and the `Edit cover`
   control beside it) still while apps are added; anchoring at the top, `y 826`, would leave the empty space
   below instead.
4. Touch floor **44 × 44** in editor chrome. No clipped text, no horizontal overflow, at 360 px wide up.
5. Touch and mouse events only — no custom pointer framework, no hover-only affordances.
6. Motion stays minimal and short.
7. The asset sheet (`?sheet=1`) and audit table (`?audit=1`) keep working; the sheet self-check stays green.
8. Saved layouts live under a versioned key; never silently drop a user's saved document.
