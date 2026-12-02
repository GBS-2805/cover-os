# Task: 2026-12-02-visual-check-production

Request: "Open the live production app in the cloud browser at phone size and check the hero, thumbnails and fonts render clean with no console errors, since the audit didn't look at the rendered page."

Restated: load `https://cover-os-editor-asxlv3.freebuff.site` in the cloud browser with a phone-sized viewport, look at the rendered cover hero, its thumbnails and its typography in screenshots, and report the console/network errors — read-only, no code or site changes.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Open the live production app in the cloud browser at phone size" | this task | cloud-browser tab on `https://cover-os-editor-asxlv3.freebuff.site`, `page.setViewportSize({width: 412, height: 900})`; `preview_playwright` measured `innerWidth 412` (height 751 after the panel resized), `devicePixelRatio 1`, title `Lumen OS — a cover screen for Galaxy Z Flip7` |
| 2 | "check the hero, thumbnails and fonts render clean" | this task | hero `great-wave-cover-1Zm1ngSm.webp` decoded `948x1048` in a `244x158` box; after Settings → Appearance all six wall thumbnails report `complete` with natural `948x1048` at `74x38` (Wanderer, Earthrise, Blue Marble, Impression, Starry Night, Great Wave); 4 of 7 faces loaded on these screens (Inter, Figtree, Bricolage, IBM Plex Mono) with no fallback glyphs; screenshots `artifacts/evidence/production-phone.png`, `production-phone-appearance.png` and `production-phone-thumbs.png` captured and viewed |
| 3 | "no console errors" | this task | console read for the tab: zero page errors, zero failed app requests, every asset/font/image `200`; exactly one error — the platform-injected `static.cloudflareinsights.com/beacon.min.js` blocked by the site's own `script-src 'self'` CSP. It is absent from `dist/site/index.html` and from the served HTML, and `scripts/verify-handoff-browser.mjs` already special-cases that same URL, so it is hosting analytics, not app code. Reported, not fixed: this task is read-only |

## Notes

- Read-only: no source edit, no redeploy. The only commit is this plan; the three screenshots stay out of Git because `artifacts/evidence/` is ignored.
- `Fraunces`, `Instrument Serif` and `Space Grotesk` stay `unloaded` on the cover and Appearance screens because nothing there sets them; they are the Studio/theme faces and load when used.
- Not checked: the `data-frame-over="true"` frame-budget attribute the cover face reports in this headless environment, and the 44 px target floor at the 0.367 device scale — both outside this look-at-the-page request.
