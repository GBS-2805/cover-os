# Task: 2026-12-02-audit-review-and-docs

Request: "Review the audit:live change with fresh eyes and simplify anything that is extra, then update docs/agents/publishing.md so its checklist matches the new deep-route and CSP checks."

Restated: re-read the two checks added to `scripts/audit-live.mjs`, delete the parts that earn nothing, keep their behaviour and failure messages, re-prove them on the broken fixture and against production, and rewrite the audit step in `docs/agents/publishing.md` so the documented checklist names the deep-route resolution and the CSP beacon origins.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Review the audit:live change with fresh eyes and simplify anything that is extra" | this task | removed the `assetUrl(path, documentUrl)` wrapper and inlined `new URL(path, …).toString()` at both call sites; replaced the `REQUIRED_CSP_SOURCES` table plus `cspSources(csp, directive)` parser with one `cspSources(directive)` closure reading the already-captured `servedCsp` and two explicit `check(...)` calls — `41` lines changed in `scripts/audit-live.mjs`, net `-8` for the file. Behaviour unchanged: the red fixture still reports the same four lines (`script-src` origin, `connect-src` origin, `/settings/assets/rel.css` 404 and its content-type) with `FAILED (17 problems)`, and `bun run audit:live` exits 0 on production |
| 2 | "update docs/agents/publishing.md so its checklist matches the new deep-route and CSP checks" | this task | step 3 now says the audit checks "every asset a deep route references resolved against that route as a browser resolves it (a relative link that 404s on `/settings/appearance` fails)" and "the served CSP still naming `https://static.cloudflareinsights.com` in `script-src` and `https://cloudflareinsights.com` in `connect-src` for the host's analytics beacon" — a 7-line edit in the existing step, with the rest of the page untouched |

## Notes

- Kept deliberately: the two-line header comment naming the new checks, the inline comment at the deep-route resolution, and the extended `OK —` line, because each states what the gate now covers.
- The failure strings are unchanged, which is why the red-fixture assertions still match after the refactor.
- Scope: `scripts/audit-live.mjs` and `docs/agents/publishing.md`. No deploy, no app or worker change, no new check.
