# Lumen — what this project is, as I understand it

Written 30 November 2026 for the user to confirm or correct. This is not a plan; it is the model the plans
are built on. If a line here is wrong, the plans built on it are wrong too.

## The product

Lumen is an **OS for a foldable's two screens**, not a launcher skin and not a theme pack.

- **Cover** — the outer face, 948 × 1048, a 6 × 6 cell grid with a dock, drawn by a `RenderNode` painter.
- **Main** — the inner shell at 1080 × 2520, currently an editorial page (masthead, clock, day card, app
  field) with six editions.

They are **one system with two surfaces**: one document shape per concern, keyed per surface, and the Studio's
`Cover / Main` switch chooses which surface's document is being edited. **Equal, not synced** — the capability
set is the same on both, the values are separate, and nothing mirrors one screen onto the other.

## The spine

```
docs/agents brief (cover-os.md, cover-build-order.md)
  → src/os/contracts (documents, persist, capabilities)
  → src/os/bindings (capability id → read/write through a document)
  → renderers (cover/render.ts, revamp/, components/)
  → editors (cover/Studio.tsx, revamp/CustomizeView.tsx)
  → gates (26 units, 32 verify scripts, Playwright)
```

The registry is the declaration of record: **97 capabilities in 16 areas**, each with a scope, type, renderer,
inspector and accessibility hook, and since today each also declares which screens can carry it (90 both, 2
cover-only, 5 main-only, each exception with a reason).

## What is real, and what is aspirational

Real and working:

- **Cover:** 20 block types, 4 fills (solid, gradient, mesh, noise) plus thermal, 3 depths, 6 motions with
  reduced-motion, taps/holds/swipes, rules as sentences, 5 live data sources with a fit table, undo/redo, and
  636 gate checks. This is the mature half.
- **Main:** 6 editions, 12 patterns, guest art, per-surface look (palette, families, scale, app grid), the
  ambient background document, and the editorial Home. It has no composition editing at all.
- **Persistence:** an envelope, a validator and last-good recovery per document, keyed per surface.

Aspirational, and honestly counted:

| Measure | Today |
| --- | --- |
| Rows bound to a document | 5 of 97 |
| Rows bound on both screens | 0 |
| Renderer ids with no implementation in `src/os` | 12 (11 with a reason, 1 new) |
| Rows awaiting any binding | 80 |
| Phase spread | 1: 22 · 2: 46 · 3: 18 · 4: 5 · 5: 6 |

So: the cover is a working editor for a working face; the main screen is a designed shell with a thin editor;
and the registry is a promise surface that is mostly unbound.

## What I think the intent is

1. **Parity is the thesis.** Two screens, same OS: whatever a person can change on the cover, they can change
   on main, each with its own values. That is why the plan is capability parity, not a sync.
2. **Depth of customization is the differentiator** — gradient motion, grain, metaballs, peel, per-piece fills
   and rules — not another screen. The P6 probe exists because the registry could not express an effect.
3. **The registry is meant to become the editor's spine**, or be honestly demoted to an index. That is the
   spike's question and it is still open.

## The decisions I need you to confirm

1. **Is main a composed canvas or an editorial page?** The cover composes blocks; main is a fixed page with six
   editions. Parity of `composition.*` (16 rows) only means something if main is meant to compose too. If main
   stays editorial, those rows need a written reason rather than a binding.
2. **Which screen is the hero?** Depth-first on the cover (motion, metaballs, peel) and main follows, or parity
   first and depth second?
3. **One editor or two?** The brief says one Studio with a `Cover / Main` switch. Today there are two editors
   with different vocabularies (Face/Layers/Edit/+ against Colour/Typography/Apps/Background).
4. ~~**What renderer may effects use?**~~ **Resolved 30 November 2026:** WebGL2 through a `raster` node in the
   same `RenderNode` tree, with a capped backing store, one frame under reduced motion, a seeded still as the
   fallback, a frame-time number per run, and `webglcontextrestored` as a state. AGSL waits for a native fast
   path behind the same node, because the app is a WebView and JavaScript gets WebGL2, not `RuntimeShader`. The
   noise fill — the brief's own spec, not hero depth — is the first shader; metaballs and peel follow only once
   the frame budget is measured on the phone.
5. **One theme model?** The cover resolves `coverThemeOn` per face; main has editions and a `ThemeDoc`. Under
   "equal", one model with per-screen values is the smaller long-term answer, but it is a migration.
6. **Which publish path is canonical?** Two exist: Sites from `dist/site` (`prepare-live-site.mjs` +
   `site-app-deploy.json`) and the release bundle in `site/` (`release.sh` + `verify-published.mjs`). Both pass
   their gates; only one should be the truth.

## Risks in the current shape

- **Two editors, two theme models, two background models** — each is one capability written twice, and each
  will drift further until decided.
- **Registry–renderer gap:** 80 rows awaiting a binding means the promise surface is much larger than the
  product. The parity gate makes the gap visible, not smaller.
- **Repository weight:** 859 tracked files, ~122 MB, of which `src/` is 5 MB. Evidence and release copies
  dominate. The trim on 30 November removed 126 files; `site/` stayed because it is release output.
- **Device truth:** the 46 fps measurement is headless desktop. No phone run has been made this session, so
  motion cost on the Flip 7 is unknown.

## What I would do next, if the model above is right

1. Finish parity's first three rows: motion on the cover's `bgFill`, the three cover `effects.*` bindings, floor
   raised to `boundBoth: 3`.
2. Decide 1, 3 and 5 above before adding more editors or theme documents.
3. Only then reopen depth (metaballs, peel) with a renderer decision and a frame budget.
