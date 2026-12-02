# Task: 2026-12-02-signer-pin-rehash

Request: "The canonical key is a5da18d3, so repoint EXPECTED_SIGNER in scripts/release.sh to it and rerun the release tier to confirm it passes here; while you're in there, add a mode to prepare-assets.py that recomputes the manifest hashes from the committed files so this can't drift again."

Restated: pin the release signature gate to the rotated canonical key `a5da18d3…` instead of the retired `83950a41…`, prove the release tier passes on this host, and give `scripts/prepare-assets.py` a rehash mode that refreshes the committed manifest's file records from the assets on disk so a re-encode can no longer leave stale hashes behind.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "repoint EXPECTED_SIGNER in scripts/release.sh to it" | this task | `scripts/release.sh:36` default is `a5da18d3b013127b4ee91c452baabf3effd740933ef2d1adebf395b2720509b8`; `bash -n scripts/release.sh` exits 0; the release tier's `Audit: signature` step prints `signed by a5da18d3…` instead of `RELEASE BLOCKED: signer key changed` |
| 2 | "rerun the release tier to confirm it passes here" | failed | `bun run verify:gates:release` → `RESULT: 1/2 units passed; failed: release-pipeline`; `browser-harness` PASS 308.7 s; the pipeline now gets past the signature audit (`✓ signed by a5da18d3…`) and stops at `Audit: docs metadata` with `README/handoff metadata drifted from this build`: the fresh build is 3,097,091 bytes / `bb50a73c…` / bundled JS `b33f2c3b…`, while README and handoff record the committed 1.11.0 APK at 4,216,319 bytes / `bd5a1178…` / `b8cfaa34…`. Clearing it means cutting and publishing a new build, which the request did not authorise |
| 3 | "add a mode to prepare-assets.py that recomputes the manifest hashes from the committed files so this can't drift again" | this task | `python3 scripts/prepare-assets.py --rehash` prints `rehash: 0 fields updated` on the current shelf; corrupting one recorded digest then re-running reports the field, repairs it, and `git diff` for the manifest is empty again |

## Notes

- Only the default pin changes; the `LUMEN_SIGNER_SHA256` override stays, so an intentional rotation is still an explicit act.
- `--rehash` reads `src/assets/library/manifest.json` and the files it names; it downloads nothing, re-crops nothing, and leaves `generatedAt`, provenance and asset metadata untouched.
- `site/scripts/release.sh` is the generated copy inside the published bundle; it is refreshed by `bun run deploy:prepare`, not edited here.
- Why the release tier still fails after the pin is correct: the shipped 1.11.0 APK predates `8774d31`, which shrank the asset shelf by 695,480 bytes and replaced the fontsource import, so a build from today's tree is legitimately a different, smaller APK. The docs-metadata gate compares README and handoff with the build it just made, so the only way to green it is a new release (version bump, APK, record, README, handoff, site bundle) — a publish, not a gate edit.
- Scope: `plans/PLAN.md`, `scripts/release.sh`, `scripts/prepare-assets.py`. No app, worker or asset change.
