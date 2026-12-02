# Task: 2026-12-02-handoff-install-over

Request: "Fix the handoff sentence that still tells 1.10/1.11 users to uninstall before installing 1.12.0 — they share the canonical key, so it installs over the top — then rerun the docs metadata gate and the release tier to confirm it passes now. Don't publish anything."

Restated: rewrite the handoff build paragraph so it says 1.12.0 installs over 1.10.0/1.11.0 (same `a5da18d3…` key, settings preserved) and only pre-1.10 builds need an uninstall, then rerun the docs metadata gate and the release tier against that handoff — no `deploy:prepare`, no Sites deploy, no `audit:live`.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Fix the handoff sentence that still tells 1.10/1.11 users to uninstall before installing 1.12.0 — they share the canonical key, so it installs over the top" | this task | `git diff handoff/index.html` shows the new paragraph (1.10.0/1.11.0 share the key, `adb install -r` keeps settings; 1.6.2–1.9.1 retired-key builds need the uninstall); `grep -c "new release key" handoff/index.html site/handoff/index.html` = 0; the committed records read `a5da18d3…` for 1.10.0/1.11.0/1.12.0 and `83950a41…` for 1.6.2–1.9.1 |
| 2 | "then rerun the docs metadata gate" | this task | `node scripts/verify-docs-metadata.mjs --release artifacts/LumenOS-1.12.0.release.json` → `OK: README and handoff match LumenOS-1.12.0.apk (3,097,091 bytes, sha256 ba3f6812fd8f…, 16 gates)`, exit 0 before and after the tier |
| 3 | "and the release tier to confirm it passes now" | this task | `bun run verify:gates --tier=release` (`artifacts/evidence/gates-release-2026-12-02-handoff.log`): `PASS browser-harness 269.8s`, `PASS release-pipeline 98.3s`, `RESULT: 2/2 units passed in 368.1s (budget 420s)` |
| 4 | "Don't publish anything." | this task | no `bun run deploy:prepare`, no Sites deploy, no `audit:live`; only the tier's local release pipeline (`Publish` into `artifacts/` and `site/`) runs |

## Notes

- Key history read from the committed records: 1.6.2–1.9.1 signed by the retired `83950a41…`, 1.10.0/1.11.0/1.12.0 by the canonical `a5da18d3…`.
- The docs gate parses facts (size, digests, gates) and rejects any non-current 64-hex literal; the new prose adds no hashes, so only the wording changes.
- The release tier's pipeline regenerates `site/` from the repo, so `site/handoff/index.html` picks up the fix without a separate edit.
- Scope: `handoff/index.html`, `plans/PLAN.md`, plus the regenerated `site/` and tier logs in `artifacts/evidence/`.
- The tier rebuilt the APK byte-identically (`ba3f6812…`, 3,097,091 bytes) and refreshed `builtAt` in the record; the browser harness re-ran all 580 checks.
