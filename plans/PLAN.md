# Task: 2026-12-02-release-1-12-0

Request: "Cut the release now: bump version.json to 1.12.0, run bun run release:full so the APK, record, README and handoff match today's tree, and stop before publishing."

Restated: bump `version.json` to 1.12.0 (versionCode 25), take the release through `bun run release:full` so `artifacts/LumenOS-1.12.0.apk` and its `.release.json` exist and the committed README and `handoff/index.html` describe that exact build, and stop at the local staging boundary — no deploy, no `deploy:prepare`, no `audit:live`, no live-site change.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "bump version.json to 1.12.0" | this task | `version.json` reads `1.12.0` / `25`; the APK's badging reports `versionName='1.12.0' versionCode='25'` in the release log |
| 2 | "run bun run release:full so the APK, record, README and handoff match today's tree" | this task | release log ends `RESULT`-free with `Publish` ok: `artifacts/LumenOS-1.12.0.apk`, `.sha256`, `.release.json`, regenerated `site/`; `node scripts/verify-docs-metadata.mjs --release artifacts/LumenOS-1.12.0.release.json` exits 0 |
| 3 | "stop before publishing" | this task | no `bun run deploy:prepare`, no sites deploy, no `audit:live`; only release.sh's own `Publish` step (staging → `artifacts/` and `site/`) runs |

## Notes

- The docs gate reads the committed `README.md` and `handoff/index.html`, so it needs the new build's size and digests; the first pass reports them and the second pass is the authoritative one.
- `handoff:refresh` cannot run before the record exists in `artifacts/`, so the committed handoff facts are corrected directly from the release record.
- Version bump also needs `versionCode` 24 → 25 so the phone accepts the install over 1.11.0.
- Signing uses the canonical `a5da18d3…` keystore; the gate is now pinned to it.
- Scope: `version.json`, `README.md`, `handoff/index.html`, `plans/PLAN.md`, plus release outputs in `artifacts/` and `site/`.
