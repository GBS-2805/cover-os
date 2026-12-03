# Task: 2026-12-03-mockup-version-sync

Request: "Make the release pipeline bump mockups/studio-revamp/version.json and the version pin in scripts/verify-mockup.mjs with version.json, so a release can't leave the mockup gate demanding the old version again. Then we can get back to the app"

Restated: `version.json` is the only version source, so the mockup's own `version.json` and the gate's pinned expectation must be derived from it mechanically. `scripts/sync-mockup-version.mjs` does the rewrite, `release.sh` runs it before the first gate, and `mockup-gate` still fails if a tree was bumped without it.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Make the release pipeline bump mockups/studio-revamp/version.json" | this task | `scripts/sync-mockup-version.mjs` writes the name and code; `release.sh` runs it as its first step |
| 2 | "and the version pin in scripts/verify-mockup.mjs with version.json" | this task | the pin is one `CANONICAL_VERSION` line the sync script rewrites from `version.json` |
| 3 | "so a release can't leave the mockup gate demanding the old version again" | this task | root bumped to 1.13.0/26 → sync moved both files → root restored → sync moved both back with a clean diff; `mockup:verify` 35/35 |

## Notes

- The pin stays a literal rather than being read from `version.json` at gate time: reading it would make the check compare the file to itself. Keeping it written-out lets `mockup-gate` catch a tree bumped by hand, while the release can no longer ship in that state.
