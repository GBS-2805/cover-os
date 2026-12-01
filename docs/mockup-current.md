# Current mockup

**Version:** 1.11.0 (24)
**Status:** Prompt 1 reference implementation; production port is Prompt 2.
**Canonical source:** `mockups/studio-revamp/index.html`, `studio.css`,
`surface.css`, `studio.js`.
**Canonical build:** `mockups/studio-revamp/dist/mockup`.
**Canonical preview:** https://site-a735143496794af395b3fc185522f8e2.freebuff.page
**Deployed:** 2026-11-13 20:49 UTC; `preview` is published and the deploy receipt
succeeded (`d306b943-4154-4703-8530-51be21657e00`). The CSS/JS content token is
`0ef341263d`.

The preview is the published `preview` environment of the **Lumen Studio — design
study** site (`c3f1a7d2-8e64-4b19-9a72-5d3c0f6b1e84`). It is a static Worker
serving the built assets; it is not the production `Lumen OS — build handoff`
site.

The masthead is not user-authored: its headline follows the current weekday and
its supporting line follows the current long date. There is no free-text date
field or content input to type an invented day.

## Build and check

```bash
node scripts/build-mockup.mjs
node scripts/verify-mockup.mjs
```

The build copies the root version, the Worker and the eight licensed fonts,
writes a hash manifest, and rewrites the CSS/JS query strings with a content
token derived from their bytes. The gate (22 checks) verifies freshness,
geometry, counts, weather endpoints, save behavior, action wiring, native-only
labels, local assets, the reachable mobile surface switch, content-token
cache-busting, the measured safe guide, the mobile sheet, deploy manifest,
stale artifacts, docs and the absence of source maps/credentials.

## Evidence

| Check | Result |
| --- | --- |
| Build output | `/` 200 `text/html`; CSS, JS, JSON and fonts 200 with correct content types; CSS/JS/font hashes match `dist` (the platform injects a Cloudflare beacon into root HTML, so the root document itself is not byte-identical) |
| Cover | Rendered 948 × 1048; measured at 539 × 596 in a 1440 × 900 viewport (ratio 0.9046) |
| Inner | Rendered 948 × 2106; measured at 268 × 596 in a 1440 × 900 viewport (ratio 0.4501 = 1080 / 2400) |
| Inner physical label | `1080 × 2400` disclosed |
| Mobile 400 × 699 | Cover 366 × 405 fits; 42dvh sheet at 384 × 294 above the rail |
| Mobile 320 × 699 | Topbar 320/320 with Cover / Inner visible; 286 × 316 cover; no footer collision |
| Weather | Lisbon search → 5 results → live Open-Meteo forecast, 17°C, source/provenance recorded |
| Counts | 32 cards, 2 None, 30 materials, 5 add-ons |
| Console | No browser console errors during load, surface switch, sheet or app flow |
| Save | Accent changed to Vermilion, written to `lumen.mockup.v2`, restored after reload; unavailable state exists |
| Controls | Surface switch (Cover → Inner and back at 320, 400 and 1440), frames, apps, dock search, weather, library, layers, sliders, switches, presentation, handoff, copy, download and command palette exercised |
| Cache proof | Root links to `/studio.css?v=0ef341263d`; a CSS/JS edit produces a new token, so a stale stylesheet cannot hide the surface switch |
| Touch / drag | Mouse drag moved Masthead to x=123/y=70; synthetic touch pointer moved it and opened the mobile inspector |
| Date truth | Headline is the system weekday and the supporting line is the system long date; no `Line one`, `Supporting line` or `type=date` input remains |

Current captures (from the canonical preview):

- `screenshots/current-cover-desktop.png`
- `screenshots/current-inner-desktop.png`
- `screenshots/current-cover-mobile.png`
- `screenshots/current-sheet-mobile.png`

## Limitations

- Native notifications, media, Wi-Fi/Bluetooth, Focus, brightness, volume and
  installed apps are intentionally unavailable in a browser; the reference
  labels them instead of faking them.
- The inner canvas is fixed at 2106 px for review; production fits the inner
  height to the live window.
- Weather requires a network and a selected place. A denied geolocation request
  leaves the card unset and the search path available.
- Battery display depends on the browser exposing the Battery API.
- The mobile sheet was inspected at 400 × 699 and the mobile frame at
  320 × 699, not on a physical Flip7. Native cutout/hinge behavior remains a
  device check.
