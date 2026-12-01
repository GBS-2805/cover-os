# Studio 2.0 — reference-led editor revamp

Status: implemented in this pass, 2026-11-11. Revision: the starter shelf, the Studio shell,
its real live artboard, mode rail, region map, compare and inline lint are delivered; the
one-write-per-gesture transaction layer and the remaining hardening items stay open.
Reference: [“Minimal UI” on Are.na](https://www.are.na/share/XGUxrnC)
(21 blocks, 18 stills and 3 motion clips). The asset-shelf and shell sections record work that
is now in the worktree.

## 1. Verdict

**The visual level is achievable now. The editor experience needs a shell revamp, not an OS
rewrite. The full reference ceiling needs two things Lumen does not have yet: a composition
renderer and an asset library.**

| Dimension | Reachable? | What it takes |
| --- | --- | --- |
| Flat, editorial visual language — oversized type, mono microcopy, hairlines, one signal colour, full-bleed previews | **Yes, now** | CSS and a new Studio shell; no new dependency |
| Editor information architecture — modes, pinned live artboard, contextual inspector, scope stack | **Yes** | Replace the single scrolling stack of cards in `StudioApp.tsx` |
| Live preview of the real shell while editing | **Yes, with a spike** | Reuse the real screen components at a scaled size; isolate them read-only |
| Precise, tactile token controls — scrubbers, steppers, specimens, dials | **Yes** | A control layer plus one write transaction per gesture |
| Element-level direct manipulation on the artboard | **Partially** | Tap-to-focus known regions now; per-element pinning after the screen/component/element cascade |
| Layers, free placement, multi-select, Figma-like canvas | **No, not yet** | Requires the Phase 2 `LayoutDoc` renderer; do not fake it in the theme editor |
| Custom fonts, imagery, duotone/grain treatments | **Starter shelf shipped; full library no** | Four OFL fonts, six PD wallpapers and six generated patterns are bundled at 2.54 MB; arbitrary user assets and image treatments still need IndexedDB |
| Motion as a first-class authored surface | **Partially** | `ThemeDoc` has speed/spring/reduced; full transitions belong to `MotionDoc` (Phase 5) |

“Native editor” here means **Studio inside the Lumen WebView**, not an Android View hierarchy.
That distinction matters: the visual and interaction ceiling is HTML/CSS/React, so matching the
reference is a front-end problem, not an Android rewrite. A true Android-native editor would be a
separate product and is not recommended. Native-specific risks remain: 948 × 1048 cover space,
live-height inner display, touch targets, haptics through the existing `navigator.vibrate`
bridge, and WebView frame budget.

The current Studio is not close in *structure*. It is a 9-section vertical stack of dark glass
cards (`Colour`, `Shape`, `Type`, `Spacing`, `Motion`, `Wallpaper`, presets, pack, lint) with
four equal scope pills and no live canvas. The controls are competent, but the page behaves like
a settings form with a themed skin. The reference behaves like an instrument panel: the work is
visible, the controls are specific to the selection, and chrome stays out of the way.

**Decision: keep the OS, store, cascade, ThemeDoc and renderer. Replace the Studio shell and
control layer.** No new framework, router or state library.

## 2. What the reference actually establishes

The channel is a mood board, not a spec. Its consistent moves are more important than any one
screen:

| Reference group | Blocks | What it demonstrates | Translation for Studio |
| --- | --- | --- | --- |
| Editorial typography | MUTEK poster, index/step screen, terminal phone, magazine cover, “contexts” poster | Hierarchy from scale and spacing, not containers. Huge display type next to tiny mono captions. Asymmetric crops. | A mode title can be huge; labels, values and metadata are mono. Remove the card around every group. |
| Data instruments | Profitability dashboard, modular synth, transfer screen, car HMI | Numbers are the interface. Dense rows, tabular figures, thin rules, one accent, colour-coded states. | Show token values as a live readout. Use steppers/scrubbers with large numerals, not anonymous sliders. |
| Immersive single-task screens | Wellness gradient, distance tracker, AI clock, water drop | One decision per screen, generous negative space, ambient colour, a small bottom control cluster. | Inspector shows one control group at a time. Sheets, not a 2,000 px scroll. |
| Tactile direct manipulation | Synth panel, squiggly timer, water drop, commerce nav | Controls feel physical; motion explains the change; microcopy tells you what to do. | Scrub values, press-and-hold compare, live motion loops, haptic tick on detents. |
| Settings as a designed object | Hem settings screen (#15) | Paper surface, editorial intro, live preview card, font specimens, segmented weight/size, floating bottom dock. | This is the closest reference for Studio: a light, quiet surface with real specimens and a persistent tool dock. |
| Commerce/content index | Store nav, pumped colours, alert card | Content bleeds to the edge; filters are text, not chrome; badges are tiny and functional. | Presets and app thumbnails become full-bleed content, not bordered tiles with gradient chips. |

### 2.1 The ten rules the revamp should adopt

1. **Type does the hierarchy.** A 64–120 px display line and a 10–12 px mono label do more than
   five card styles. The shelf supplies Fraunces, Instrument Serif, Space Grotesk and IBM Plex
   Mono; Bricolage Grotesque and Inter can remain the chrome defaults.
2. **Chrome is neutral.** The editor’s own surface should be paper or graphite, not tinted by
   the user’s accent. The user’s theme lives in the artboard. A fixed warm-neutral shell also
   keeps controls legible when the user picks lime on lime.
3. **One signal colour.** Selection, active mode and primary action share one signal. Everything
   else is ink, paper, rule or image.
4. **Flat before glass.** Prefer solid fills, 1 px rules and edge-to-edge groups. A sheet may
   have a shadow; controls should not be 24 px frosted cards.
5. **Fewer radii.** 0–8 px for chrome, 999 px only for a genuine pill control. The reference is
   mostly square or softly clipped, never a field of rounded rectangles.
6. **Microcopy is part of the design.** Keep labels short, uppercase and mono; put the
   explanation beside the control, not in a paragraph at the bottom.
7. **The artboard is always visible.** Scrolling may move the inspector, never the preview.
8. **Progressive disclosure.** The first screen is the work plus five modes, not every token.
   Advanced values live one tap deeper.
9. **Motion explains, not decorates.** 120–220 ms transitions, a rule wipe or sheet spring,
   reduced-motion fallback. No looping ambient motion in the editor.
10. **Touch first, precision second.** 44 px minimum targets; numeric entry via a tap on the
    value; keyboard shortcuts only as an enhancement.

### 2.2 Closing the content gap with free assets

Free assets can remove most of the *collection* work. They cannot remove the editor rebuild.
The useful split is:

| Need | Can free assets close it? | What it changes |
| --- | --- | --- |
| Editorial type, mono labels, data numerals | **Yes, immediately** | Four OFL families give the reference its voice; no commissioning |
| Paper, grain, halftone, rule textures | **Partially** | Six generated SVG patterns ship; no external texture tiles were needed |
| Art-directed wallpapers and imagery | **Mostly** | CC0/public-domain art and photography, cropped for both surfaces |
| Distinct preset looks | **Yes** | Re-author existing presets with the shelf instead of hand-making art |
| App icon identity | **No** | Brand/app icons need per-app design; do not mask this with an icon pack |
| Layers, artboard, direct manipulation, element scopes | **No** | These are architecture; no asset pack fixes them |

The recommended strategy is **a curated shelf, not a stock API**:

| Option | Verdict |
| --- | --- |
| Bundle a huge stock library | Reject: app size, visual sameness, licence review burden |
| Fetch Unsplash/Pexels/Pixabay at runtime | Reject: offline WebView, privacy, and wallpaper-app restrictions |
| Curated CC0/PD/OFL shelf + user imports + optional packs | **Recommended** |
| Commission original art before the shell exists | Defer: slow, and the editor cannot yet show it well |

#### License rules

- **Default bundle:** CC0, public domain, SIL OFL 1.1, MIT, ISC or Apache-2.0 only. Every file gets
  a manifest entry with source, author, licence, retrieval date and SHA-256.
- **No stock-photo wallpaper library from Pexels or Pixabay.** Their terms prohibit distributing
  content on a standalone basis and specifically call out wallpaper apps; Pexels says wallpaper
  apps are not permitted when they distribute Pexels content as wallpapers. Pixabay has the same
  standalone-wallpaper restriction.
- **Do not build an Unsplash-backed wallpaper feed.** The Unsplash API guidelines explicitly
  exclude wallpaper applications and require hotlinking/attribution when the API is used. A
  manually downloaded image has a broader licence, but compiling a library to replicate a
  wallpaper service is still the wrong default. Use Unsplash only as a mood/reference source.
- **Avoid GPL/ShareAlike icon packs in the default bundle.** Arcticons is GPL-3.0 and its icons
  are CC BY-SA 4.0; that is not a good fit for a proprietary app asset pack. Keep Lucide (ISC),
  which is already installed. Tabler (MIT) or Phosphor (MIT) are safe if a specific glyph is
  missing, but mixing icon families is worse than drawing the small gap.
- **Hero Patterns is CC BY 4.0 and has inconsistent ShareAlike claims in secondary sources.**
  Generate the six patterns we need in CSS/SVG instead: no attribution, no licence drift, tiny.
- **Museum/space sources still need per-item checks.** Met and Smithsonian Open Access images are
  CC0, but only for items marked open access; NASA is public domain except logos/insignia and
  identifiable people. Record the object/page URL, not just the file.

#### The starter shelf — implemented and measured

| Class | Assets | Source / licence | Measured bytes |
| --- | --- | --- | --- |
| Fonts | **Fraunces Variable**, **Instrument Serif**, **Space Grotesk Variable**, **IBM Plex Mono** | Google Fonts / Fontsource, SIL OFL 1.1 | 94,648 B (4 WOFF2) |
| Wallpapers | 6 works, cover + inner crops + thumbnail | Wikimedia Commons public domain only | 2,393,326 B (12 AVIF + 6 WebP) |
| Patterns | rule grid, dot matrix, halftone, diagonal, concentric, index lines | Generated by `scripts/prepare-assets.py`, CC0 | 47,572 B (6 SVG) |
| Chrome icons | Existing Lucide set | ISC, already a dependency | no new bundle |
| **Total** | **16 assets** | | **2,535,546 B** |

The committed library is **2,535,546 asset bytes** and **2,580,220 bytes including manifest,
provenance, licence texts and attribution** — well under the **4,718,592 B (4.5 MiB)** hard cap.
There are no texture tiles: the generated patterns cover the grain/halftone/rule role, and the
wallpapers carry the art direction. No stock-photo API or hotlink is involved.

Six wallpapers with two crops are enough for eleven presets because treatments and typography do
the differentiation. Do not ship 100 images to look varied; that is how the app becomes a stock
photo browser instead of an OS.

Six existing presets now use the shelf. All six take its fonts; five use a shelf wallpaper or
generated pattern. **Mint Terminal deliberately keeps its existing `grid` wallpaper** so the
browser preset contract stays stable; its type comes from IBM Plex Mono and Space Grotesk.

- **Mono** — Fraunces, generated rule grid, no accent, hairline rules.
- **Paper Mono** — Instrument Serif, generated halftone paper, small mono captions.
- **Archive** — Fraunces / IBM Plex Mono, public-domain *Impression, Sunrise*, restrained rust accent.
- **Signal** — Space Grotesk / IBM Plex Mono, generated dot matrix, lime accent.
- **Mint Terminal** — IBM Plex Mono / Space Grotesk, existing grid and status readout.
- **Ember Dusk** — Fraunces, public-domain *Starry Night*, coral accent and a dark scrim.

The remaining three presets stay on their existing procedural wallpapers.

#### Why this is the optimal path

- Curation was completed in this pass: the six works and four fonts already exist under clear
  licences, and `prepare-assets.py` now derives the crops. The earlier 2–3 day estimate was
  unnecessary; there is no remaining starter-shelf collection work.
- It avoids the two expensive traps: commissioning a bespoke art pack before the canvas exists,
  and integrating a stock API that conflicts with an offline wallpaper app.
- It gives the first Studio release a real visual ceiling while keeping the default payload small.
- It leaves the full asset library (user font upload, image treatments, IndexedDB quotas) as a
  later, separately tested feature instead of blocking the shell revamp.


## 3. Current Studio audit

Facts from the current implementation:

- `src/os/studio/StudioApp.tsx` renders one `.app-scroll` column of nine `.studio-block`
  sections. Every section has the same weight.
- `.studio-app` hardcodes a dark gradient. The editor cannot show a light-theme edit on a light
  surface, so the user edits a paper theme inside a graphite shell.
- The scope control is four equal pills (`OS`, `Cover`, `Inner`, `App`), with a one-line hint.
  It does not show the cascade as a stack or indicate what the current layer changes.
- `Design lint` appears first, before any creative choice. `Theme pack` sits above `Colour`.
  Both are utilities promoted to prime real estate.
- Presets are 2-column rows with a 30 px gradient square and two lines of text. They cannot be
  judged as looks.
- Controls are generic `Slider`, `Segmented`, `Toggle` and native `<input type="color">`.
  There is no specimen, no numeric stepper, no scrub interaction and no live comparison.
- The full-screen Studio replaces the shell, so there is no persistent live preview of the
  thing being edited. The values change behind the editor, not in view.
- Every `onChange` calls `setTheme` immediately. A slider drag can write localStorage and
  mirror Settings on every pointer event; there is no draft/transaction boundary.
- Undo snapshots are eager and per write, not per gesture. The header exposes only arrows.
- The editor is one 9-section document with no modes, no selection model and no responsive
  layout for the 1080 × 2400 inner display.

The foundation is good: ThemeDoc v2 already carries the needed tokens, the OS/user/app cascade
is tested, the resolver is the single source of CSS variables, and the app shell has a real
`data-surface` switch. The revamp should not touch those.

## 4. Target model

### 4.1 Cover: preview-first instrument

```
┌────────────────────────────────────────────┐
│ ‹  STUDIO        COVER / STUDIO ⌄    ↶ ↷ ⋯ │  72 px
├────────────────────────────────────────────┤
│                                            │
│           LIVE ARTBOARD (scaled)           │
│        tap clock / wallpaper / grid        │
│                                            │
│   [compare]                    [fit / 1:1] │
├────────────────────────────────────────────┤
│ 01 LOOK   02 TYPE   03 FORM   04 MOTION    │  64 px rail
├────────────────────────────────────────────┤
│ COLOUR ROLE                        3 / 7    │
│ Accent       ● #4BE0A8      4.8:1   edit   │  sheet
│ ─────────────────────────────────────────  │
│ [Mono] [Violet] [Mint] [Coral] [Sky] ...   │
│ custom hex                            Apply │
└────────────────────────────────────────────┘
```

- The artboard is a fixed 40–48% of the height. The rest is a contextual sheet; the sheet can
  expand over the artboard when a picker needs room, then snaps back.
- The mode rail is always reachable with the thumb. It is five numbered modes, not a scroll
  index: `Look`, `Type`, `Form`, `Motion`, `Share`.
- `Layout` joins as a sixth mode only when the Phase 2 renderer exists. Do not ship a dead tab.
- The header carries scope as a breadcrumb (`OS / COVER / STUDIO`) with override dots. Tapping
  it opens the layer stack and reset controls; it is not a permanent row of four pills.

### 4.2 Inner display: workbench

```
┌──────┬──────────────────────────────┬──────────────┐
│ 01   │                              │ INSPECTOR    │
│ Look │                              │ Colour role  │
│ 02   │        LIVE ARTBOARD         │ Accent       │
│ Type │                              │ #4BE0A8      │
│ 03   │                              │ 4.8:1        │
│ Form │                              │ ───────────  │
│ 04   │                              │ Contrast     │
│ Motion                              │ ● Standard   │
│ 05   │                              │ ○ High       │
│ Share│                              │              │
├──────┴──────────────────────────────┴──────────────┤
│  undo  redo   compare   zoom   preview   apply      │
└────────────────────────────────────────────────────┘
```

- The inner display has room for a 64 px mode rail, a real artboard and a 300–340 px inspector.
- On a narrow window the inspector becomes a bottom sheet; the same components, one layout
  switch, no duplicate controls.
- Desktop previews get the same three-pane layout. This is a responsive mode, not a separate app.

### 4.3 The artboard

- Render the **actual** `HomeScreen`/`LockScreen` at a scaled size inside a framed surface, not
  a hand-drawn miniature. The current Appearance page already proves a miniature cover is
  useful; Studio should scale the real thing.
- Prefer a read-only wrapper around the existing components. A preview provider supplies the
  draft document and blocks pointer events; the real app remains the only interactive shell.
- Phase 1 selection map: clock → Type, wallpaper → Look, app grid → Form (grid/density), widget
  stack → Form, status/dock → Form. Tapping highlights the region and opens the matching group.
  Full per-element pinning waits for the element cascade.
- `Compare` holds the committed document on the left, the draft on the right, or press-and-hold
  to reveal the original. This is the single most useful feedback mechanism in the reference.
- The artboard header shows the scope and surface, not a fake device frame with marketing copy.

### 4.4 The control language

| Need | Replace | With |
| --- | --- | --- |
| Numeric token | thin range input + value on the right | `Scrubber`: large tabular value, drag the number to scrub, tap to type, optional detent haptic |
| Discrete size | segmented text buttons | `Stepper`: `− 72 px +`, with editable value |
| Typeface | three text segments | `FontSpecimen`: three cards rendered in the actual face, each showing `Aa` and a sentence |
| Colour | tiny circles + native colour input | `ColorRole` rows: role, swatch, hex, contrast ratio; opens a palette sheet with semantic roles and custom hex |
| Geometry | three words | `GeometryTiles`: live squares at the actual radii; the shape is the label |
| Motion | speed slider + spring segments | `MotionLoop`: a repeating preview strip, play/pause, duration readout, easing curve |
| Preset | gradient square + text | full-bleed `LookCard` rendered from the real document, in a horizontal snap reel |
| Scope | four pills | `ScopeBar` breadcrumb + layer sheet; each layer shows whether it inherits or owns |
| Lint | permanent text block | status chip on the artboard; opens a sheet with inline targets and a “show me” action |
| Pack | top-of-page block | `Share` mode at the end; export/import plus a readable summary of what the pack carries |

Controls must remain operable without the artboard. Canvas-only gestures are never the only way
to set a value.

## 5. Architecture

### 5.1 Files

Keep `StudioApp.tsx` as the controller; split the view so the shell can change without touching
the store:

| File | Responsibility |
| --- | --- |
| `src/os/studio/StudioApp.tsx` | scope, mode, selection, draft controller, history, pack actions |
| `src/os/studio/StudioShell.tsx` | cover vs. inner layout, header, mode rail, sheet regions |
| `src/os/studio/StudioPreview.tsx` | scaled real shell, region map, compare affordance |
| `src/os/studio/StudioScopeBar.tsx` | breadcrumb, layer stack, per-layer reset |
| `src/os/studio/StudioInspector.tsx` | renders the control group for the active mode/selection |
| `src/os/studio/useThemeDraft.ts` | preview/commit/cancel transaction, one write per gesture |
| `src/os/studio/controls/*` | Scrubber, Stepper, FontSpecimen, ColorRole, GeometryTiles, MotionLoop, LookCard |
| `src/os/studio/studio.css` | all Studio chrome, scoped under `.studio-app`; no more `.studio-*` in the global sheet |
| `src/os/studio/controlRegistry.ts` | token path → label, control, group, a11y text; replaces hand-written rows |
| `src/os/assets/registry.ts` | typed access to the bundled shelf; presets reference asset ids, never paths |
| `src/assets/library/manifest.json` | provenance, licence, hashes, dimensions, crops and budgets for every shipped asset |
| `scripts/verify-assets.mjs` | licence allowlist, manifest/file hash match, local paths, OFL text, dimensions, counts and total-size budget |
| `src/assets/library/sources.json` | the authoring-time source list: page, download URL, author, licence, date and focal point |
| `src/assets/library/ATTRIBUTION.md` | generated human-readable attribution and licence pointers |

`WallpaperPicker` stays shared. `styles.css` keeps only the app-shell primitives Studio consumes.

### 5.2 Draft transaction — the critical fix

Do not write on every pointer event. Add a local draft with a clear lifecycle:

```ts
const draft = useThemeDraft(scope)

draft.preview({ type: { scale: 1.08 } }) // updates the artboard only
draft.commit()                           // one store write, one history entry
draft.cancel()                           // restores the last committed document
```

- `preview` resolves tokens and applies CSS variables to the artboard wrapper. It must not touch
  localStorage, Settings v1 or the global shell.
- `commit` fires on pointer-up, blur, Enter or sheet dismiss with changes. It calls the existing
  `setTheme` once, so the legacy mirror and cascade stay unchanged.
- `cancel` is Escape/back while dirty, with a visible “Discard changes?” prompt.
- History coalesces a gesture into one entry. A slider drag is one undo, not thirty.
- This is also the performance fix. The current every-event write path will not hold 60 fps on
  the Flip 7 WebView once a real artboard is rendering.

### 5.3 Preview without side effects

The spike should answer one question: can `HomeScreen` and `LockScreen` render read-only under a
draft provider?

1. Add a `PreviewProvider`/`preview` flag that supplies `resolveTheme` output and disables
   gestures, links, app launching and native calls.
2. Render inside a scaled container with a fixed design size, `pointer-events: none`, and
   `aria-hidden` on the decorative copy. Selection overlays sit above it.
3. If the screens depend on live app state, render the same CSS classes with the shared
   wallpaper, clock, icon and widget components rather than starting from a screenshot. Reusing
   markup is the requirement; duplicating the home screen is not acceptable.
4. Never apply the app override to the live shell just to preview it. The preview is a view of
   a document, not a navigation.

### 5.4 Responsive and input

- Use `data-surface` plus a container query on `.studio-app`; cover is preview-first, inner is
  workbench.
- 44 px minimum targets, 8 px spacing scale, no hover-only actions. Hover is feedback only.
- Keyboard: `1–5` modes, `[`/`]` nudge, `Z` undo, `Shift+Z` redo, `Space` compare, `Esc` close
  sheet. All shortcuts are documented and optional.
- Haptics: a light tick on scrub detents and sheet snap, reusing the existing `haptic()` helper
  and the user’s Haptics setting. No sound.

### 5.5 Capability registry and schema

- Do not add a UI promise to `CAPABILITIES` unless it has a renderer, inspector, a11y rule and
  test in the same change. Add `authoring.preview`/`authoring.history` only when they are real.
- Keep ThemeDoc unchanged for this revamp. Element-level pinning is a schema/cascade change,
  not a Studio CSS change; it belongs with the deeper cascade work.
- `Layout` mode is hidden until `LayoutDoc` has a renderer. A disabled tab is worse than no tab.

### 5.6 Starter asset pipeline — implemented

The shelf is committed, not fetched, so the app stays offline and deterministic. The actual
tree is:

```
src/assets/library/
  manifest.json
  sources.json
  ATTRIBUTION.md
  fonts/{fraunces,instrument-serif,space-grotesk,ibm-plex-mono}.woff2
  fonts/licenses/{fraunces,instrument-serif,space-grotesk,ibm-plex-mono}-OFL.txt
  walls/{id}-cover.avif, {id}-inner.avif, {id}-thumb.webp
  patterns/{rule-grid,dot-matrix,halftone,diagonal,concentric,index-lines}.svg
src/os/assets/registry.ts
scripts/prepare-assets.py     # downloads, crops, encodes, hashes, writes the manifest
scripts/verify-assets.mjs     # fast gate, no network
```

Manifest entries carry `id`, `kind`, `source`, `author`, `license`, `licenseUrl`,
`retrievedAt`, and a `files` array with local `path`, SHA-256, bytes, width, height and format.
Wallpaper entries add `original`, `focalPoint`, `variants` and `role`; fonts add `family`,
`weight`, `style` and a local `licenseFile`. A representative wallpaper entry is:

```json
{
  "id": "wall-impression-sunrise",
  "kind": "wallpaper",
  "source": "https://commons.wikimedia.org/wiki/File:Claude_Monet,_Impression,_soleil_levant.jpg",
  "author": "Claude Monet",
  "license": "PD",
  "licenseUrl": "https://commons.wikimedia.org/wiki/Commons:Public_domain",
  "retrievedAt": "2026-11-11",
  "original": { "width": 1600, "height": 1245 },
  "focalPoint": { "x": 0.5, "y": 0.5 },
  "variants": {
    "cover": "walls/impression-sunrise-cover.avif",
    "inner": "walls/impression-sunrise-inner.avif",
    "thumb": "walls/impression-sunrise-thumb.webp"
  },
  "files": [
    { "path": "walls/impression-sunrise-cover.avif", "sha256": "…", "bytes": 146676,
      "width": 948, "height": 1048, "format": "avif", "role": "cover" }
  ]
}
```

`scripts/prepare-assets.py` downloads the recorded sources, crops each work to 948×1048,
1080×2400 and 240×266, encodes cover/inner as **AVIF** (Pillow 12.3 in this environment) and
thumbnails as **WebP**, generates the six SVGs, hashes every output and writes the manifest and
attribution. It requires Pillow with AVIF/WebP support; AVIF is not silently replaced if the
encoder is absent — the prepare step fails explicitly rather than producing a misleading
manifest.

`verify-assets` checks, without network access:

- a licence outside `CC0-1.0`, `PD`, `OFL-1.1`, `MIT`, `ISC`, `Apache-2.0`;
- a missing source/author/licence/retrieval record, or a disallowed stock-photo source;
- a missing or unhashed file, a hash/byte mismatch, a path that escapes the library, or a path
  with an `http(s)` URL;
- a missing OFL text, a font with the wrong licence, or a font without a manifest entry;
- wrong crop dimensions (`948×1048`, `1080×2400`, `240×266`) or wrong formats;
- fewer than 4 fonts, 3 wallpapers or 6 patterns;
- an asset total over **4,718,592 B**, or a class over its measured budget;
- a remote `url()` in `src/styles.css` or the registry, and an unreadable library.

The current gate reports:

```
OK: 4 fonts, 6 wallpapers, 6 patterns; 2,535,546 asset bytes,
2,580,220 library bytes / 4,718,592 cap; woff2=4 avif=12 webp=6 svg=6
```

The browser suite applies Archive through Studio and asserts the shelf wallpaper has a local
origin, a loaded image and no cross-origin resource entries. User-imported wallpapers keep their
existing path and are **not** covered by this manifest; full user asset-library validation is
still deferred.


## 6. Phases and effort

Estimates are engineering days for one developer familiar with the codebase, including tests
and review; not calendar promises.

| Phase | Scope | Effort | Exit |
| --- | --- | --- | --- |
| 0. Prototype | Preview spike; two wireframes at 948 × 1048 and 1080 × 2400; choose paper vs. graphite chrome; measure current slider frame time | 2–3 d | A clickable/React prototype and a go/no-go on read-only shell reuse |
| 1. Shell — **delivered** | Header, mode rail, pinned artboard, scope breadcrumb, sheet/inspector, responsive cover/inner, move pack/lint out of the main flow | **done in this pass** | New Studio is the default; no old shell remains |
| 1.5 Starter shelf — **delivered** | 4 fonts, 6 wallpapers, 6 generated patterns, manifest, prepare/verify scripts; 6 presets use shelf type, 5 use shelf imagery | **done in this pass** | `verify-assets` exits 0; 2,535,546 asset bytes / 4,718,592 cap; 12 AVIF, 6 WebP, 4 WOFF2, 6 SVG |
| 2. Transaction | `useThemeDraft`, commit-on-gesture, coalesced history, one-write test, 60 fps scrub | 4–5 d | No store writes during drag; undo one step per gesture |
| 3. Controls | Scrubber, Stepper, FontSpecimen, ColorRole, GeometryTiles, MotionLoop, LookCard; port Colour, Type, Form, Motion in that order | 6–8 d | Every current token is reachable in ≤2 taps from its mode; controls pass a11y checks |
| 4. Direct manipulation | Region map on the artboard, compare, inline lint chip, history sheet, light/dark chrome | 4–6 d | Tap clock/wallpaper/grid opens the right group; compare works without writing |
| 5. Hardening | 44 px audit, 200% text, reduced motion, keyboard, screen reader labels, Flip 7 frame timing, screenshots, docs | 3–4 d | New shell is default; old shell removed; gates green |

**Subtotal: 25–34 engineering days (5–7 weeks) for the remaining revamp that reaches the
reference’s editor language without adding new document types.** The earlier 3–4 day shelf
estimate is removed because the shelf is delivered and measured; no starter-shelf curation or
engineering remains. That is a shell rewrite, not an OS rewrite.

Deferred, and deliberately not promised by this plan:

| Work | Depends on | Additional effort |
| --- | --- | --- |
| Layout mode: layers, canvas, multi-select, free placement, guides | Phase 2 `LayoutDoc` renderer and composition schema | 10–15 d |
| Full asset library: user font upload, arbitrary imagery, duotone/grain treatments, packs | IndexedDB asset store, validation, quotas | 8–10 d |
| Element-level overrides and pinning | Screen/component/element cascade | 6–10 d |
| Full motion authoring | `MotionDoc` implementation | 6–8 d |

The starter shelf does not change that: it supplies a first art pack, not arbitrary user assets.
The earliest credible “reference ceiling” is therefore ~50–65 engineering days after the Phase 2
renderer lands, not a two-week CSS pass. The shelf itself is no longer on that critical path.

## 7. Acceptance tests

### 7.1 Visual

- Sign-off screenshots at 948 × 1048 and 1080 × 2400: Look, Type, Form, Motion, Share, and the
  scope sheet.
- No Studio section is a 24 px glass card. Chrome uses the fixed Studio palette; the artboard
  shows the user’s theme.
- A 64 px+ display line, 10–12 px mono labels, 1 px rules, one signal colour and at least one
  full-bleed look preview are present.
- No horizontal overflow at 320 px, 948 px or 1080 px; no clipped controls at 200% text.

### 7.2 Interaction

- A token is reachable from the artboard in ≤2 taps and from a mode in ≤3 taps.
- A drag writes the store exactly once, on release. A cancel writes zero times.
- One undo reverses one gesture; redo restores it; the history entry has a readable name.
- Compare never writes; leaving compare restores the committed document.
- Every control is operable with keyboard and screen reader; the artboard is not the only path.
- 44 × 44 px hit area on every control, including scope, rail, steppers, swatches and sheet grips.

### 7.3 Browser harness

Extend the existing `scripts/verify-browser.mjs` Studio block; do not add a second runner:

- cover and inner Studio layouts exist and do not overflow;
- the pinned artboard is visible while the inspector scrolls;
- mode rail switches groups; the selected mode is exposed as `aria-current`/`aria-pressed`;
- tapping a known artboard region opens the matching inspector group;
- scrubbing a token changes the preview, then releases and writes once (expose
  `data-studio-commits` or assert the stored document changed only after release);
- cancel/escape restores the committed value;
- the scope breadcrumb shows the OS/user/app stack and reset path;
- light-theme editing shows a light artboard while the chrome stays legible;
- 44 px bounding boxes and no console errors.

Keep the existing `data-studio-*` attributes stable where possible so the 522-check harness and
the theme tests do not become a rewrite. The harness now drives the mode rail, real artboard,
region map, compare, inline lint, all four fonts, all six wallpapers and all six patterns.

### 7.4 Gates

- `bun run typecheck`, `bun run verify:assets`, `bun run verify:theme` and `bun run build` stay green.
- `bun run verify:gates` stays green; the fast tier now includes `asset-shelf`, and browser
  coverage is extended rather than adding a second runner.
- `verify:theme` gains draft-transaction unit checks: preview does not persist, commit writes
  once, cancel writes zero times, history coalesces.
- Device check on the Flip 7: open Studio, edit a token by drag, compare, undo, switch scope,
  reload; record frame timing and any WebView jank.

### 7.5 Asset and licence gate

- `bun run verify:assets` passes on a clean checkout. It currently reports 4 fonts,
  6 wallpapers and 6 patterns; **2,535,546 asset bytes** and **2,580,220 library bytes** against
  the 4,718,592 B cap.
- The manifest records source, author, licence, retrieval date and SHA-256 for every asset;
  every file resolves locally; every OFL text is bundled.
- The browser suite applies Archive and asserts its wallpaper is loaded from the same origin and
  that the page has no cross-origin resource entries.
- Fault fixtures were run against temporary copies: a bad SHA-256, a GPL-3.0 licence and a
  5 MB appended image each made `verify-assets` exit **1** with the expected reason. The gate
  does not only ever print OK.
- `ATTRIBUTION.md` and the per-font OFL texts are committed. An in-app About → Licences page is
  **not** implemented yet; the plan must not claim it until it exists.


## 8. Risks and non-goals

| Risk | Mitigation |
| --- | --- |
| Reusing `HomeScreen` in preview pulls in app state or gestures | Spike first; read-only provider; pointer-events none; fall back to shared components, never a copied screen |
| 60 fps scrub on the cover WebView | Draft preview via CSS variables only; no store writes; no full-tree re-render on every pixel; measure on device |
| A “minimal” shell becomes cold and hard to learn | Keep labels explicit, values numeric, and one short hint per group; test with a first-time user |
| The reference is a mood board, not a spec | Translate principles, not literal yellow/neon/serif styling; keep Lumen’s own voice |
| Lint fights the art direction | Lint is advisory, collapsible, and never blocks a commit; show the trade-off |
| Scope/element promises outrun the schema | Do not ship an element inspector until the deeper cascade exists; keep the current scope stack honest |
| New shell breaks the 474-check harness | Stable hooks, staged flag, one PR for shell + harness updates, old shell until parity |
| Asset shelf bloats the APK and slows first paint | Measured 2.54 MB assets / 2.58 MB library against a 4.5 MB cap; AVIF cover/inner, WebP thumbs; no custom lazy loader yet |
| A “free” asset has unclear or incompatible terms | Manifest allowlist, provenance and `verify-assets`; no Pexels/Pixabay/Unsplash assets, no GPL/SA icon packs, no runtime stock API |
| Assets make every preset look the same | Six source images, six generated patterns and distinct palettes/type pairings; review the full preset grid, not single cards |
| The prepare step needs a working AVIF encoder | `scripts/prepare-assets.py` fails explicitly if Pillow cannot encode AVIF; it never writes a manifest for a substituted format |

Not in scope: Android View rewrite, new state/framework/router, video/WebGL, automatic art
generation, a full Figma clone on the cover, publishing/deployment changes, a runtime stock-photo
feed, or claiming arbitrary user fonts/imagery before the full asset library exists. The curated
shelf is intentionally limited to the assets listed above.

## 9. First week

1. Keep the committed shelf as-is; run `bun run verify:assets` before changing presets or fonts.
2. Build the read-only preview spike behind `?studio=next`; screenshot cover and inner.
3. Add `useThemeDraft` with write-count instrumentation and tests; port the Type scale control.
4. Replace the dark Studio background with the fixed paper/graphite chrome tokens; pin a real
   artboard above the scroll.
5. Build the mode rail and one inspector group (Look → Colour); move lint and pack out of the
   main flow.
6. Add browser assertions for artboard visibility, one-write-per-gesture and cover/inner layout.
7. Review against the reference at 948 × 1048 and 1080 × 2400 before porting the remaining
   groups.

The bar for the first review is not “it looks minimal.” It is: **can I see the thing I am
editing, change it precisely, understand which layer owns it, and undo it without leaving the
artboard?**


## 10. Asset licence references

Checked 2026-11-11. Re-check at implementation time; licences can change.

- Fonts: [SIL OFL 1.1](https://openfontlicense.org/open-font-license-official-text/),
  [Fraunces OFL](https://github.com/google/fonts/blob/main/ofl/fraunces/OFL.txt),
  [Instrument Serif OFL](https://github.com/google/fonts/blob/main/ofl/instrumentserif/OFL.txt),
  [Space Grotesk / Fontsource](https://fontsource.org/fonts/space-grotesk),
  [IBM Plex Mono / Fontsource](https://fontsource.org/fonts/ibm-plex-mono),
  [IBM Plex OFL](https://github.com/IBM/plex/blob/master/LICENSE.txt)
- Public-domain art/imagery: [Met Open Access](https://www.metmuseum.org/en/hubs/open-access),
  [Smithsonian Open Access](https://www.si.edu/openaccess/faq),
  [NASA media guidelines](https://www.nasa.gov/multimedia/guidelines/index.html),
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Licensing)
- Illustrations: [Open Doodles CC0](https://www.opendoodles.com/about),
  [Open Peeps CC0](https://openpeeps.com/)
- Icons: [Lucide ISC](https://lucide.dev/license), [Tabler MIT](https://tabler.io/icons),
  [Phosphor MIT](https://phosphoricons.com/)
- Stock-photo restrictions:
  [Pexels terms](https://help.pexels.com/hc/en-us/articles/900005880463-What-are-the-Terms-and-Conditions),
  [Pixabay license summary](https://pixabay.com/service/license-summary/),
  [Unsplash wallpaper-app guideline](https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines)
- Icon-pack licences to avoid by default:
  [Arcticons (GPL-3.0 / CC BY-SA 4.0)](https://github.com/Arcticons-Team/Arcticons)
