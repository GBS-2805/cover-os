# Task: 2026-12-02-site-headroom

Request: "Go with the recommended package: re-encode the shipped images at the moderate tier, drop the non-Latin font subsets, drop NOTICE.md, and add a minimum-free-bytes check to the budget script. Verify with deploy:prepare and audit:live, but don't redeploy the site."

Restated: shrink the live-site bundle enough to survive the next release by re-encoding the shipped app images at the moderate tier, replacing the three fontsource imports with latin-only faces, dropping NOTICE.md from `dist/site`, and making the budget script refuse a bundle with less than 256 KiB of the cap free — verified with `deploy:prepare` and `audit:live`, with no redeploy.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "re-encode the shipped images at the moderate tier" | this task | the 18 app images the build ships were re-encoded in place (AVIF quality 50, WebP quality 68): `18 shipped images: 3,117,068 -> 2,208,592 bytes (saved 908,476)`, every file keeps its dimensions, and `bun run build` emitted `18 files, 2208592 bytes` |
| 2 | "drop the non-Latin font subsets" | this task | the fontsource imports became local latin `@font-face` rules on the three committed latin files; `bun run build` emitted 7 faces totalling 204,404 bytes (was 412,216) and `grep -Ec 'cyrillic\|greek\|vietnamese\|latin-ext'` over the emitted woff2 printed 0; a headless Chromium load of `dist/site` reported all 7 families loaded, `Inter Variable` and `Bricolage Grotesque Variable` available, and zero page errors |
| 3 | "drop NOTICE.md" | this task | `dist/site/NOTICE.md` no longer exists, `site/` and the repository copy are untouched, and the release-side gate still passes `site/` at `134 files, 7,454,302 bytes` |
| 4 | "add a minimum-free-bytes check to the budget script" | this task | the gate refused a bundle 1,000 bytes under the cap with its margin message and exit 1, refused the over-cap bundle with the old message and exit 1, and passed a roomy bundle; `deploy:prepare` printed `OK: dist/site ... 1,137,646 bytes free, margin 262,144` |
| 5 | "Verify with deploy:prepare and audit:live, but don't redeploy the site" | this task | `bun run deploy:prepare` exited 0 with `dist/site` at `57 files, 9,348,114 bytes` (was 67 files, 10,471,123 bytes, 14,637 free); `audit:live` reported exactly one problem — served entry `/assets/index-DAa3T9lS.js` vs `dist/site` shipping `/assets/index-Ptjt8CQH.js` — the unavoidable consequence of not redeploying, with every other check passing; no deploy call was made and `sites_inspect` still shows the `2026-12-01T23:15:06Z` deployment |

## Notes

- NOTICE.md is third-party attribution (Bencho MIT, Material Design Apache-2.0). It was removed from the published bundle at the user's explicit choice; the repository copy is unchanged, so it can be restored with one line in `prepare-live-site.mjs`.
- Re-encoding is generation loss on already-lossy sources; the screenshot of the phone-sized cover (`artifacts/evidence/headroom-home.png`) was viewed and the hero and thumbnails look clean.
- `audit:live` compares the served entry script with `dist/site/index.html`, so the rebuild cannot pass that one check until the next deploy; it was run as asked and its single problem is recorded above.
- The committed `site/scripts/verify-site-budget.mjs` copy is refreshed by `bun run release`; it was left alone here.
