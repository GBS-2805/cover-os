# Stale artifacts

The previous Studio study was replaced, not patched. The old hand-copied site
and its screenshots are no longer current.

## Retired

- `mockups/studio-revamp/site/` — duplicate hand-copied preview. Removed.
- `mockups/studio-revamp/screenshots/mobile-check*.png` — old fixture captures.
  Removed.
- `mockups/studio-revamp/screenshots/desktop-check*.png` — old fixture captures.
  Removed.
- `mockups/studio-revamp/screenshots/studio-*.png` — captures of the previous
  shell. Removed.
- `lumen-studio-study-v1` — old local state key. Removed on load; only
  `lumen.mockup.v2` and `lumen.mockup.weather.v2` are current.
- Authored weather fields (`contentPlace`, `contentTemp`, `contentNote`),
  fake media, fake quick toggles and dead add-frame/add-layer actions. Removed.

## Canonical output

Only `mockups/studio-revamp/dist/mockup` may be deployed. It is composed by
`scripts/build-mockup.mjs` from:

- `index.html`
- `studio.css`
- `surface.css`
- `studio.js`
- `worker.js`
- root `version.json` (copied over the local display copy)
- `assets/fonts/*.woff2` + generated `assets/manifest.json`

`mockups/studio-revamp/site-deploy.json` points `assetsDirectory` at
`./dist/mockup`. There is no second site directory to edit.

## Version and cache

- The runtime fetches `./version.json` with `cache: "no-store"`.
- The build copies the repository root `version.json`; the current value is
  `1.10.0` (23).
- CSS and JS URLs carry a content token, not the human version. Any edit to
  `studio.css`, `surface.css` or `studio.js` produces a new query string, so a
  browser cannot keep serving pre-fix CSS after a deploy.
- Do not hand-edit `dist`; rebuild. The gate compares every deployed source file
  with its source counterpart and verifies the generated `index.html` against
  the source plus its content token; it fails on drift.

## Public preview rule

The old public preview URL was produced by the replaced study. It must not be
presented as current until the new build is deployed and anonymously verified.
The only current URL is the one recorded in `docs/mockup-current.md` after that
verification. Do not keep multiple “latest” links in review notes.

## Current screenshots

The four current captures live in `mockups/studio-revamp/screenshots/`:

- `current-cover-desktop.png`
- `current-inner-desktop.png`
- `current-cover-mobile.png`
- `current-sheet-mobile.png`

A stale capture is any image whose artboard aspect, version or visible weather
state does not match the current build. When in doubt, rebuild and recapture;
do not keep both.
