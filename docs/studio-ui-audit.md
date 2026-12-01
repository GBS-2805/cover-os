# Studio editor — hierarchy, arrangement and accessibility audit

Audited 2026-11-28. Scope: the step-1 cover editor in `src/os/cover/Studio.tsx` as `?edit=1` renders it — the
top bar, the preview with its safe line and hit rects, the four-tab sheet, the bottom bar, and Play. The
launcher, the brief's later tabs (`Style`, `Data`, `Do`) and the rest of the shell are out of scope, except
where the shell's own landmarks show up as violations.

## Method

- Skills read and followed: `accessibility` (WCAG 2.2) and `web-design-guidelines`.
- **axe-core 4.14.1** (already in `node_modules`, injected into the page — nothing installed) run in Chromium
  against `[data-cover-studio]` in four states: 390 × 844 with the `+` tab, 390 × 844 on Edit with nothing
  selected, 390 × 844 on Edit with `p1` selected (sheet peeked), and 1100 × 1300 with the `+` tab.
- Contrast computed through the repo's own `contrastRatio` (`src/os/lib/contrast.ts`), with the low-alpha
  surfaces composited, not guessed.
- Manual: DOM queries for landmarks, headings, roles, tab semantics, target rectangles and live regions; a
  scripted Tab pass at 390 × 844 recording every stop, its rect and its computed outline; screenshots of the
  `+`, Edit and Play states at both sizes.
- **Not run:** Lighthouse, any screen reader, 200 % zoom, Windows High Contrast, `prefers-reduced-motion`
  emulation, or a physical phone. This is not a conformance claim.

## What axe reported

| Rule | Impact | Node | Why |
| --- | --- | --- | --- |
| `aria-allowed-attr` | critical | `button[data-cover-tab=face|layers|edit|add]` | `aria-pressed` is not allowed on `role="tab"` |
| `nested-interactive` | serious | `div[data-cover-hit="p1"]` | the resize handle is a focusable `role="button"` inside the piece's `role="button"` |
| `landmark-no-duplicate-banner` | moderate | `header[data-cover-topbar]` (1100 × 1300) | the stage's own `<header>` and the editor's both map to *banner* |
| `landmark-no-duplicate-contentinfo` | moderate | `footer[data-cover-bottombar]` (1100 × 1300) | same, for the two `<footer>`s |
| `color-contrast` | incomplete, 8 nodes (390) / 28 (1100) | — | axe cannot resolve layered backgrounds; covered by the table below |
| `label-content-name-mismatch` | incomplete, 1 node | `button[data-cover-tab="add"]` | visible “+” is not part of the accessible name “Add a piece” |

## Serious findings by hand

1. **The tab strip is a tablist in name only.** `role="tab"` with `aria-pressed` (Studio.tsx:409–427), no
   `aria-selected`, no `aria-controls`, no `role="tabpanel"`, and no arrow-key roving focus. Measured:
   `aria-selected` null on all four, `tabpanel` count 0, `tablist` has no accessible name. Screen readers
   announce a pressed button, not a selected tab, and the panel is not associated with the tab.
2. **The preview's focus order is 24 stops and it moves under the user.** Twelve pieces (Studio.tsx:349,
   `role="button"` on a `div`) plus the resize handle of whichever piece is focused (Studio.tsx:375) — the
   handle only exists while its piece is selected, so tabbing through the preview inserts and removes stops
   as it goes. A scripted Tab pass from Back ran `Cover → Main → Play → p1 → handle p1 → p2 → handle p2 …`
   and had not reached the sheet after 26 presses: the Edit panel, the tabs and Done are 24 stops away.
3. **The only save feedback is not announced, and it is clipped exactly when it matters.** The status line
   (Studio.tsx:453) is a `<span>` with `title`, no `role="status"`/`aria-live` — “Saved · 19 blocks”,
   “Undone”, “Refused: …” are silent to assistive tech. At the 70 px peek the sheet is 70 px tall (grab 22 +
   tab row 46) and the status line measures top 789.6, bottom 822.1 while the sheet's bottom is 772, so the
   sheet's `overflow: hidden` clips it. A pick always peeks the sheet — so the confirmation disappears at the
   moment it is produced.
4. **No heading structure, no main landmark, no skip link.** The studio contains 0 `h1`–`h6`; the whole
   document has 0 headings and 0 `main`/`role="main"`, 2 `<header>` and 2 `<footer>` elements. “Starter
   pieces”, “Ink” and “p19 rect” are `<b>`s, so heading navigation is empty and there is nothing to skip to.
5. **The focus ring changes outside the canvas.** `.os button:focus-visible` (styles.css:520–524) draws a
   2 px ring in `var(--focus-ring)`; `--focus-ring` is only set on `.os`, and the full-window editor lives
   outside it. Measured in the fill layer: `outline: auto 0.8px rgb(238, 238, 238)` — the UA ring, thin and
   near-white on `#0B0B0C`. Inside the mock (1100 × 1300) the app's ring applies.
6. **Fold-screen safe areas are ignored.** `index.html` sets `viewport-fit=cover`; `.cover-studio-fill` is
   `inset: 0` with no `env(safe-area-inset-*)`, so a notched phone draws the top bar under the status bar and
   the bottom bar under the home indicator. The in-mock editor inherited the device frame instead.
7. **Target sizes at 390 × 844.** The sheet grab is 390.4 × 22 (2.5.8's 24 px floor, and its 24 px circle
   would overlap the tab row below it); the “Opens” select is 104 × 36; the resize handle is exactly 24 × 24.
   Back, Play, Done and the three bottom-bar buttons are 44; the tabs 46; `+` 46 × 46.
8. **Two labels disagree with their visible text.** The `+` tab (visible “+”, name “Add a piece”) and the
   “Opens” row (`aria-label="App this piece opens"` over a visible “Opens” label) both break 2.5.3's
   label-in-name, which matters for voice control (“click Opens” does nothing).

## Contrast, measured

| Pair | Ratio | AA text (4.5) |
| --- | --- | --- |
| `ui` #EDEAE4 on `ink` #0B0B0C | 16.39 | pass |
| `ui` on `sheet` #101013 | 15.82 | pass |
| `muted` #9A968C on `sheet` | 6.44 | pass |
| `muted` on a .04 card | 5.95 | pass |
| `mutedDeep` #8A867C on `sheet` (status, notes) | 5.23 | pass |
| `mutedDeep` on a .04 card (layer ids) | 4.83 | pass |
| `orange` #FF5C30 on `ink` (Play, active tab) | 6.39 | pass |
| `paper` on `ink` (face) | 16.33 | pass |
| **“Main” segment: `muted` at .4 over `ink`** | **1.99** | exempt as an inactive component, but it reads as broken |
| **Undo/Redo disabled: `ui` at .35** | **2.88** | exempt as disabled, same reading |

Text colour is not the problem: every live label passes AA. The two failures are the two states the design
uses opacity to express, and at ~2:1 they read as rendering faults rather than as unavailable.

## Hierarchy and arrangement

Read from the 390 × 844 and 1100 × 1300 screenshots and from the DOM.

1. **The accent carries four meanings at once.** Orange is the primary action (Done, filled), the secondary
   action (Play: orange border, orange text, orange dot), the destructive action (Remove piece, orange
   border and text) and the selection (the piece's 2 px orange outline and its orange handle). Nothing tells
   the eye which orange is “the” action.
2. **Two primaries at opposite corners.** Done (solid) bottom-right and Play (outline + dot) top-right; the
   brief wants Play to be a preview, so the weaker treatment should be the one with the border.
3. **Two orange rectangles in the preview.** The 36 px safe margin is a dashed orange rect drawn over the
   artwork; the selected piece is a solid orange rect. At 239 × 264 (phone, sheet open) they read as two
   selections rather than “boundary” and “selection”.
4. **The top bar is at capacity and half of it is dead.** At 390 px the bar is 336 px of content (16 px
   gutters, Back 67, switch 130, Play 84, two 12 px gaps). The Cover/Main switch is its widest element and
   the Main half is `aria-disabled`, focusable, and does nothing.
5. **The sheet has no title and no saved state of its own.** Tab row → panel → status, with the status
   clipped at peek (finding 3). Nothing in the top or bottom bar says whether the document is saved.
6. **The `+` panel is denser than the brief.** Four columns at 390 px (77 px tiles) where b87 says ~111 px
   (three columns); the second row is cut by the sheet body's scroll with only a scrollbar as the cue, and
   “6 of 40” is the sole sign there is more below.
7. **The bottom bar weights four unequal actions equally.** Four 1fr columns put Shuffle beside Done at the
   same width; with Undo and Redo at 2.88:1, three of the four columns are grey and one is solid orange.
8. **The Edit panel's identity line is not a heading.** “p19 · rect” is bold text; the panel's structure is
   four label/value rows of equal weight, and the destructive action sits alone under them.
9. **The preview is the only description of the face.** It is `aria-hidden` art plus twelve hit rects whose
   names are the block id, type, cell and size (`aria-label` on Studio.tsx:350). There is no summary
   (“11 pieces, 6 × 6 grid”) and no list equivalent in the reading order before the hit rects.

## `web-design-guidelines`, by file

```text
## src/os/cover/Studio.tsx
Studio.tsx:404 - tablist has no accessible name
Studio.tsx:409-411 - role=tab with aria-pressed; needs aria-selected + aria-controls + roving tabindex
Studio.tsx:423-427 - "+" tab: visible label not in the accessible name
Studio.tsx:349-352 - div[role=button] where a native button would do (drag layer is the only reason)
Studio.tsx:375-376 - focusable role=button nested inside another role=button
Studio.tsx:393-398 - sheet is an unnamed section; aria-expanded without aria-controls
Studio.tsx:453 - status span is not a live region; `title` is not announced
Studio.tsx:297, 458 - header/footer per app screen duplicate the page's banner/contentinfo
Studio.tsx:578 - select's aria-label ("App this piece opens") omits the visible "Opens"
Studio.tsx:560-590 - select is 36 px tall at 390 (44 px floor in this file's own tokens)
## src/styles.css
styles.css:520-524 - :focus-visible scoped to .os; the full-window editor gets the 0.8 px UA ring
styles.css:422-427 - .cover-studio-fill: no env(safe-area-inset-*) under viewport-fit=cover
## index.html
✓ lang=en, color-scheme dark, theme-color, viewport-fit=cover
```

## If you want it fixed, smallest first

1. Status line: `role="status"`, and move it out of the clipped zone (above the tab row, or pinned to the
   sheet's bottom with the body scrolling under it) — one element, fixes announcement and visibility.
2. Resize handle: render it as a sibling of the piece's hit rect rather than inside it — kills
   `nested-interactive` and stops the tab order mutating.
3. Tabs: `aria-selected`, `aria-controls`, `role="tabpanel"` + `aria-labelledby`, roving tabindex with
   Left/Right — a contained change to the tab row and the sheet body.
4. `--focus-ring` on `.cover-studio-fill` (or scope the focus rule to the studio root) — one declaration.
5. `padding: env(safe-area-inset-top) …` on the fill layer — one declaration.
6. Grab height 24 px (or 44 with the bar visually centred).
7. Headings: `h2` for the panel titles and a name on the sheet section; drop the inner `<header>/<footer>`
   landmarks for labelled `div`s.
8. Accent budget: one filled primary per screen; give Play and Remove piece neutral borders.

## Resolved (2026-11-28)

Every finding above is fixed in the same change; this section is the record of what the fixes did, measured
after the last edit.

| Finding | What changed | Evidence |
| --- | --- | --- |
| axe `aria-allowed-attr` on the tabs | `aria-selected` + `aria-controls` + `role="tabpanel"` + roving `tabindex`, and Left/Right/Home/End on the tablist | axe: **0 violations** at 390 × 844 (`+` and Edit) and 1100 × 1300; ArrowRight wraps `+` → `Face` and selects it |
| axe `nested-interactive` | the handle is a sibling of the piece's hit rect, `aria-hidden` and pointer-only; Shift with the arrows resizes from the piece | axe 0; Shift+ArrowDown took `p9` 1 × 1 → 1 × 2 and one Ctrl+Z put it back; a handle drag took 1 × 1 → 2 × 1 |
| axe duplicate banner / contentinfo | the editor's bars are plain `div`s, and the screen is the one `role="main"` | landmarks at both sizes: 1 `main`, 1 `header`, 1 `footer`; axe 0 |
| status silent and clipped at the peek | moved into the 24 px grab strip with `role="status"` and `aria-live="polite"` | at the peek: sheet 70, status 702.8–726.8 inside it (was 789.6–822.1, clipped below 772) |
| no headings, main or skip | hidden `h1`, a hidden (or, for the `+` panel, visible) `h2` per panel, and a `.cover-skip` first stop | 390: `H1:Edit the cover`, `H2:Starter pieces`; Tab lands on `cover-skip`, visible with `transform: none`; Enter focuses the active tab |
| focus ring outside the canvas | `[data-cover-studio]` joined the `:focus-visible` rule | the focused tab's outline is the cover accent `#FF5C30` at the rule's width, not the 0.8 px UA ring |
| safe areas | `env(safe-area-inset-*)` padding on `.cover-studio-fill` | **not verifiable here** — every inset is 0 in this browser |
| grab 22 px | 24 px (`GRAB`), which closes the peek exactly | 390: grab 390.4 × 24; peek stays 70 |
| select 36 px | `TOUCH_FLOOR` (44) | 390: 104 × 44 |
| label-in-name | `+` is named “+ Add a piece”; the select's `aria-label` removed so its label is the visible “Opens” | axe: no violation; `+` stays *incomplete* because axe cannot judge a glyph-only label |
| accent inflation | Play is neutral with the one orange dot; Remove piece keeps orange text on a neutral border; the safe line drops to .35 | Play border `rgba(237,234,228,.16)`, text `#EDEAE4`; remove border the same; safe line opacity .35 |
| two primaries | Done is the only filled action and takes the wider column | 390: Done 99.3 px beside Shuffle 76.4 px |
| `+` panel density | 3 columns below 640 px, 4 above | 390: 102.4 px tiles in two rows of three, no cut row |
| a focusable `aria-disabled` Main segment | `disabled` as well as `aria-disabled` | out of the tab order; the switch still announces its state |

Kept deliberately: the brief keeps the safe margin orange and the `+` a glyph, so both stay; axe's
`color-contrast` nodes remain *incomplete* because the surfaces are layered, and the composited table above is
the check for them.

### Review of the fix pass (2026-11-28)

Read again against the running preview, the fixes held, with four things to correct and one real defect:

- **The editor remounted across the 640 px threshold.** It had two mount points — inside `.os` for the mock and
  in `.cover-studio-fill` for a phone — so a viewport crossing 640 threw away the open tab, the sheet's position
  and the selection. It is now one mount at device pixels, either filling the window or framed exactly over the
  device screen (`getBoundingClientRect` + `ResizeObserver`, radius `84 × scale`). A DOM marker survives
  390 → 1100 → 390, and so do the Edit tab, the open sheet and `p9`'s selection; at 1100 the frame is `76, 138,
  948 × 1048`, exactly the screen's rect.
- **The `+` panel opened behind a scrollbar it did not need** — 9 px of content over the body at 390, 1 px at
  1100. Tiles are 128 px and the body's foot padding 2 px: 348 of 348 at both sizes, six tiles and the line
  under them visible, the last row's bottom at 738.6 against a body bottom of 772.
- **Both the tablist and the panel were called “Editor panels”** — the tablist is now “Editor tabs”.
- **`640` appeared twice for unrelated reasons** — the `+` grid's breakpoint is `NARROW_TILES`, next to the
  constant it shares its name with rather than a literal inside JSX.
- **The 0.8 factor on the focus ring is real**: measured again under keyboard focus, the ring is
  `rgb(255, 92, 48)` at the rule's width and offset (the browser reports `1.6px`/`2.4px` for `2px`/`3px`), i.e.
  the accent rather than the UA ring. Worth a look on a display where lengths are not scaled, but the colour and
  the offset are the rule's.

Re-verified after those changes: axe **0 violations** at 390 and 1100; the skip button is the first stop and
Enter lands on the active tab; ArrowRight moves the tablist and the panel; the `+` panel is 3 columns of 107.5
at 390 and 4 of 217 at 1100; Done still returns to the launcher inside `.device-screen`, with no studio layer
left behind.

## Not checked

Lighthouse; a screen reader pass (VoiceOver/TalkBack/NVDA); 200 % zoom and 320 px reflow; Windows High
Contrast; `prefers-reduced-motion`; landscape; a physical phone's safe-area insets (the CSS is in place, the
insets are 0 in this browser); and whether the `color-contrast` nodes axe could not resolve (8 at 390) match
the composited values in this table on a real display.
