# Task: 2026-12-02-fast-tier-and-signer

Request: "Fix the two fast-tier gate failures — regenerate the asset manifest from the re-encoded walls and update the cover-port font assertion — then rerun verify:gates. Also look into the release signer mismatch and show me which signing key is the canonical one before anything changes."

Restated: refresh `src/assets/library/manifest.json` so its wallpaper file records match the binaries re-encoded in `8774d31`, change the `verify-cover` font assertion from the removed `@fontsource-variable/inter` import to the committed local `Inter Variable` face, rerun the fast tier, and report which signing key the repo's own keystore, APKs, records and docs treat as canonical — changing no signing configuration.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "regenerate the asset manifest from the re-encoded walls" | this task | `node scripts/verify-assets.mjs` prints `OK: 4 fonts, 6 wallpapers, 6 patterns`; the manifest diff touches only the 16 wallpaper records' `bytes`/`sha256` (32 lines) |
| 2 | "update the cover-port font assertion" | this task | `bun run verify:cover` exits 0; the assertion now reads the local `Inter Variable` `@font-face` and `inter-latin.woff2` instead of the removed fontsource import |
| 3 | "then rerun verify:gates" | this task | `bun run verify:gates` (fast tier) run detached into `artifacts/evidence/gates-fast-2026-12-02-fix.log`, reported with the unit count and wall clock |
| 4 | "look into the release signer mismatch and show me which signing key is the canonical one before anything changes" | this task | keystore fingerprint from `keytool`, `apksigner --print-certs` on 1.11.0 / 1.10.0 / 1.7.6, the committed release records, README/handoff, and the `443bd7b` rotation commit; `scripts/release.sh` and `site.publish.json` are unchanged |

## Notes

- Nothing signing-related is edited: `EXPECTED_SIGNER` in `scripts/release.sh` still defaults to `83950a41…`, as the request asks to see the canonical key before anything changes. The release tier will therefore stay blocked until that pin is decided on.
- The manifest refresh rewrites only `bytes` and `sha256` from the files on disk, keeping the generator's field order and formatting; image crops and `generatedAt` are untouched.
- Scope: `plans/PLAN.md`, `scripts/verify-cover.mjs`, `src/assets/library/manifest.json`. No build, deploy or app change.
