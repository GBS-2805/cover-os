# Task: 2026-12-02-audit-gate-hardening

Request: "Make audit:live resolve deep-route asset links the way a browser does and fail if the served CSP stops naming the beacon origins, so the two bugs we just fixed would have been caught by the gate."

Restated: change `scripts/audit-live.mjs` so deep-route `<script>`/`<link>` URLs are resolved against the route URL the browser used (not the origin root), and so a live CSP that no longer names `https://static.cloudflareinsights.com` in `script-src` or `https://cloudflareinsights.com` in `connect-src` fails the audit; then prove both new checks fire on a broken fixture and stay quiet on the current production site.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "resolve deep-route asset links the way a browser does" | this task | deep-route assets are built with `new URL(path, documentUrl)` where `documentUrl` is the route that served the HTML. Against a local HTTPS fixture whose `/settings/appearance` carries `href="./assets/rel.css"` (200 at `/assets/rel.css`, 404 under `/settings/`), the new audit fails with `✗ https://localhost:8443/settings/assets/rel.css returned HTTP 404` plus the content-type mismatch, while the HEAD version of the same script, run on the same fixture, reports 13 problems and **zero** mentions of `rel.css` — it silently accepted the broken link. Live site after the change: `audit:live` exit 0 |
| 2 | "fail if the served CSP stops naming the beacon origins" | this task | the audit reads the root response's `content-security-policy`, splits the named directives and requires both beacon origins. The same fixture, serving `script-src 'self'` and `connect-src 'self'`, fails with `✗ served content-security-policy script-src no longer names https://static.cloudflareinsights.com; the platform beacon needs it` and the matching `connect-src` line; production, whose deployed policy does name both, passes (`OK — ... CSP beacon origins ...`) |
| 3 | "so the two bugs we just fixed would have been caught by the gate" | this task | one red run reports all four lines for the exact regressions (relative deep-route asset, missing beacon origins) and the old script reports none of them; `bun run audit:live` against production exits 0 with the extended OK line |

## Notes

- Scope: `scripts/audit-live.mjs` only — the header comment, an `assetUrl(path, documentUrl)` helper used by both the root and deep-route loops, a `REQUIRED_CSP_SOURCES` list with a directive parser, and the extended OK line. No deploy and no app or worker change.
- The red run used a throwaway Bun HTTPS fixture on `localhost:8443` with a self-signed certificate and a temporarily edited `site.publish.json`; the file was restored from a byte copy afterwards (`git status` shows only the two intended files).
- Two assertions I first added — a `frame-ancestors *` rejection and a cross-origin reference guard — were removed before verifying, because the request named only the two checks.
- `docs/agents/publishing.md` still lists the older audit checklist; it was left untouched as out of scope.
