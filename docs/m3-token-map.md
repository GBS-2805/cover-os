# Material 3, applied

Two things this note settles: **what we take from M3**, and **why the phone currently
does not look like a phone**. No artboard restyle has been applied yet — `tokens.css`
is the layer to wire.

## 1. The link that was requested

`https://m3.material.io/foundations/overview/principles` resolves to the
**accessibility** principles page, not the general design one. Its three principles,
and what each one forces here:

| Principle | What M3 says | What it means for Lumen |
| --- | --- | --- |
| **Honor individuals** | "Universal default experiences rarely meet everyone's needs… introducing customizable features in a default experience allows room for individual adaptation" | The scope cascade (OS / Lumen / app) is the M3-sanctioned mechanism, not decoration. It has to actually change the scheme, which today it does not. |
| **Learn before, not after** | Invest in understanding needs "before defining solutions" | The 8 presets are a claim about *other people's* taste that we never checked. The honest move is fewer, better-evidenced presets, plus real controls. |
| **Requirements as a starting point** | WCAG minimums "can produce creative solutions with broad benefits" | 44×44 minimum, visible focus, and reduced-motion are floors, not features. Current mobile touch targets measure 26–34 px. |

That page is about access. The *design* framing M3 uses elsewhere is **personal,
adaptive, expressive** — and "expressive" is the part that matters visually, because
it is the opposite of a 2000s phone: tonal surfaces, big type, shape, spring motion.

## 2. Why it reads as a web page instead of a phone

Measured in the current artboard, not estimated:

| Fact | Value |
| --- | --- |
| Artboard design width | 948 px |
| Real device CSS width it represents | 411 px |
| Ratio | **2.3071 canvas px per device dp** |
| Typical body text in `surface.css` | 16–19 **canvas** px |
| Same text at true device size | **7–8 sp** |
| Artboard display zoom | 0.55 |
| `border: 1px` declarations | 38 (33 studio + 5 surface) |
| `box-shadow` declarations | 44 (31 studio + 13 surface) |
| Transition declarations | 22, all funnelled through **2** easing variables |

A real phone body line is 14–16 sp. Ours computes to 7–8 sp, so everything on the
phone reads as dense small print, while the clock is set at 238 canvas px (≈103 sp
on device, roughly right). The result is a giant display face over miniature
metadata — an editorial poster. That is a **design-tool** signature, not a phone's.

The second tell is separation by 1px border plus shadow — 38 borders and 44 shadows.
M3 replaced that in 2021 with **tonal surface roles**; One UI 9 removed tile borders too.
Borders and shadows together are the single strongest "2000s" cue in the file.

The good news is motion: all 22 transitions read `var(--ease)` or
`var(--ease-editorial)`, two plain cubic-beziers. There is no spring anywhere, but
also no sprawl — swapping in the Expressive tokens is a two-declaration change.

Fix: set the type scale in sp and multiply by `--md-canvas-scale`, and separate
surfaces by tone, not line.

## 3. What we take, exactly

### Type

The 15-role M3 scale, baseline and emphasized weights, in `tokens.css`. Font choice
is M3's own two-part model — **brand** face for display/headline, **plain** face for
body/label:

- brand: the existing Instrument Serif or Bricolage Grotesque (OFL, already vendored)
- plain: Inter or Figtree (OFL, already vendored)

No Roboto needed. M3 defines the scale, not the typeface; branding type is explicit.
Body/label line height runs at 1.5×, display/headline at 1.2×.

### Shape

`none 0 · xs 4 · sm 8 · md 12 · lg 16 · xl 28 · full` (dp), scaled to the canvas.
Current artboard radii top out at 42 canvas px with no scale behind them; shape
tokens impose the progression.

### Colour

Roles, not hexes: `surface`, `surface-container-lowest → highest`, `on-surface`,
`on-surface-variant`, `outline`, `outline-variant`, `primary`, `on-primary`,
`primary-container`, `on-primary-container`. Tones are mixed from the three anchors a
scope already resolves (`paper`, `ink`, `signal`), so selecting a palette moves paper
and ink as well as the accent — which is the bug from the last review, fixed at the
token layer rather than in each component. To get HCT-exact ramps instead of mixes,
generate them with `material-color-utilities` at build time.

### State

Hover 8%, focus 10%, pressed 10%, dragged 16% of the content colour. One overlay at a
time, as a pseudo-element. This is what makes taps feel acknowledged without a
colour change per component.

### Elevation

Levels 0–5 are a **surface tint opacity** (0, .05, .08, .11, .12, .14), not a shadow
size. Shadows only when a surface genuinely overlaps a busy background.

### Motion

The six Expressive tokens, verbatim from the spec. Spatial may overshoot; effects
never do.

### Touch

`--md-sys-touch-target` = 48 dp × canvas scale ≈ 111 canvas px. At the 0.55 preview
zoom that is still ≈ 61 screen px, so the 26–34 px controls found earlier are
failures against the token, not a matter of taste.

## 4. Assets, and what each replaces

| Asset | Licence | Replaces |
| --- | --- | --- |
| M3 token values (type/shape/state/elevation/motion) | Apache-2.0 | Hand-tuned sizes, radii, easings |
| Material Symbols variable font (`FILL` 0→1) | Apache-2.0 | Two icon sets for on/off states |
| `material-color-utilities` | Apache-2.0 | Six hand-picked accent hexes |
| Lawnicons SVGs | Apache-2.0 | Invented app glyphs |
| Brand + plain faces already vendored | OFL 1.1 | — |

Nothing from Gaia, Tizen or any 2000s-era shell is used for visuals. Their value was
architectural only, and this note does not depend on them.

## 5. Wiring order

1. Link `tokens.css` and scope it to `.artboard-shell`.
2. Re-typeset the three screens against `--md-sys-typescale-*`. This is the visible
   change: body and labels roughly double.
3. Swap border-plus-shadow separation for `surface-container` roles.
4. Repoint `--ease` and `--ease-editorial` at the spatial/effects tokens, then move
   the 22 transitions that use them.
5. Raise every interactive target to `--md-sys-touch-target`.

Step 2 alone changes the read from "poster" to "phone".
