# Expediting the OS — the sourcing process, applied to the whole shell

Brainstorm, 30 November 2026, written after the cover's Bencho/thermal pass. **Not an approved plan.
Nothing here is built.** The point is to answer one question: the cover got fast by sourcing, so what does
sourcing look like when the thing being built is the OS itself?

## 0. What actually made the cover fast

Four instruments, and only one of them is code:

1. a **dependency order** (`docs/agents/cover-build-order.md`) that names which stage owns a symptom, so a
   request for "the corners" routes to a stage instead of a redesign;
2. a **source catalogue** with licences and transfer modes (`docs/agents/cover-furniture-sources.md`), so the
   next session starts from a table, not a search;
3. **one gate that counts** (`verify:cover`, 649 checks at the last run), so "more" is a number;
4. a **coverage count against a fixed reference set** — the library is 20 entries of the prototype's 40 — so
   progress is a fraction, not a feeling.

The OS has none of the last three and only half of the first. It has `docs/ux-os-plan.md` (1,075 lines of
ceiling), a registry of 94 capabilities (`verify:capabilities` counts them: 15 areas, 94 capabilities), and 25
gate units. That is the gap in the process, and it is a docs-shaped gap, not a code one.

## 1. Why it reads as two products (the "ugly" diagnosis)

Viewed: `artifacts/evidence/live-preview-home.png` and `artifacts/evidence/customize-editorial-dark.png`.

The editorial layer has a real voice. Customize is serif display against mono captions, one accent, one tone
ramp, and a sentence that admits its own limit — "Tone steps stop before text drops below 4.5:1." That screen
looks designed.

The legacy home does not. Nine app tiles, each a different hue; a glass dock pill; a violet gradient wallpaper;
a weather card the size of a third of the screen whose only content is `Demo forecast · H 25° · L 16°`. Put the
two screens side by side and they are not two screens of one product.

So the ugliness is not a missing component library. It is **two design languages on one device**, plus four
loud defects, in the order they dominate the eye:

1. **Icons.** The most repeated element on the screen and the least designed: filled rounds, white glyph, a
   different hue per app, no shared drawing grid, labels in the platform's default weight. Perceived quality
   is mostly this one item.
2. **Depth.** The dock and the weather card are both floating glass at the same elevation, so nothing leads and
   the eye has no order to follow.
3. **Colour.** The wallpaper gradient, nine icon hues and one accent all compete; no rule says who wins. The
   cover already solved this by resolving ink against the fill behind each piece. The home has no equivalent.
4. **Placeholder content.** `Demo forecast`, a battery at 78, two camera dots. A demo face cannot read as
   finished, whatever the type is doing.

And the cause underneath all four: **two languages**, which is a deletion problem before it is a styling
problem. Restyling the legacy home first is painting over the seam.

## 2. The loop, generalised

The cover's loop was symptom → research → verdict → wave → gate → ledger. Over a shell it becomes five
stations, and the only real difference is where the input comes from:

1. **Gap.** Either a capability row with no renderer — `src/os/capabilities.ts` already carries `renderer`,
   `inspector`, `a11y` and `phase` per row, so a missing capability is a row, not a research project — or a
   measured look defect (contrast, hue count, type sizes).
2. **Survey.** Three to six candidates, timeboxed, each with licence, transfer mode and cost. Not a reading
   list: a decision list.
3. **Verdict.** `build with` / `bake` / `recipe` / `reference` / `skip`, one sentence each. This is where the
   cover saved the most time: the Astryx + `RenderNode` rule killed ninety per cent of candidates in one pass,
   before anyone wrote code.
4. **Wave.** One screen × one family, touching files the last wave did not, one gate run, one screenshot at the
   size the user sees.
5. **Ledger.** The catalogue and the counts update in the same change. A source list that is not next to the
   build order gets re-researched.

## 3. The four instruments the OS is missing

| Instrument | The cheapest version | Cost | What it buys |
| --- | --- | --- | --- |
| `docs/agents/os-build-order.md` | One page: `chrome → shell (lock/home) → app layer → recents/shade → widgets → data → motion → device`, with a done condition per stage | half a session | A symptom routes to a stage. The missing **app layer** — named in `os-reference-stack.md` §1 as the reason it reads as a mockup — stops being rediscovered every conversation. |
| `docs/agents/os-sources.md` | The verdict tables already written in `os-reference-stack.md`, plus the candidates in §4 below | one file | No more one-off research notes. There are three source surveys in this repo already and no shared home. |
| `scripts/verify-os.mjs` | Counts: capability rows with a renderer, screens that exist, icons on the grid, type sizes per screen, hues per screen, contrast pairs. Prints `OK: N checks` | one session | Progress becomes a number, the way `649` did for the cover. |
| A counts table in `CONSTRAINTS.md` | `capabilities n/94`, `screens n/7`, `icons n/x`, `screens on one language n/x`, each "must not fall" | ten minutes | The floor becomes visible, and a wave that does not move a count is a wave that did not happen. |

The ordering matters: the catalogue and the dependency order are documents, and they are what makes the next
three waves parallelisable. Gates do not make work fast; they make finished work countable.

## 4. What to source, by gap

Two kinds of source, and they are not interchangeable. The shell needs **systems** far more than it needs
**looks**, which is the opposite of the cover.

### Systems — portable, no markup

| Gap | Candidate | Licence | What transfers |
| --- | --- | --- | --- |
| Sheets, drag-to-dismiss, rubber-band | `vaul` | MIT | The spring and resistance maths; the drawer's DOM is discarded |
| Pointer maths: fling, velocity, pinch | `use-gesture` | MIT | The gesture state machine, framework-agnostic |
| Reorder, drag between pages | `@dnd-kit` | MIT | Headless sensors and collision detection; the launcher is order-only today |
| Popovers, context menus, tooltips | `floating-ui` | MIT | Positioning maths only |
| Dialog, menu, listbox, combobox semantics | `react-aria` | Apache-2.0 | Hooks with no markup, so they survive the Astryx rule |
| List insert/remove motion | `@formkit/auto-animate` | MIT | FLIP in about 2 kB — or the View Transitions API, native and zero-dependency |
| Search and command palette | `cmdk` | MIT | Filter, group and keyboard model; rebuild the surface in Astryx |
| Digits that roll | `number-flow` | MIT | The digit-roll model for battery, timers, steps |
| Chart scales and paths | `d3-scale`, `d3-shape` | ISC | Pure functions, no DOM |
| Colour ramps and contrast | `culori` | MIT | OKLCH interpolation — the tone ramp is doing this by hand today |
| One icon grid | Material Symbols (variable `FILL` axis) or Lawnicons | Apache-2.0 | A single drawn grid and one weight axis for every tile, folder and dock slot |

### Looks — reference only

`Gaia` (Apache-2.0, archived phone shell) for structure, `Launcher3` and `SystemUI` (Apache-2.0) as the
behavioural spec for workspace, drawer, folders and shade, and the M3 Expressive motion tokens for curves and
spring constants. All three are recorded in `docs/os-reference-stack.md`; none of them is pasted.

### Skip

Any styled `<div>` UI kit — Bencho, shadcn, Radix Themes' styled layer — for the same reason the cover skipped
them. Full physics engines: nothing on a home screen collides except a drag, and that is 40 lines. `TAU` (stale
since 2019).

*Every licence above except the three in the reference section is from the project's own repository as
remembered, not re-verified this session. Verify at pick time; the reference section's seven were verified on
13 Nov.*

## 5. Make "ugly" measurable

Seven thresholds, proposed rather than enforced, that between them cover everything in §1:

1. at most **four type sizes** per screen, all from one scale;
2. at most **two hues plus one accent** per screen;
3. **one icon grid and one optical size** per context — home, drawer and dock share it;
4. spacing on a **4 px rhythm**, three steps maximum;
5. **one raised surface** per screen; everything else flat;
6. every text pair at **4.5:1 or better** — the Customize tone rule, applied to the shell;
7. **no placeholder strings** in a shipped face (`grep -r "Demo "` currently finds three).

Each is checkable by a script and fixable by one edit. "Ugly" stops being an argument and becomes seven
numbers that a wave closes.

## 6. Waves

| Wave | What lands | Source | Gate |
| --- | --- | --- | --- |
| **W0 Unify** | Legacy home off the main path, one edition everywhere, one icon grid, one wallpaper surface, real content in the weather card | Material Symbols or Lawnicons; the edition palettes already in `revamp/editions.ts` | the seven thresholds; screenshots of home, lock, drawer, settings |
| **W1 App layer** | Foreground app, back, recents with a real stack — the piece `os-reference-stack.md` calls the biggest gap | Launcher3 state machine; View Transitions | a state test: home → app → recents → home keeps one chrome |
| **W2 Input and overlays** | Long-press, drag, fling, sheets, menus, search | dnd-kit, vaul, floating-ui, react-aria, cmdk | pointer tests on the shell at 390 px |
| **W3 Data and widgets** | Live sources, refresh, fallbacks, widget sizes — the capability rows name every field | the existing registry and atlas | fit-matrix style checks, like the cover's |
| **W4 Motion and signatures** | Exactly three authored moments: cover → home morph, fold transition, recents stack | M3 tokens; View Transitions | reduced-motion pass, plus one recording per moment |
| **W5 Device** | Fold, haptics, sensors — unchanged from the plan | the native bridge | the Flip 7 run that is still outstanding |

W0 is the answer to "ugly af" and needs no new capability at all. W1 is the answer to "it reads as a mockup"
and is the only wave that changes what the product *is*.

## 7. Making it fast

- **Two workers per turn, disjoint files**: one on a screen, one on the gate or the catalogue. Merge at the end.
- **One gate run per wave**, not per edit. `verify:gates` is four minutes; a wave has one.
- **Screenshots at wave end only**, at two sizes, both viewed — the definition of done in `AGENTS.md` asks for
  the size the user sees, not a contact sheet.
- **No wave without a count it moves.** If a wave cannot name its number, it is a restyle and belongs in W0.
- **Verdict before code.** Twenty minutes of table beats a day of integration, which is the cover's whole
  lesson: the transfer-mode rule did the filtering, not the implementation.

## 8. What I would cut

- The phase-by-phase ceiling in `docs/ux-os-plan.md`. It is a specification of the destination, and it is being
  read as a route; the route is §6 above.
- Further one-off research notes. Fold them into `os-sources.md` as rows.
- Styling the legacy screens. Two languages is the tax; the fast move is deleting one, not harmonising both.

## 9. Decisions only the user can make

1. **Which edition is the OS's voice for W0** — Folio as it stands, or a new one built for the shell?
2. **Does the legacy home disappear**, or stay behind a toggle for people who prefer it?
3. **Which three signature moments** matter most — cover → home, the fold, or recents?
4. **Do we hold "no component libraries"** at headless hooks only, or allow an Astryx-composed import of a
   whole block when it is one screen's worth?
