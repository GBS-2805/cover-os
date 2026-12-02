# Task: 2026-12-02-flip7-doc-1-12-0

Request: "docs/flip7-device-run.md still points at LumenOS-1.11.0.apk and its old digest; update it to the 1.12.0 build and rerun the docs metadata gate."

Restated: replace every `artifacts/LumenOS-1.11.0.apk` reference and the `bd5a1178…` digest in `docs/flip7-device-run.md` with the 1.12.0 build (`artifacts/LumenOS-1.12.0.apk`, sha256 `ba3f6812…`), then rerun `scripts/verify-docs-metadata.mjs` against `artifacts/LumenOS-1.12.0.release.json`.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "docs/flip7-device-run.md still points at LumenOS-1.11.0.apk and its old digest; update it to the 1.12.0 build" | this task | `grep -n "1\\.11\\.0\|bd5a1178" docs/flip7-device-run.md` returns nothing; `git diff docs/flip7-device-run.md` shows five `artifacts/LumenOS-1.12.0.apk` paths and sha256 `ba3f6812fd8f3244cea397c1fc7e4b73ba708633db382567a3b874338e3fa030`, equal to `artifacts/LumenOS-1.12.0.release.json` |
| 2 | "rerun the docs metadata gate" | this task | `node scripts/verify-docs-metadata.mjs --release artifacts/LumenOS-1.12.0.release.json` → `OK: README and handoff match LumenOS-1.12.0.apk (3,097,091 bytes, sha256 ba3f6812fd8f…, 16 gates)`, exit 0 |

## Notes

- The version and digest come from `artifacts/LumenOS-1.12.0.release.json` (bytes 3,097,091, sha256 `ba3f6812…`), not from assumption.
- The docs gate parses `README.md` and `handoff/index.html`; it does not read this doc, so it is rerun to confirm the release docs still agree with the 1.12.0 record after the edit.
- `site/docs/flip7-device-run.md` is generated from `docs/` by the release/prepare pipeline; it is left to the next `deploy:prepare` rather than hand-edited, and nothing is published here.
- Scope: `docs/flip7-device-run.md` and `plans/PLAN.md`.
