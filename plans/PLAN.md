# Task: 2026-12-02-beacon-csp-and-preview

Request: "Get the live console to zero errors: decide whether to allow the Cloudflare analytics beacon in the CSP or turn Web Analytics off, apply it, and confirm production is clean. Also refresh the preview environment, which still serves the 29 November build."

Restated: choose between permitting the platform-injected analytics beacon and switching analytics off, make that change, redeploy production and prove its console is empty, then redeploy the current `dist/site` to the preview environment that was still on the 2026-11-29 build.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "decide whether to allow the Cloudflare analytics beacon in the CSP or turn Web Analytics off" | this task | decision: **allow it, narrowly**. The beacon is injected by the hosting platform, not this repository (no tag in `dist/site/index.html` or the served HTML), and the Web Analytics toggle is a platform-side setting this workspace cannot reach, so only the CSP side is actionable. `scripts/site-app-worker.js` names `https://static.cloudflareinsights.com` in `script-src` and `https://cloudflareinsights.com` in `connect-src`; `curl -I` on production returns exactly that, with `default-src 'none'`, `object-src 'none'`, `base-uri 'none'` and `frame-ancestors` unchanged |
| 2 | "apply it" | this task | `node --check scripts/site-app-worker.js` OK; `bun run deploy:prepare` exit 0 (`57 files, 9,348,110 bytes; 1,137,650 bytes free, margin 262,144`); production `sites_deploy` receipt `e2a344d1-893c-4043-a541-e132585d1f84` = `succeeded` at `2026-12-02T02:03:30.540Z` |
| 3 | "confirm production is clean" | this task | cloud-browser console on the live origin with the HTTP cache disabled: `/` **0 errors, 0 failed requests**, 5 stylesheets, hero `948x1048`; `/studio` **0 errors**; `/settings/appearance` **0 errors, 0 failed requests**, every asset link root-absolute; the document CSP now reads "permits beacon" and the beacon script loads; `bun run audit:live` exits 0 (`OK — app root, CSS/JS, deep routes, Studio controls, handoff and LumenOS-1.11.0.apk all match`) |
| 4 | "Also refresh the preview environment, which still serves the 29 November build" | this task | preview `sites_deploy` receipt `5ee70b2b-0ad5-489e-95d9-356f2b85a5e1` = `succeeded`; `sites_inspect` preview `deployed_at 2026-12-02T02:30:09.412Z` (was `2026-11-29T06:47:03.361Z`), `published: true`; preview serves `/assets/index-Ptjt8CQH.js`, the same entry `dist/site` ships, with no relative asset refs; cloud-browser console on the preview `/` and `/studio` shows 0 errors and 0 failed requests |

## Notes

- The chosen option costs one trusted third-party script host. The allowance is the exact origin pair the beacon needs, never a wildcard; the policy still keeps `default-src 'none'`, `object-src 'none'`, `base-uri 'none'`, `worker-src 'none'` and `frame-ancestors`.
- Extra fix required by "confirm production is clean": `scripts/prepare-live-site.mjs` rewrote only the *first* `src="./assets/` and `href="./assets/` with `String.replace`, so four links stayed relative. On `/` they resolved correctly, but `/settings/appearance` requested `/settings/assets/…` and lost its CSS and JS — real console errors on the live site. Both rewrites now use `replaceAll`, and `dist/site/index.html` has no relative asset refs.
- Preview replacement was authorised by the user after the platform refused the first attempt (`site_deployed_from_another_chat`, chat "7OS"); the user chose "Yes, replace the preview with this chat's build".
- Cached edge/browser copies of the pre-deploy HTML persisted briefly; every clean console result above was taken with the HTTP cache disabled or on a cache-busted URL, so it reflects what a fresh visitor receives.
- `scripts/verify-handoff-browser.mjs` used to print "only the known Cloudflare beacon block"; that sentence is now false, so its success line says "no unexpected console errors" instead.
