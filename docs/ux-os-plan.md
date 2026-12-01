# Lumen: an authorable OS at the level of its reference set

The goal is not "a launcher with themes". It is an OS where the owner can compose the home
screen, lock screen, cover screen, shade, drawer and widgets to the standard of the
reference set — oversized editorial type, asymmetric grids, layers, rules, one accent,
authored motion — and change any of it without writing code.

This document is the plan for that. It replaces the earlier, more conservative draft, which
capped customization at grid spans and a fixed widget stack. That cap was below the
reference level.

Factual claims were checked against this repository on 2026-11-10. The published artifact is
APK 1.7.6, 567,877 bytes, sha256 `0cf7d014…`; the full `bun run release` chain exits 0 with 14
gates, including the three Phase 0 contract gates (§13). Device proof is recorded from the
installed build on a Galaxy Z Flip 7 (SM-F766U, Android 17, WebView 156): all twelve probes are
supported. A 1.7.6 device pass on the phone confirmed installation, HOME registration and both surfaces on 2026-11-11; fold diagnostics, on-device widget touch and the manual 44 px audit remain unverified and are deferred.

---

## 1. What the reference set establishes

The reference set combines editorial identities, interface patterns and motion studies:
oversized display type, asymmetric grids, monochrome grounds with one signal colour, flat
fills, print artefacts and art-directed imagery. It contains no written method; its level is
visual and behavioural:

| What the reference set does | What the OS must let the owner do |
| --- | --- |
| Oversized display type against small mono captions | Set family, size, weight, tracking, case, line-height and colour per text element, and save it as a reusable style |
| Asymmetric editorial grids with hairline rules | Place anything anywhere on a snapping grid/baseline, span columns, offset, layer and align to guides |
| Monochrome grounds with one signal colour | Define colour roles globally, override them per surface, screen, component or element |
| Flat fills, 1 px borders, hard corners, no glass | Author surface fill, border, radius, opacity, shadow and blend per element |
| Print artefacts: folios, indices, captions | Text, rule, list and shape primitives that are real layout elements, not fixed cards |
| Short functional motion, shape morphs | Author page, panel, lock and per-element transitions with duration, easing, delay and stagger |
| Art-directed imagery and grain | Import wallpapers, images, icons and fonts into a local asset library and bind them to elements |
| Density as a deliberate choice | Set spacing, gutter and baseline per screen, independently on cover and inner display |

### 1.1 The widget reference set

The widget reference set covers 16 studies: a montage of quotes, music, astrology, battery
health, pollen and parcels; a multi-source feed browser; app-activity bars; parcel-tracking
timelines; fitness stats; world clocks with working-day/night bands; steps, calories and
weight; wallet balance; battery health and photo-led cards. They set the widget ceiling:
size classes, full-bleed imagery, custom type, charts and timelines, badges, swipeable
stacks and inline actions.

That is the ceiling: **if it can be expressed as a static composition plus functional
motion, it must be authorable in Studio.** Video, 3D and WebGL are out of scope; everything
else in the reference set is in. Plugins extend behaviour, not the visual contract: they
receive host data and return validated nodes, never HTML or DOM.

## 2. Where Lumen is today

| Area | Today (verified) | Gap to the ceiling |
| --- | --- | --- |
| Appearance | Nine controls under Settings → Appearance (presets, dark/light, accent, wallpaper, phone wallpaper, dim, corner, typeface, icon pack); four under Accessibility (text size 0.9/1/1.15/1.3, contrast, animations, haptics). | No type scale, tracking, line-height, border, rule, shadow, blend, spacing or per-element overrides |
| Presets | Six (`THEME_PRESETS` in `src/os/defaults.ts`: Mono, Abyss Pixel, Bloom Glass, Ember Dusk, Paper Mono, Mint Terminal). Applying one writes 9 keys. | Presets cannot carry layout, type or motion; no packs, no assets |
| Layout | Fixed zone order in `HomeScreen.tsx` (`StatusBar` → widget stack → apps → `Dock` → `GestureBar`). `homeWidgets` is a per-surface `string[]` used only as stack order. | No layers, free placement, groups, anchors, rotation, z-order or per-screen composition |
| Widgets | Eight hardcoded cards in `src/os/components/widgets.tsx` (`music`, `battery`, `quick`, `world`, `weather`, `calendar`, `fitness`, `note`) selected by a `switch`; native ships only the four in `REAL_WIDGETS`. | No user-defined widget, no size classes, tones or frames, no free layout inside a widget, no imagery, charts or timelines, no styling or conditional content, no stacks |
| Placement | One stack on home, one on lock; order only, plus native `AppWidgetHost` overlay slots | No canvas, no multiple stacks, no overlap control |
| Authoring | Settings rows and the Layout app's up/down list | No canvas, layers panel, inspector, asset library, live-data preview, undo or pack export |
| Persistence | `localStorage` per surface: `lumen.settings.v1` (cover), `lumen.settings.main.v1` (inner), via `usePersistent`. No schema version in the payload. | No versioned documents, no migrations, no portable pack |
| Interaction | `gestureUp` / `gestureDown`, fixed lock gestures, animations on/off | No gesture remap, no authored motion |
| Gates | 14 release gates, including `capability-coverage`, `design-contract` and `platform-contract`, wired into `scripts/release.sh`; 15 fault cases in `scripts/verify-release-gates.sh`. A real run on 2026-11-11 exited 0 with all 14 gates (APK `0cf7d014…`). | No theme/widget/composition/plugin gate; the platform gate is static until a Flip 7 report exists |

### 2.1 Revamp or evolve? The decision

**Evolve, do not rewrite.** The old Lumen is 21,078 lines of TS/TSX/CSS, but the part this
plan changes is small: one 266-line `HomeScreen`, one 382-line widget `switch`, one 406-line
order-only Layout app, the Appearance section of a 1,674-line Settings app, and CSS that
already has a variable layer. The expensive, device-specific parts — the 1,500-line store,
the 561-line native bridge, `AppWidgetHost`, media sessions, notifications, surface
detection, FlexWindow sizing — are the parts that work and must survive. A rewrite would
redo those first and the visual layer last.

Plugins do not change that verdict. They add an isolated host, a manifest and a permission
model — not a new shell. The WebView already disables file and content access and exposes
only `LumenNative` and `LumenWidgets`, so the new work is a sandboxed iframe plus validation.
What plugins do change is the threat model: Phase 0 gains their contracts and Phase 7 gains
sandbox tests. A native plugin loader or arbitrary page script would be the rewrite, and is
rejected here.

| Layer | Old Lumen (verified) | Plan needs | Action |
| --- | --- | --- | --- |
| Shell / geometry | `OsRoot` + `useFitScale`; 948 × 1048 cover, live-height inner; surface from URL | The same geometry | **Keep untouched** |
| State | `store.tsx` 1,500 lines; `lumen.settings.v1` / `lumen.settings.main.v1`; `usePersistent`; demo/native split | Document slices beside Settings, migration | **Extend**, no new state library |
| Native | `native.ts` 561 lines; `window.LumenNative` / `LumenWidgets`; Java host and listener | Unchanged | **Keep untouched** |
| Home | 266 lines; fixed status → widget → apps → dock → gesture order; `homeWidgets` is order only | Free layers, groups, anchors | **Replace render path behind a flag** |
| Widgets | 382 lines; `switch` over eight cards; one `.wg` glass shell | Document engine, sizes, tones, charts, stacks | **Replace**, port the cards |
| Appearance | 1,674-line Settings; nine controls; five presets writing nine keys | Cascade + Studio | **Extract** the section, dual-write legacy keys |
| Layout editor | 406-line order-only `LayoutApp` | Studio composer | **Absorb**, then retire |
| CSS | 8,334 lines in the two main stylesheets; `.wg` hardcodes glass, shadow and gradients | Tokens + per-document style | **Map** existing vars, delete legacy late |
| Release | 14 gates (including the three Phase 0 contract gates), 15 fault cases, 27 JVM tests | Stay green, add schema, design and plugin gates | **Keep**, re-baselined in Phase 0 |
| Plugins | No host today; WebView file/content access off; two JS bridges; strict packaged-document CSP | Sandboxed iframe, manifest, permissions | **Add boundary**, not a rewrite |

Why a rewrite is the more expensive route:

- The parts a browser cannot verify — cover host, `AppWidgetHost` binding, media and
  notification access, wallpaper adoption, fold-derived surface choice — are exactly what a
  rewrite would put at risk, and the harness cannot prove them on a desktop.
- The release chain is 14 gates including a signed, reproducible APK, a docs digest and the
  Phase 0 contract gates. A rewrite re-breaks `docs-metadata` and every path the gate scripts
  assert.
- Two persisted surfaces, recents and player state must migrate either way. Migrating from
  the current store is a smaller problem than recreating it.
- The actual visual work is about 1,100 lines of home/widget/layout components plus one
  Settings section. The 77 days are the redesign; a rewrite would add weeks before the first
  pixel changed, without changing the design.

**Easiest path: a strangler, not a big bang.**

0. **Phase 0 (+3 days).** Add the capability registry, the five document interfaces, the
   design-principles and lint contracts, the renderer/data/action/asset/pack contracts, the
   block-only plugin contracts, a per-surface `lumen.compose.v1` flag (default off), and
   screenshot baselines at both geometries. Both paths run side by side.
1. **Theme first.** `ThemeDoc` lives beside `Settings`, dual-writes the legacy keys, and
   `OsRoot` reads the resolver. Visual diff must be zero before anything is composed.
2. **Composition next.** Add the renderer; `HomeScreen` chooses legacy zones or the document
   per surface. Port the cover first (fixed 948 × 1048), then the inner screen (live height).
   Status, dock and gesture bar become layer kinds, not new code paths.
3. **Widgets third.** `Widget` resolves a document first, falls back to the `switch`; port
   the eight cards, then Widget Atlas. Native widgets stay overlay slots.
4. **Studio fourth.** LayoutApp is absorbed; the Appearance section becomes **Open Studio**.
5. **Delete last.** Remove the legacy path only when both surfaces render from documents, the
   flag is on by default, no legacy `Widget` call remains, screenshots match, and the gates
   are green. Until then the flag is the escape hatch.

This changes the phase plan as follows: Phase 0 grows to 7 days (registry, interfaces, design
contracts, plugin boundary, flag, baselines) and the total to ~77; Phase 2 adds a renderer
instead of rewriting `HomeScreen`;
Phase 6 retires `LayoutApp` and the Appearance controls; legacy CSS is deleted last, not
first.

Guardrails: no new framework, state library or router; keep React, `motion`, `fflate` and
IndexedDB; no long-lived rewrite branch; every phase ships on one surface with the other
still on the legacy path.

### 2.2 What "full customization" means here

Full customization means every pixel, state, value and interaction **Lumen itself draws in
its launcher shell** is authorable in Studio without writing host code. Plugins are the
controlled exception: they may add behaviour and validated nodes, but they cannot draw
outside the host contract. The shell covers the cover and inner surfaces;
home, lock, shade, drawer, recents, split, folders, search, quick panel, dialogs, toasts and
the status/dock/gesture chrome; and every Lumen widget. App content inside Camera, Music,
Notes and the rest follows the theme and component tokens but is not freely recomposed;
third-party apps and One UI outside Lumen's window are untouched.

That is the envelope. It has fifteen capability areas, and Phase 0 must define a contract,
inspector mapping, accessibility rule and coverage test for every one of them before
implementation starts:

| # | Area | Must cover | Implemented in |
| --- | --- | --- | --- |
| 1 | Design tokens | Colour incl. alpha and states (rest, pressed, disabled, focus), dynamic palette, type families/axes/features, geometry, materials/elevation, spacing, density, icons, wallpaper | Phase 1 |
| 2 | Surfaces and screens | Cover/inner; home, lock, shade, drawer, recents, split, folder, search, quick panel, dialogs, toasts, status/dock/gesture chrome | Phase 2 |
| 3 | Composition and art direction | Layers, groups, x/y/w/h, scale, rotation at any angle, skew, opacity, blend, mask/clip, z-order, anchors/constraints, responsive variants, symbols/instances, per-screen backgrounds, recipes, focal point, negative space | Phase 2 |
| 4 | Grid and icons | Columns/rows, icon scale, labels, badges, folders, dock, pages, scroll/loop, per-app icon overrides, icon packs, folder covers | Phase 2 |
| 5 | Typography | Per-role and per-element families, sizes, weights, variable axes, OpenType features, tracking, leading, case, alignment, wrapping, max lines, rich-text runs, pairing, scale generator, baseline grid, text-as-art, RTL | Phases 1–2 |
| 6 | Imagery | Asset library, crop/focal point per variant, masks, treatment stack (grayscale, duotone, halftone, grain, blur, overlay, blend, colour grade), texture library, palette extraction, patterns/gradients, per-surface wallpaper, icon substitution | Phases 1–2 |
| 7 | Widgets | Size classes with optional free size, per-class art direction, recipes, tones, frames/materials/masks, layouts, blocks, empty/loading/error/denied states as designed states, actions, stacks, refresh, native wrappers | Phase 3 |
| 8 | Data and actions | Sources, permissions, fallbacks, refresh, formatting, conditionals, action registry (open, deep link, panel, toggle, intent), no network by default | Phase 3 |
| 9 | Motion and interaction | Motion character, choreography, page/screen/panel/lock transitions, element/value/press motion, gestures, scroll/parallax, shared elements, stagger, springs, reduced motion, haptics | Phase 5 |
| 10 | Authoring | One Studio shell: artboards, canvas, layers, inspector, multi-select, align/distribute, guides/rulers, zoom/pan, assets, reference overlay, undo/redo, copy/paste, symbols, recipes, previews, critique, keyboard/touch | Phase 4 |
| 11 | Persistence and packs | Per-surface documents, versioning, migrations, atomic writes, backup/restore, pack manifest, import/export, quotas, corruption recovery | Phases 1–4, 6 |
| 12 | Accessibility and i18n | Contrast, text scaling, 44 px targets, focus order, roles/labels/alt text, reduced motion, RTL, locale, font fallback | Phases 1–6 |
| 13 | Performance and security | Budgets, binding subscriptions, memoisation, image decode, large documents, sanitisation, zip/path validation, no eval/network, denial fallbacks | Phases 3, 7 |
| 14 | Plugins and extensions | Local manifest, one `host-data` permission, sandbox host, contributed computed blocks, install/enable/revoke/update, hash pinning, resource limits, no DOM/native/network | Phases 3, 4, 7 |
| 15 | Art direction and critique | Design principles, composition recipes, reference overlay, design lint, critique mode, cover-specific art direction | Phases 1–2, 4, 6 |

The rule that keeps the promise honest: **if a capability has no row in
`src/os/capabilities.ts`, it is not promised.** Adding one means adding its schema field,
validator, renderer hook, inspector control, accessibility rule and coverage test in the same
change.

## 3. The model: five documents, one cascade

```
ThemeDoc    design tokens (global → surface → screen → component → element)
LayoutDoc   per-surface composition: screens, layers, groups, grid, anchors
WidgetDoc   reusable compositions with data bindings
MotionDoc   page, panel, lock and per-element transitions
Assets      local images, icons and fonts, content-addressed and validated
```

The five documents carry all authored content. Art direction is not a sixth document:
principles live in `ThemeDoc`, recipes and focal points in `LayoutDoc` and `WidgetDoc`,
character in `MotionDoc`, and Studio enforces them through lint and critique. Plugins are a
separate execution boundary: a document references a plugin by id, and the host asks the
sandbox for a validated node tree. Plugins contribute computed blocks; they cannot add
layers, sources, actions, presets, raw HTML, CSS or page access.

Studio is the only authoring surface. Every value resolves through the same cascade:

```
global tokens → surface (cover | inner) → screen (home | lock | shade | drawer)
              → component (status | grid | dock | widget) → element override
```

Any level can be pinned. A pinned value wins; clearing it falls back down the chain. This is
what makes "change anything" tractable without duplicating a thousand settings: one
resolver, one inspector, one undo stack.

### 3.1 ThemeDoc v2

```ts
interface ThemeDoc {
  v: 2
  mode: 'dark' | 'light'
  color: {
    bg: string; surface: string; surfaceAlt: string
    ink: string; inkMuted: string; line: string
    accent: string; accentAlt: string
  }
  type: {
    families: { sans: string; display: string; mono: string }  // built-in or asset ids
    scale: number            // 0.9 – 1.3 root multiplier
    steps: { display: number; title: number; body: number; caption: number }
    displayWeight: 400 | 500 | 600 | 700
    tracking: number         // -0.04 – 0.02 em
    uppercaseLabels: boolean
    lineHeight: number       // 1.0 – 1.6
  }
  geometry: {
    corner: 'soft' | 'round' | 'square' | 'custom'
    radii: { tile: number; card: number; sheet: number }
    border: 0 | 1 | 2 | 3
    ruleOpacity: number
    shadow: 'none' | 'hard' | 'soft'
  }
  density: 'airy' | 'compact' | 'custom'
  spacing: { unit: number; gutter: number; margin: number; baseline: number }
  motion: { speed: number; spring: 'soft' | 'snappy' | 'none'; reduced: boolean }
  principles: {
    grid: { cols: number; baseline: number; gutter: number }
    hierarchy: 'editorial' | 'functional' | 'expressive'
    contrast: 'soft' | 'standard' | 'high'
    rhythm: 'tight' | 'regular' | 'airy'
    restraint: { maxFamilies: number; maxWeights: number; maxAccents: number; maxTreatments: number }
    material: 'flat' | 'paper' | 'grain' | 'glass' | 'none'
    composition: 'symmetry' | 'asymmetry' | 'modular' | 'collage'
  }
  icons: 'soft' | 'pixel' | 'mono' | { assetPack: string }
  wallpaper: { id: string; dim: number; custom?: string; grain?: number }
}
```

This interface is abbreviated: the Phase 1 `schema/theme.ts` also carries state colours,
dynamic palette, materials/elevation, direction and per-app icon overrides. Mapping to
today's keys is in §6.3. New keys default from the current design so migration is visually
neutral.

### 3.2 LayoutDoc v2: free composition, not fixed zones

```ts
interface LayoutDoc {
  v: 2
  surface: 'cover' | 'main'
  screens: Record<ScreenId, ScreenComposition>
  grid: {
    cols: number; rows: number
    gutter: number; margin: number; baseline: number
    snap: 'grid' | 'baseline' | 'free'
    visible: boolean
  }
  pageGrid: Record<string, Partial<LayoutDoc['grid']>>   // per-page overrides
  stacks: { id: string; widgetIds: string[]; mode: 'swipe' | 'rotate'; interval?: number }[]
  artDirection: {
    recipe: 'blank' | 'editorial-stack' | 'asymmetric-split' | 'modular-grid' | 'index-list' | 'collage' | 'data-panel'
    focalPoint?: { x: number; y: number }
    negativeSpace: 'low' | 'medium' | 'high'
    symmetry: 'symmetric' | 'asymmetric'
    referenceAsset?: string        // local overlay only; not rendered in the pack
  }
  safeArea: { top: number; bottom: number; sides: number }
}

type ScreenId = 'home' | 'lock' | 'shade' | 'drawer' | 'recents' | 'split' | 'folder' | 'search' | 'quick'

interface ScreenComposition {
  background: { color?: string; wallpaperId?: string; imageAsset?: string; overlay?: number }
  layers: Layer[]
}

interface Layer {
  id: string
  kind: 'apps' | 'widget' | 'text' | 'shape' | 'image' | 'status' | 'dock' | 'gesture' | 'folder' | 'plugin' | 'native-widget'
  rect: { x: number; y: number; w: number; h: number }   // design pixels
  rotation: number                  // degrees, any angle
  scale: { x: number; y: number }
  skew: { x: number; y: number }
  opacity: number
  blend: 'normal' | 'multiply' | 'screen' | 'overlay'
  mask?: string
  symbolId?: string                 // instance of a reusable composition
  z: number
  groupId?: string
  anchor: { x: 'left' | 'center' | 'right'; y: 'top' | 'center' | 'bottom' }
  constraints: { minW?: number; minH?: number; maxW?: number; maxH?: number }
  style?: StyleOverrides
  props: LayerProps                  // discriminated union, defined in schema/layout.ts
}
```

Groups nest up to three levels; a group transform applies to its children. Anchors and
constraints are how a 1080 × 2400 window with variable height reflows without wrecking an
authored cover composition.

The apps layer keeps the existing paged grid as one *kind* of layer, not the frame. The
status bar, dock and gesture bar become layers too, so they can be hidden, moved, restyled
or replaced.

### 3.3 WidgetDoc: a composition inside a composition

```ts
interface WidgetDoc {
  v: 1
  id: string
  name: string
  surface: 'cover' | 'main' | 'both'
  size: 'small' | 'medium' | 'large' | 'lock'
  freeSize?: { w: number; h: number }
  recipe: 'metric' | 'index' | 'photo' | 'chart' | 'quote' | 'feed' | 'clock' | 'wallet' | 'custom'
  artDirection: { density: 'airy' | 'balanced' | 'dense'; focalPoint?: { x: number; y: number } }
  tone: 'auto' | 'light' | 'dark' | 'tinted'
  frame: {
    background: 'none' | 'solid' | 'image' | 'glass'
    fill?: string
    image?: string
    overlay?: number
    material?: 'flat' | 'glass' | 'grain'
    mask: 'none' | 'rounded' | 'circle' | 'arch' | 'cutout'
    border: number
    radius: number
    shadow: 'none' | 'hard' | 'soft'
    padding: number
  }
  layout: 'stack' | 'grid' | 'free'
  style: StyleOverrides
  blocks: Block[]
}

type Block =
  | { kind: 'label'; text: string; role?: 'eyebrow' | 'caption' }
  | { kind: 'text'; binding?: Binding; fallback: string; role: 'display' | 'title' | 'body'; align?: 'left' | 'center' | 'right'; maxLines?: number }
  | { kind: 'richtext'; spans: { text: string; role: 'display' | 'title' | 'body' | 'caption'; italic?: boolean; weight?: number }[] }
  | { kind: 'number'; binding: Binding; suffix?: string; ring?: boolean; max?: number }
  | { kind: 'chart'; variant: 'bar' | 'ring' | 'progress' | 'sparkline' | 'timeline' | 'bars'; binding: Binding; max?: number; segments?: number }
  | { kind: 'icon'; asset?: string; from?: Binding }
  | { kind: 'icons'; ids?: string[]; binding?: Binding; size: number; labels?: boolean }
  | { kind: 'image'; binding?: Binding; asset?: string; fit: 'cover' | 'contain'; mask?: string; filter?: { grayscale?: number; duotone?: string; grain?: number; blur?: number } }
  | { kind: 'shape'; shape: 'rule' | 'rect' | 'dot' | 'badge'; fill?: string }
  | { kind: 'list'; binding: Binding; rows: number; template: 'index' | 'plain' | 'check' }
  | { kind: 'group'; direction: 'row' | 'column'; gap: number; align: 'start' | 'center' | 'end' | 'between'; blocks: Block[] }  // depth ≤ 2
  | { kind: 'button'; label: string; action: Action; style?: 'solid' | 'ghost' }
  | { kind: 'plugin'; pluginId: string; entry: string; props: JsonObject; fallback?: string }
  | { kind: 'spacer'; flex: number }
  | { kind: 'layer'; rect: { x: number; y: number; w: number; h: number }; blocks: Block[] }  // free layout only

interface Binding {
  source: DataSourceId
  field: string
  aggregate?: 'count' | 'next' | 'sum' | 'latest' | 'top'
  format?: 'number' | 'percent' | 'time' | 'relative' | 'duration' | 'text'
  decimals?: number
  prefix?: string
  suffix?: string
  fallback?: string                 // ≤ 40 chars
  visibleWhen?: { field: string; op: 'eq' | 'neq' | 'gt' | 'lt'; value: string | number | boolean }
}
```

The block list is abbreviated; the Phase 3 `schema/widget.ts` is the exhaustive union,
including per-class art direction, empty/loading/error/denied states and the plugin block,
whose output is a validated `PluginNode` tree rather than HTML.

Free layout uses the same `Layer` primitive as the screen, restricted to the widget's box.
That is what allows an editorial-style widget — a huge numeral, a caption at the baseline, a
hairline rule, an image bleeding to one edge, a chart under a quote — instead of a card
with three centred rows. The reference set maps onto this directly: size classes (small,
medium, large, lock), tones, image/frame treatments, custom type, ring/bar/timeline charts,
icon rows, badges, inline buttons and swipeable stacks are all first-class fields, not
special cases.

Native `AppWidgetHost` providers stay overlay layers with their own taps and updates. They
can be placed, sized and z-ordered, never restyled. That limit is real and is shown in the
composer.

### 3.4 MotionDoc

```ts
interface MotionDoc {
  v: 1
  character: 'precise' | 'soft' | 'snappy' | 'cinematic'
  choreography: 'sequential' | 'together' | 'follow-through'
  page: Transition                // home pager, drawer, app open
  panel: Transition               // shade in/out
  lock: Transition                // unlock, sleep, wake
  elements: { target: string; enter: Transition; stagger: number }[]
  values: { target: string; enter: Transition }[]      // number, chart, progress changes
  press: { scale: number; haptic: 'none' | 'light' | 'medium' }
  reduceMotion: 'system' | 'always-off' | 'always-on'
}

interface Transition {
  kind: 'fade' | 'slide' | 'scale' | 'rule-wipe' | 'none'
  duration: number                // 80 – 600 ms
  easing: 'standard' | 'enter' | 'exit' | 'linear' | [number, number, number, number]
  spring?: 'none' | 'soft' | 'snappy'   // overrides easing when set
  distance: number
}
```

Motion is authored with the same inspector pattern as layout: pick a target, pick a
transition, scrub duration/easing. Values are validated and written into CSS variables, so
the runtime stays one spring and one scheduler. The same editor covers widget
micro-interactions — press scale, haptic, and value/chart transitions — so a widget feels
responsive rather than static.

### 3.5 Assets and packs

- **Storage:** IndexedDB, not `localStorage`. Wallpapers are currently compressed to stay
  below the localStorage quota; fonts, icons and pack images would not fit there.
- **Import:** PNG/JPEG/WebP images, SVG icons, WOFF2 fonts. SVG is sanitised (scripts,
  `foreignObject`, external references and event attributes stripped); raster images are
  re-encoded and capped at 2048 px on the long edge; fonts are capped at 2 MB each.
- **Budget:** 8 MB total assets per surface, 16 MB per pack, 32 assets, 4 fonts.
- **Image treatments:** a non-destructive stack of crop/focal point, aspect ratio, mask,
  duotone, halftone, grain, blur, overlay, blend and colour grade, authored per image layer
  and per responsive variant; the same asset can serve several widget looks without copies.
  Palette extraction and a local texture library support art direction directly.
- **Typography:** local fonts carry licensing metadata; pairing, a scale generator, baseline
  grid, variable axes, OpenType features, RTL/script fallback and text-as-art (outline,
  gradient, mask, vertical, overlap) are authored in Studio.
- **Reference overlay:** a local reference image can sit above the canvas at adjustable
  opacity while composing; it is a guide only, is never rendered in the output and is never
  exported into a `.lumenpack`.
- **Export:** `.lumenpack` (a ZIP) containing `profile.json` plus `assets/`, with the same
  validator and a manifest of content hashes. A pack is the shareable unit for a look.
- **Import:** atomic — validate the whole pack, then apply; a bad pack changes nothing.
- **Plugins:** a `.lumenpack` may declare `requires.plugins`; import fails closed if one is
  missing. Plugin bundles are separate `.lumenplugin` files (manifest plus hashed entry,
  ≤ 256 KB), installed locally and never auto-installed by a pack.

### 3.6 Plugins: the one code boundary

A plugin is a local bundle, not a remote app and not a document. It can add one computed
block — nothing else — and it cannot add raw HTML, CSS or a DOM node. The host renders only a
validated `PluginNode` tree.

```ts
type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }
type JsonObject = { [key: string]: JsonValue }

interface PluginManifest {
  v: 1
  id: string
  name: string
  version: string
  api: 1
  entry: string                    // bundled JS, ≤ 256 KB
  hash: string                     // SHA-256 of entry
  permissions: ['host-data']
  contributes: { blocks?: string[] }
  limits: { timeoutMs: number; maxOutputBytes: number; maxInstances: number }
}

type PluginNode =
  | { kind: 'text'; text: string; role?: string }
  | { kind: 'number'; value: number; suffix?: string }
  | { kind: 'image'; asset: string; fit?: 'cover' | 'contain' }
  | { kind: 'shape'; shape: 'rule' | 'rect' | 'dot' | 'badge'; fill?: string }
  | { kind: 'row' | 'column'; gap?: number; children: PluginNode[] }
```

- **Isolation.** The bundle runs in an iframe with `sandbox="allow-scripts"` only — no
  `allow-same-origin`, `allow-forms`, `allow-popups`, `allow-top-navigation` or `allow-modals`
  — and a CSP that allows only the inline bundle
  (`default-src 'none'; script-src 'unsafe-inline'; connect-src 'none'; img-src data:`),
  with `referrerpolicy="no-referrer"`. It has no DOM access to Lumen, no
  `LumenNative`/`LumenWidgets`, no direct `localStorage`/IndexedDB and no network.
  Communication is typed `postMessage` RPC only, rate-limited; the iframe is destroyed on
  timeout and the hash is checked before every mount.
- **Output contract.** The host validates every `PluginNode`/JSON payload against the schema
  and renders it with Lumen's own components. A plugin cannot supply HTML, CSS, event
  handlers or URLs outside declared assets.
- **Permissions.** `host-data` only: the host passes the fields it chooses and the plugin
  returns a node tree. There is no storage, action, network or native permission in v1.
- **Install and trust.** Local file only, hash-pinned, permissions shown before enabling,
  disable/revoke at any time. No marketplace, no silent update. A hostile plugin is still
  untrusted code: the sandbox reduces risk, it does not eliminate it.
- **Contribution.** A `plugin:<id>` block. Disabling a plugin leaves a typed fallback, never
  a blank slot or a crash.
- **Limits.** Timeout, output-size and instance caps; a timed-out iframe is destroyed. The
  manifest, not the document, declares what the plugin may do.

## 4. Art-direction parity: what ships as proof

The ceiling is only credible if four art directions can be rebuilt entirely in Studio, with
no code changes:

| Pack | Art direction | Composition |
| --- | --- | --- |
| **Archive** | Editorial catalogue; paper, graphite and cobalt; oversized serif/display numerals, mono folio line | Paper ground, 12-column grid, hairline rules, square corners, asymmetric image plate |
| **Signal** | Brutalist identity; near-black, mint signal, pixel icons, hard rules | Tight 4-column grid, no radius, 1 px rules, rule-wipe transitions |
| **Catalogue** | Gallery index; white ground, one red accent, image-led | Asymmetric image bleeds, index-numbered list, airy density, slow fade entrances |
| **Widget Atlas** | Widget reference set; art-directed mini-compositions | Feed browser, activity bars, parcel timeline, fitness ring, world clock, steps/calories, wallet, battery health, quote card, countdown, calendar and photo collage, each at four size classes |

Acceptance for each: rebuilt in Studio on both surfaces, screenshots at 948 × 1048 and
1080 × 2400, exported as a `.lumenpack`, re-imported on a clean profile, and rendered
identically. For Widget Atlas, the test is stronger: every reference widget is rebuilt from
blocks, placed in a stack, and exercised with live data and with every binding null. This is
the "customization to that level" test.

**Plugin proof.** A local "Pulse" plugin contributes one computed block. It is installed from
a file, granted only `host-data`, rendered inside a widget, then disabled; the widget falls
back without changing the pack. The test also asserts that the plugin cannot reach
`LumenNative`, `LumenWidgets`, storage or the network.

## 5. Phase 0 — Contracts, capability registry and a truthful baseline (7 days)

Phase 0 does not implement the customization surface or any schema runtime. It fixes the
interfaces every later phase implements, so no later phase can discover a missing seam. It is
done when every row has an interface, inspector mapping, accessibility rule and coverage
check — not when a validator or UI ships.

- **Capability registry.** `src/os/capabilities.ts` enumerates every field and interaction in
  §2.2: id, scope (global/surface/screen/component/element), value type, default, renderer
  hook, inspector control, accessibility rule and implementation phase. Studio's inspector and
  the coverage test are generated from it. A capability without a row is not promised.
- **Design principles and lint contracts.** `contracts/design.ts` fixes the principle fields,
  recipe ids, lint rules and cover constraints; `verify-design.mjs` proves every rule has a
  scope and a remediation.
- **Document and plugin interfaces.** `src/os/contracts/documents.ts` holds the five document
  interfaces; `contracts/plugins.ts` holds `PluginManifest`, `PluginNode`, permissions and the
  RPC. Types only: no validators, defaults, persistence or host. Each phase adds its schema,
  validator, migration and runtime where it is implemented.
- **Renderer contracts.** `RenderContext`, `CompositionRenderer`, `WidgetRenderer`, `measure`,
  `hitTest`, `a11y` and the legacy/document adapter. The legacy components must be expressible
  through the same contract before anything is replaced.
- **Plugin boundary.** Block-only manifest, `host-data` permission and RPC contracts. The sandbox host,
  install/revoke UI and runtime limits are Phase 3; Phase 0 fixes what a plugin may declare.
- **Data, action, asset and persistence interfaces.** `DataSource` (read, subscribe,
  permission, fallback, refresh), `Action` (open, deep link, panel, toggle, intent), asset and
  pack handles, per-surface persistence. Implementations land in the phase that needs them.
- **Persistence contract.** Document keys, atomic write, migration chain and corruption
  fallback are fixed here; the store lands in Phase 1. `Settings` stays v1.
- **Flag and baselines.** Per-surface `lumen.compose.v1` (default off), screenshot baselines
  of today's home, lock, shade, drawer and settings at 948 × 1048 and 1080 × 2400; both paths
  run side by side.
- **Platform probe.** `scripts/verify-platform.mjs` records the target WebView's support for
  CSS variables, variable fonts/OpenType, `background-clip: text`, `mix-blend-mode`,
  `backdrop-filter`, `mask-image`, container queries, `ResizeObserver`, Web Animations,
  IndexedDB and `Intl` zones. Unsupported features get a declared fallback; desktop Chromium
  is not device proof. In the release chain it is static by default: `verify:platform:device`
  (which exits 1 without `artifacts/platform-report.json`) runs only with `--with-device`,
  `LUMEN_REQUIRE_DEVICE=1`, or when a report already exists. A machine with no Flip 7 runs a
  normal release; a device-required run cannot pass without proof.
- **Coverage harness.** `scripts/verify-capabilities.mjs` fails if a registry row lacks an
  interface, renderer hook, inspector control, a11y rule, test or phase. It does not pretend a
  validator exists before its phase.
- **Re-baseline the published record (done).** The README, the handoff page and the release
  record moved to the new digest with explicit approval; the full release rebuilt twice
  byte-identically before `docs-metadata` and `handoff-bundle` passed.
- **Gate:** typecheck, `verify:capabilities`, `verify:design`, `verify:platform`, the resolver
  snapshot and the existing gates — 14 in total, all wired into `scripts/release.sh`. The
  static platform gate is part of every release; device proof is a separate, explicitly
  invoked requirement (§17.2).
- **Status (2026-11-11).** Contracts, gates and the per-surface composition switch are done
  and wired; `bun run release` exits 0 with all 14 gates (§13) for 1.7.6, and the browser
  harness passes 472 checks. The device-required platform gate passes on the recorded report
  from an SM-F766U (Android 17, WebView 156): 12/12 features supported. A 1.7.6 device pass on 2026-11-11 confirmed installation, Lumen as Home, both
  surfaces and the notification, media and permission flows. Fold diagnostics, on-device
  widget hosting and the manual 44 px audit were not re-checked and remain unverified.
- **Composition switch (done).** Each surface has its own Phase 0 flag — `lumen.compose.v1`
  on the cover, `lumen.compose.main.v1` on the inner screen — read through `src/os/compose.ts`
  rather than `Settings` v1. An absent key is off, so the legacy surface renders with no extra
  shell markup. An enabled key calls the single documented entry point, `composeEntry()`,
  which falls back explicitly (never a blank surface) until Phase 2 registers a
  `CompositionRenderer` through `registerCompositionRenderer()`; the flag, path, reason and
  renderer state are visible under Settings → Diagnostics & platform → Composition flag.
  Rolling back is removing the key.
- **Remaining work.** The frozen screenshot baselines are done: ten approved captures under
  `artifacts/baselines/phase-0/` with pinned conditions, checked by `bun run verify:baselines`, and
  refreshed only by `bun run baseline:update`. Phase 0 closed on 2026-11-11 with the device results
  in [`docs/phase-0-todo.md`](phase-0-todo.md); fold diagnostics, on-device widget hosting and the
  manual 44 px audit are deferred to a later device session. Phase 1 has started.

### 5.1 New files

None of these exist today; Phase 0 creates only these contracts.

| File | Responsibility |
| --- | --- |
| `src/os/capabilities.ts` | The single registry of every customizable capability, its scope, type, default, validator phase, inspector control, a11y rule and phase. |
| `src/os/contracts/documents.ts` | Interfaces for `ThemeDoc`, `LayoutDoc`, `WidgetDoc`, `MotionDoc` and `PackManifest`. |
| `src/os/contracts/render.ts` | `RenderContext`, `CompositionRenderer`, `WidgetRenderer`, `measure`, `hitTest`, `a11y`, legacy adapter. |
| `src/os/contracts/data.ts` | `DataSource`, refresh and fallback contract. |
| `src/os/contracts/actions.ts` | `Action` union and dispatcher contract. |
| `src/os/contracts/plugins.ts` | `PluginManifest`, `PluginNode`, permissions and typed RPC. |
| `src/os/contracts/persist.ts` | Per-surface keys, atomic write, migration and backup contract. |
| `src/os/contracts/design.ts` | Principle fields, recipe ids, lint rules and cover constraints. |
| `src/os/settings/v1.ts` | Frozen `Settings` v1 contract and compile-time check. |
| `scripts/verify-design.mjs` | Design-contract coverage: every rule has a scope, message and remediation. |
| `scripts/verify-platform.mjs` | WebView capability report and required fallbacks; static in every release, `--require-device` fails without a report. |
| `scripts/verify-capabilities.mjs` | Coverage gate: registry ↔ interface ↔ renderer ↔ inspector ↔ a11y ↔ test. |

## 6. Phase 1 — Studio shell, tokens, cascade and art direction (8 days)

The reference-led replacement for the current stacked-card editor — verdict, wireframes,
transaction architecture, phases and tests — is in [`studio-2-plan.md`](studio-2-plan.md).

Build one Studio shell from the capability registry, not hand-written rows: modes, canvas,
inspector, history and preview are shared from the start; later phases add modes, not editors.
Extend `ThemeDoc` to the full token set in §2.2 and the principles in §3.1: state colours,
dynamic palette, materials/elevation, per-role type with variable axes and OpenType features,
RTL/direction, principles, lint and per-app icon overrides.

**Status (2026-11-11).** Phase 0 closed and Phase 1 started. The theme foundation is in:
`schema/theme.ts` (v2 defaults, authorable limits, path-naming validator), `theme/migrate.ts`
(settings-derived, non-destructive, tolerant of stored documents) and `theme/apply.ts` (token →
CSS-variable and `data-*` resolver), covered by `bun run verify:theme`. The store now holds a
document per scope (`lumen.theme.v1` plus per-surface overrides and per-app overrides), cascades
OS → user → app, mirrors Settings v1 in both directions for user scopes, and `OsRoot` renders
through the resolver; the browser harness proves runtime writes, reload persistence, the Appearance
round-trip and the app-scope cascade including clear-to-inherit and per-app isolation. Studio ships
as an editor over the live document: OS, user and app scope tabs, an app picker, inheritance and
reset, the full token set, bounded undo/redo, design lint, theme packs and eleven presets expressed as
complete documents, with one shared wallpaper picker used by Studio and Appearance. Deeper
screen/component/element scopes remain in [`docs/phase-1-todo.md`](phase-1-todo.md).

### 6.1 Existing files touched

| File | Change |
| --- | --- |
| `src/os/OsRoot.tsx` | Apply the resolved theme (CSS variables + `data-*`) instead of the five inline appearance values. Shell and surface sizing untouched. |
| `src/os/store.tsx` | Load per-surface theme docs (`lumen.theme.v1`, `lumen.theme.main.v1`), migrate from v1 settings, expose `theme`, `setTheme`, `resetTheme`, `resolve(scope)`, and write through to legacy keys so untouched components keep working. |
| `src/os/apps/SettingsApp.tsx` | Appearance becomes a summary plus **Open Studio**; wallpaper adoption/picker moves to `studio/WallpaperPicker.tsx`; dead state/refs removed; Accessibility binds to the theme doc. |
| `src/os/apps/registry.ts` | Register the `studio` built-in app. |
| `src/os/components/ui.tsx` | Add `ColorField`, `TokenRow`, `ScopePicker` primitives reused by Studio. |
| `src/os/defaults.ts` | Re-export presets from `theme/presets.ts` during the transition. |
| `src/styles.css` | Role variables (`--surface`, `--ink`, `--line`, `--radius-*`, `--rule-opacity`, `--space-unit`, `--motion-scale`) with existing aliases mapped onto them; keep current `data-*` selectors until Phase 6. |
| `package.json` | Add `"verify:theme": "bun run scripts/verify-theme.mjs"`. |
| `scripts/verify-browser.mjs` | Phase 1 harness checks. |

Not touched: `src/os/types.ts` (the `Settings` interface stays v1; the theme lives beside
it), native Java, release scripts, README.

### 6.2 New files

None of these files exist today. Phase 0 supplies only the interfaces in
`contracts/documents.ts`; Phase 1 owns the theme schema, resolver and persistence.

| File | Responsibility |
| --- | --- |
| `src/os/schema/theme.ts` | `ThemeDoc` v2 types, defaults, limits and validator. |
| `src/os/theme/apply.ts` | Resolver from tokens to CSS variables and `data-*`; snapshot-tested. |
| `src/os/theme/scope.ts` | The cascade: resolve a property at global/surface/screen/component/element, with pinned overrides. |
| `src/os/theme/migrate.ts` | `themeFromSettings(s)` and `migrateTheme(stored)`, non-destructive. |
| `src/os/theme/presets.ts` | Five existing presets plus Archive, Signal, Catalogue as full documents. |
| `src/os/persist/docs.ts` | Per-surface document keys, atomic write, first-run derivation, migrations, backup/restore. |
| `src/os/studio/Studio.tsx` | One shell: mode switch, artboard, canvas, inspector, history and preview. |
| `src/os/studio/ThemeMode.tsx` | Theme mode: presets, token groups, principles, scope picker, reset, import/export. |
| `src/os/studio/lint.ts` | Design lint: contrast, tap targets, overflow, spacing, font/accent counts, image resolution, motion budget, cover density. |
| `src/os/studio/principles.ts` | Principle presets for Archive, Signal, Catalogue and Widget Atlas; editable, not locked. |
| `src/os/studio/WallpaperPicker.tsx` | Extracted Android wallpaper adoption and image picker. |
| `src/os/studio/useHistory.ts` | Bounded undo/redo with coalesced slider edits; reused by every studio phase. |
| `src/os/studio/pack.ts` | `.lumenpack` read/write, validation and atomic apply. Phase 1 ships theme-only packs; later phases add layout/widgets/assets. |
| `scripts/verify-theme.mjs` | Migration, preset completeness, cascade resolution, validator rejects, pack round-trip. |

### 6.3 ThemeDoc mapping onto today's keys

| ThemeDoc v2 | Today's source | Migration rule |
| --- | --- | --- |
| `mode` | `theme` | copied |
| `color.accent` / `accentAlt` | `accent` / `accent2` | copied verbatim |
| `color.bg`, `surface`, `surfaceAlt`, `ink`, `inkMuted`, `line` | not stored | seeded from the mode; `contrast: 'high'` raises `line` to 0.28 alpha and `inkMuted` to `#C9CED8` dark / `#3F4550` light |
| `type.families` | `font` | `sans` / `display` / `mono` map to the built-ins; asset fonts are additions |
| `type.scale` | `fontScale` | copied (0.9 / 1 / 1.15 / 1.3; Studio allows 0.9–1.3) |
| `type.steps` | not stored | new defaults 72 / 30 / 16 / 12, tuned against the current rendering in Phase 1 |
| `type.displayWeight` | not stored | 600 |
| `type.tracking` | not stored | -0.012 sans / -0.02 display & mono, matching the current `.os` CSS |
| `type.lineHeight` | not stored | 1.35, matching `.os` |
| `type.uppercaseLabels` | not stored | false |
| `geometry.corner` | `corner` | copied; radii: soft 30/38, round 46/50, square 14/18 |
| `geometry.border` | not stored | 1 |
| `geometry.ruleOpacity` | not stored | 0.12 dark / 0.16 light |
| `geometry.shadow` | not stored | default `none`; Phase 6 removes decorative shadows |
| `density` | `gridGap` | compact when 0–9, airy when 10–24 (default 12); choosing a density writes `gridGap` 8 or 18 |
| `spacing` | not stored | new defaults: unit 4, gutter 12, margin 24, baseline 8 |
| `motion.speed` / `spring` / `reduced` | `motion` | speed 1 / soft; `reduced = !motion` |
| `principles` | not stored | seeded per preset: 12-col grid, 8 px baseline, editorial hierarchy, standard contrast, regular rhythm, flat material, asymmetry; motion character is seeded into MotionDoc |
| `icons` | `iconStyle` | `soft` / `pixel`; `mono` and asset packs are new |
| `wallpaper` | `wallpaper`, `wallDim`, `customWallpaper` | copied byte-for-byte; `grain` new, default 0 |

Keys that stay in `Settings` in Phase 1: clock face/time, app labels, icon size, columns,
dock, home, folders, hidden apps, quick tiles, PIN, privacy guard, split state, gestures,
AOD, notification preferences.

### 6.4 Migration behaviour

1. Load `Settings` exactly as today, including the existing `merge` fix-ups.
2. If the theme key is absent, derive a `ThemeDoc` from the table and save it; do not rewrite
   `Settings`.
3. Preserve verbatim: accent/accent-alt, wallpaper id, `customWallpaper`, `wallDim`, font,
   corner, icon style, font scale, contrast, animations, haptics, theme, `themePreset`,
   `themeUpgrade` (a pending prompt stays pending), app labels, columns, gap, icon size,
   dock, home, hidden, folders, quick tiles, PIN hash/salt and locked apps, privacy guard,
   split state, gestures, AOD, category names and disabled categories.
4. Cover and inner migrate independently (separate storage keys).
5. Invalid stored data: keep the original untouched, show one error, use the derived
   document in memory; never blank the launcher.
6. Unknown fields are preserved through read/write; new validators ignore them rather than
   rewriting the document. Phase 6 removes duplicated keys only after every consumer reads
   the theme; until then the write-through keeps a downgrade safe.

### 6.5 Pack validation (Phase 1: theme only)

Format: `{ "kind": "lumen.profile", "v": 1, "exportedAt": ISO-8601, "theme": ThemeDoc }`,
inside a `.lumenpack` ZIP with `profile.json` and `assets/`.

Reject: non-ZIP/oversized packs; wrong kind/version; unknown top-level or theme keys;
non-hex colours (no `rgb()`, `hsl()`, `var()`, gradients, `currentColor`); non-finite or
out-of-range numbers (scale 0.9–1.3, tracking -0.04–0.02, ruleOpacity 0–1, border 0–3, dim
0–100, weights in the allowed set); enums outside their unions; unknown wallpaper id unless
`custom`; custom wallpaper that is not `data:image/(png|jpeg|webp);base64,` or exceeds
1,500,000 chars; `http:`, `https:`, `blob:`, `file:` or `javascript:` anywhere in an asset
reference; keys named `__proto__`, `prototype` or `constructor`; strings over their limits or
containing control characters. Import is atomic.

### 6.6 Acceptance

- Five existing presets render identically after migration (attribute/value snapshot).
- Type scale, steps, accent, corner, density and motion update the live canvas, persist per
  surface and leave the other surface untouched.
- Cascade: pin a value at screen scope, verify it beats the surface token and that clearing
  it falls back; export/import reproduces every resolved value.
- Export cover → import inner: the cover stays untouched until the import targets it.
- Browser harness: open Studio, change scale, reload, persists; export → import → identical
  `data-*`/CSS variables; reject a remote wallpaper URL; keyboard-only colour edit; 44 px
  targets at both geometries.
- The nine gates that pass today (typecheck, import, surface docs, JVM, manifest, signature,
  parity, strings, reproducible) keep passing, and `verify:theme` and `verify:design` pass;
  the Studio shell opens in theme mode and other modes are stubbed.

## 7. Phase 2 — Composition and art direction (14 days)

Compose every Lumen-owned launcher surface in §2.2, not only home and lock. Add responsive
variants per surface and height, symbols/instances, arbitrary transform/opacity/blend/mask,
composition recipes, focal points, negative space, a reference overlay, image treatments and
the full grid/icon/dock/folder controls. Plugin blocks are opaque host slots here; Phase 3
fills them.

Deliver `LayoutDoc` v2: free layers, groups (≤ 3), anchors/constraints, snapping to
grid/baseline, z-order, rotation, per-screen compositions, and migration of `home`/`dock`/
`folders` into the home screen's apps/dock layers. Add `CompositionRenderer` and let
`HomeScreen` choose legacy zones or the document per surface; the legacy path stays until
the document matches. The Layout app's list becomes "Edit layout": drag, resize, snap,
align, reorder layers, group, hide. The cover and inner documents stay independent.

The apps layer remains a real paged grid with the existing app/folder behaviour; the status
bar, dock and gesture bar become movable/stylable layers. Reflow rules: anchored layers stay
attached to their edge; free layers keep their design coordinates and clamp inside the safe
area; the inner screen's live height only redistributes space for layers anchored to bottom.

New: `src/os/schema/layout.ts` (types, defaults, validator), `src/os/layout/scope.ts`
(layout cascade), `migrate.ts`, `render.tsx`, `props.ts` (per-kind prop unions),
`recipes.ts` (editable composition starting points), `src/os/studio/LayoutMode.tsx`,
`src/os/studio/Artboard.tsx`, `src/os/studio/ReferenceOverlay.tsx`,
`src/os/assets/treatments.ts`, `src/os/type/scale.ts`, `scripts/verify-layout.mjs`.
Types start in the Phase 0 `contracts/documents.ts`; Phase 2 owns the schema. Touched: `HomeScreen.tsx`,
`LockScreen.tsx`, `AppGrid.tsx`, `chrome.tsx`, `LayoutApp.tsx` (retired or reduced to a link),
`store.tsx`, `styles.css`, `package.json`, `scripts/verify-browser.mjs`.

Gate: layer math and clamping tests; harness creates an asymmetric home (hero offset, dock
moved, status hidden), reloads, persists, and passes the readability audit at both
geometries and XL text.

## 8. Phase 3 — Widget engine (15 days)

Deliver `WidgetDoc` v1: size classes with optional free size, per-class art direction,
recipes, tones, frame treatments (image, glass, mask, border), stack/grid/free layouts,
nested groups (≤ 2), the block library (rich text, charts, timelines, icon rows, image
layers), bindings with formatting and conditionals, per-block typography and style overrides,
empty/loading/error/denied states as designed states, refresh policy, inline actions, stacks,
native wrappers, asset references and plugin blocks rendered through the Phase 3 sandbox host. Port the
eight built-in cards onto documents to prove the engine; keep the four real-data cards
native and exclude demo-only ones as today. Rebuild the Widget Atlas references as
documents so the engine is proven against the reference set, not just the existing cards.

### 8.1 New files

None of these files exist today; they are what Phase 3 creates. The paths listed under
"Touched" already exist.

| File | Responsibility |
| --- | --- |
| `src/os/schema/widget.ts` | `WidgetDoc` v1 types, block union, defaults, limits and validator. |
| `src/os/widgets/defaults.ts` | Seed documents, caps and `newWidget()` on top of the Phase 3 schema. |
| `src/os/widgets/sources.ts` | Widget binding resolution and refresh on top of the Phase 0 `contracts/data.ts`. |
| `src/os/widgets/render.tsx` | `WidgetView`: resolves bindings, renders blocks, subscribes per binding. |
| `src/os/widgets/style.ts` | Per-block style resolution through the theme cascade. |
| `src/os/widgets/recipes.ts` | Widget recipes and per-size-class art direction (metric, index, photo, chart, quote, feed, clock, wallet). |
| `src/os/widgets/plugin.tsx` | Resolves a plugin block through the sandbox host, validates the returned `PluginNode` and renders the fallback when disabled. |
| `src/os/plugins/host.ts` | Sandboxed iframe host, CSP, typed RPC, timeout/output limits and teardown. |
| `src/os/plugins/registry.ts` | Installed plugins, enable/disable and fallback resolution. |
| `src/os/plugins/permissions.ts` | Permission grant/revoke and the no-network policy. |
| `src/os/plugins/manifest.ts` | Manifest validator, hash pinning and contribution declarations. |
| `src/os/studio/WidgetMode.tsx` | Widget mode in the Studio shell (Phase 4 completes it). |
| `scripts/verify-widgets.mjs` | Schema rejects, fallbacks, caps, round-trip. |
| `scripts/verify-plugins.mjs` | Manifest/hash rejects, sandbox isolation, timeout, disabled fallback and output validation. |

Touched: `widgets.tsx` (built-ins as documents/renderers), `HomeScreen.tsx`,
`LockScreen.tsx`, `LayoutApp.tsx`, `store.tsx`, `defaults.ts`, `styles.css`, `package.json`,
`scripts/verify-browser.mjs`.

Caps: 32 blocks per widget (groups count as one), 16 widgets per surface, 5 list rows,
fallback ≤ 40 chars.

### 8.2 Data sources: API, permission, fallback

Two opt-in permissions are added for real widget data: `READ_CALENDAR` (next event) and
`PACKAGE_USAGE_STATS` (app-activity widgets). Each is requested only when a widget binds
that source, and refusal leaves a documented empty state. Neither is declared for the
published 1.7.6 build; both are Phase 3 changes. `null` never becomes a plausible number.

| Source | Fields | Reads | Permission/access | Fallback |
| --- | --- | --- | --- | --- |
| `battery` | level, charging | `BatteryManager` via sticky `ACTION_BATTERY_CHANGED` | none | `—`; "No battery reading"; "Charge state unavailable" |
| `clock` | time, date, seconds | `Date` + `useNow` | none | never null |
| `media` | title, artist, art, progress, canPlay/Next/Prev | `MediaSessionManager.getActiveSessions`, `MediaController`, `PlaybackState.getActions` | notification-listener grant | "Nothing playing"; "Artist not reported"; gradient art from `track.art`; "Duration not reported"; disabled transport |
| `notifications` | count, latest title/body/app | `NotificationListenerService.getActiveNotifications` | notification-listener grant | `—`; "Nothing waiting. Enjoy the quiet."; "Notification access is off" + grant; "Connecting to Android" |
| `device` | wifi, bluetooth, dnd, airplane | `ConnectivityManager`, `BluetoothAdapter.isEnabled`, `getCurrentInterruptionFilter`, `Settings.Global.AIRPLANE_MODE_ON` | `ACCESS_NETWORK_STATE`; `BLUETOOTH_CONNECT` runtime; policy access for DND | "Unavailable" when null; Quick panel keeps "Android blocks app control" / "Needs policy access" |
| `apps` | count | `queryIntentActivities(MAIN/LAUNCHER)` | `<queries>` only | `—` |
| `usage` | app, minutes, sessions, top apps | `UsageStatsManager.queryUsageStats` | `PACKAGE_USAGE_STATS` special access via `ACTION_USAGE_ACCESS_SETTINGS` | "Usage access is off"; "No activity yet" |
| `calendar` | next title, time, all-day | `CalendarContract` query via `ContentResolver` | `READ_CALENDAR` runtime | "Calendar access is off"; "Nothing scheduled" |
| `batteryHealth` | health, cycles | Android 14 battery extras from the sticky battery intent | none | "Unavailable on this Android" |
| `worldclock` | city, time, day/night | `Intl.DateTimeFormat` with IANA zones | none | never null |
| `weather` | temp, condition | none on native; demo `CITIES` | none | not registered natively; network source is out of scope |
| `static` | text, values | user input | none | user text or empty |

### 8.3 Acceptance

Four real cards render identically from documents; the twelve Widget Atlas references are
rebuilt from blocks at all four size classes; demo cards still cannot reach the native
bundle; unknown blocks/sources/fields, over-cap documents and non-registry bindings are
rejected by `verify:widgets` and by pack import; every fallback in §8.2 is asserted with a
null snapshot; and the manifest adds only `READ_CALENDAR` and `PACKAGE_USAGE_STATS`, both
requested lazily and safe when denied. Plugin blocks render only validated nodes; a disabled
plugin leaves its fallback, a timed-out plugin is destroyed, and no plugin can reach the
bridges or the network.

## 9. Phase 4 — Studio composer (14 days)

Complete the one Studio shell for layout, widgets and motion: layers panel, canvas with
guides and snapping, inspector with scope picker, asset library, live-data/empty-data
preview, duplicate, group, undo/redo, critique mode, design lint and `.lumenpack`
export/import. The inspector is generated from the capability
registry: every row has a control or an explicit reason it is not directly editable. Add
multi-select/align/distribute, symbols, templates, previews at every size and the a11y panel. Widget editing includes size class and free size,
tone, frame and mask, per-block typography, image treatments, chart variants, stack
membership and inline actions. Long-press any element → "Edit" opens Studio on that layer
or widget. The plugin manager installs a local bundle, shows its hash and permission, grants
or revokes, enables/disables, updates and removes; the composer inserts plugin blocks and
previews the disabled fallback.

New: `src/os/schema/pack.ts`, `src/os/packs/manifest.ts`, `src/os/packs/design.ts`,
`src/os/assets/store.ts`, `src/os/studio/Critique.tsx`. The pack manifest, design principles,
asset store and atomic import land here, where the Studio first needs them.

Gate: build the Archive pack's home screen entirely with touch (text, rule, image, widget,
asymmetric placement), save, reload, export, import on a fresh profile, and match the
screenshot at both geometries. Keyboard-only path and 44 px targets verified.

## 10. Phase 5 — Motion and interaction (7 days)

Owns `src/os/schema/motion.ts` (types, defaults, validator) and `motion/presets.ts`.
`MotionDoc` editor: motion character, choreography, page/panel/lock transitions, per-element
entrance with stagger, duration/easing scrubbing, reduced-motion policy. Gesture remap
(up/down/long-press/double-tap/edge) and per-action haptics. Add shared-element and
scroll/parallax transitions, gesture-driven progress and per-element reduced motion. V1 uses
presets and per-element controls; a full keyframe timeline is explicitly later.

Gate: authored motion plays within budget on the cover; reduced motion disables it; a
gesture remap survives reload; no layout shift during transitions.

## 11. Phase 6 — Editorial pass and art-direction packs (5 days)

Apply the type scale, rules, index rows, masthead/folio components and spacing system across
Home, Drawer, Settings and the shade; remove the decorative gradients/glass (the stylesheet
has 14 `backdrop-filter` uses and a stage glow today). Ship Archive, Signal, Catalogue and Widget Atlas as `.lumenpack`s, each with principles,
recipes, reference notes and motion character. Retire the duplicated v1 appearance keys once every consumer reads the theme.
Retire `LayoutApp` and the Appearance controls once Studio covers them; delete legacy widget
CSS only when no legacy path remains. Finish packs with assets, migrations/backups, RTL and
the accessibility audit.

Gate: all four packs pass §4; contrast ≥ 4.5:1 for body text in every preset; no
horizontal overflow in either density; readability audit green at both geometries.

## 12. Phase 7 — Hardening (7 days)

Migrations from 1.2.x presets, flat v1 settings and stack widgets; abuse cases (16 widgets ×
32 blocks, 500 apps, 32 assets); performance (binding-level subscriptions, memoised widget
trees, 60 fps target on the cover, no clock-driven full re-render); security (zip bombs, path
traversal, SVG scripts, oversized documents, permission denial, a malicious plugin attempting
bridge/DOM/network access, an infinite loop and an oversized output); design-lint, image-
treatment, type-scale and motion-character regressions; docs, keyboard map, backup/restore.
Add `theme-contract`, `composition-schema`, `widget-schema`, `design-contract`,
`plugin-contract` and `plugin-sandbox` gates to `release.sh`, the README table, the handoff
`<ul id="release-gates">` and the fault harness.

## 13. Verification and the observed release run

### Release chain (2026-11-10)

| # | Gate | Result | Exit |
| --- | --- | --- | --- |
| 1 | typecheck | pass | 0 |
| 2 | capability-coverage | pass — 15 areas, 84 capabilities, five document interfaces | 0 |
| 3 | design-contract | pass — 13 design rules, 7 recipes, cover constraints | 0 |
| 4 | platform-contract (device) | pass — 12/12 on SM-F766U (Android 17, WebView 156) | 0 |
| 5 | import-fixture | pass | 0 |
| 6 | surface-diagnostics-docs | pass | 0 |
| 7 | native-jvm-tests (22 tests) | pass | 0 |
| — | build native + APK (staged) | pass | 0 |
| 8 | manifest-home | pass | 0 |
| 9 | signature | pass — signer `83950a41…` | 0 |
| 10 | bundle-parity | pass — packaged JS `337f6fd5…` | 0 |
| 11 | strings | pass | 0 |
| 12 | reproducible-build | pass — two builds `0cf7d014…` | 0 |
| 13 | docs-metadata | pass — 14 gates, 567,877 bytes | 0 |
| 14 | handoff-bundle | pass — site bundle, 82 files, including the device report | 0 |
| opt | browser-harness | not run in this chain (opt-in `--with-browser`) | — |

`bun run release` exited **0** with all 14 gates. The published APK is
`0cf7d01458372ecdf327b08fc2a9d45ef86f3f84b7fb777f6dc0c69f9049e0e0`, 567,877 bytes, version
1.7.6 (versionCode 17), signed by `83950a41…` and bundling `337f6fd5…`. Two consecutive
builds were byte-identical before the record and the handoff bundle were published.

The device-required form of the platform gate now passes on the real report:
`bun run verify:platform:device` exits **0** for `artifacts/platform-report.json` captured on a
Samsung SM-F766U (Android 17, Android WebView 156.0.8078.47) at 2026-11-11T01:40:23.778Z; all
twelve probes report `supported: true`. This proves the target WebView features, not the
launcher’s touch, HOME registration or widget interaction, which still need a hands-on pass.

## 14. Deliberate limits

These are the only caps left, and they are security/performance caps rather than taste caps:

- **No arbitrary code in documents.** No `eval`, no user JavaScript, no remote HTML in a
  composition. Documents are declarative.
- **No network data sources.** Assets are local. Weather stays demo-only; calendar is real
  only behind `READ_CALENDAR`, and usage only behind usage access. Steps, finance, astrology
  and health stay static/manual until a real source is added.
- **Third-party Android widgets cannot be restyled.** They are placed, sized and layered as
  native overlays, nothing more.
- **Not a ROM.** Lumen runs on One UI. Samsung does not expose a third-party cover-screen
  API; on a retail Flip 7 the closed cover is still owned by FlexWindow, and Lumen says so
  in the app. Nothing here changes that.
- **Performance budgets.** 16 widgets per surface, 32 assets, 4 fonts, 8 MB per surface /
  16 MB per pack; a composition that exceeds the budget is rejected at save/import, not
  allowed to jank the cover. Effects are budgeted separately: at most two blur/backdrop
  layers per surface, grain as a tiled texture, image treatments precomputed and no animated
  filters.
- **No free 3D/WebGL/video layers, live/video wallpapers or Lottie.** Static images, shapes,
  text, data bindings and functional motion are the ceiling.
- **Plugins are the only code, and v1 plugins are blocks only.** A local `.lumenplugin`
  bundle runs only in a sandboxed iframe with an opaque origin: no DOM, no
  `LumenNative`/`LumenWidgets`, no direct storage, no network. It returns a validated
  `PluginNode` tree only; the host renders it. Installs are hash-pinned and user-approved;
  there is no marketplace, auto-update or silent grant. A hostile plugin is still untrusted
  code: the sandbox reduces risk, it does not eliminate it.
- **No network in the plugin API v1.** A plugin cannot fetch. Adding network later requires a
  per-origin allowlist and a separate security review, not a manifest flag.

## 15. Non-goals

- Flashable ROM, kernel or system-partition changes.
- Theming system UI outside Lumen's window.
- Cloud sync, a marketplace or auto-updating plugins; packs and plugins are local files.
- An icon-pack importer for proprietary formats; SVG asset packs are the supported path.
- AI generation, Figma import, a full keyframe timeline, video/Lottie/3D/WebGL layers, or
  native plugin code. The art ceiling is static imagery, type, shape, data, texture and
  functional motion.

## 16. Effort and order

| Phase | Days |
| --- | --- |
| 0 Contracts + capability registry + baseline | 7 |
| 1 Studio shell, tokens, cascade, art direction | 8 |
| 2 Composition and art direction | 14 |
| 3 Widget engine | 15 |
| 4 Studio completion | 14 |
| 5 Motion + interaction | 7 |
| 6 Editorial + art-direction packs | 5 |
| 7 Hardening | 7 |
| **Total** | **~77 focused days (15.5 weeks part-time)** |

```
0 → 1 → 2 → 3 → 4 → 5 → 6 → 7
```

Phase 2 can start once Phase 1's cascade lands. Phase 3 needs Phase 2's layer primitive for
placement but its widget document work can overlap. Phase 4 needs 2 and 3. Phase 5 can run
alongside 6. Nothing in 1–7 is useful unless Phase 0 re-baselines the release record, because
every phase gate ends in the same release chain.

**Contingency.** 77 is the focused estimate, not a commitment. Plan against **85 days**: keep
8 days unallocated for Phase 3 (widget engine), Phase 6 (packaging/retirement) and Phase 7
(device/security). Do not absorb overruns by cutting schema validation, the plugin sandbox,
accessibility, device validation or the release gates.

**Cut list, in order, if the contingency is exhausted:** defer the remaining reference
widgets beyond the three used to prove the engine; defer the Catalogue pack; defer
scroll/parallax and kinetic type while keeping transitions, stagger and reduced motion.
Never cut the engine, the sandbox, lint, or device validation.

## 17. Implementation readiness

The plan is feature-complete; these are the conditions that make it executable.

### 17.1 Vertical slice and gate

Each phase ships one vertical slice end-to-end behind the flag. No phase starts until the previous
gate is green; no phase is "done" with a red gate. Every phase ends with a cover and inner
demo, screenshots at both geometries, the relevant `verify:*` gate, a migration/fallback test
and a rollback flag.

### 17.2 Platform and device proof

Desktop Chromium does not prove Android WebView. Phase 0 records the target WebView's CSS/JS
support and declares fallbacks, and that static contract runs in every release;
`verify:platform:device` is the device-required form and fails without a report, so an ordinary
release on a machine with no Flip 7 stays green while the device gate can never pass on a guess. The browser harness cannot prove the cover host, FlexWindow,
`AppWidgetHost`, media/notifications, wallpaper adoption, fold/surface switching, haptics or
font rendering. Before release, run a physical Flip 7 or a device farm on the same One UI and
WebView build. If no device is available, those gates stay **unverified**; the plan is not
release-ready.

### 17.3 Effects and motion budget

60 fps on the cover is the target under 16 widgets × 32 blocks. Blur/backdrop is capped at
two layers per surface; grain is tiled; treatments are precomputed; no animated filters. A
motion sequence longer than 400 ms or more than two concurrent animations needs a warning.

### 17.4 Studio correctness

Every gesture is one transaction; undo/redo is one stack across modes; previews are
read-only; no partial document is written; the last valid document is recovered after a
crash. Studio itself must be keyboard and screen-reader operable, not only its output.

### 17.5 Lint severity

| Rule | Severity | Fix |
| --- | --- | --- |
| Body contrast < 4.5:1, large text < 3:1 | error | change ink or add a scrim |
| Tap target < 44 px | error | enlarge or separate |
| Text overflow/clipping | error | reflow or reduce |
| Missing asset or invalid schema | error | replace or fix |
| Text over image without a scrim | error | add a scrim |
| > 2 families or > 3 weights | warning | reduce |
| > 1 accent or > 3 treatments | warning | reduce |
| Spacing off the 4/8 grid | warning | snap |
| Motion > 400 ms or > 2 concurrent | warning | shorten |
| Cover with > 2 type sizes or > 1 chart | warning | simplify |

Contrast is computed against the resolved background. For image backgrounds, require a
scrim or an explicit override; do not pretend a pixel sample is reliable.

### 17.6 Sandbox contract

`sandbox="allow-scripts"` only; no same-origin, forms, popups, top-navigation or modals;
`referrerpolicy="no-referrer"`; CSP as in §3.6; hash checked before every mount; iframe torn
down on timeout. A plugin cannot add HTML, CSS, layers, sources, actions, presets or network.
