# Task: 2026-12-01-keep-evidence-webp

Request: "Fix the release step that deleted 19 evidence WebPs: build-handoff-site.py should keep an existing WebP when its source PNG is gone, because the PNGs are gitignored and the next release will break deploy:prepare again."

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "build-handoff-site.py should keep an existing WebP when its source PNG is gone" | this task | the generator copies a WebP from the existing `site/artifacts/evidence/web` when no PNG produced it, and lists it in the evidence index; `bun run release` prints `evidence: 78 from PNGs + 19 kept` and `bun run` post-condition `ls site/artifacts/evidence/web \| wc -l` stays 97 |
| 2 | "because the PNGs are gitignored and the next release will break deploy:prepare again" | this task | after that release, `bun run deploy:prepare` exits 0 on `deploy:prepare: budget` — the same command that failed on missing `48-studio-boot.webp` before the fix |
| 3 | keep the repo's gates green | this task | the release prints its 16 gate ticks and `bun run verify:plan` prints `OK`; the fix is committed and `git status --short` is empty |

## Notes

- Only the release path is affected: `deploy:prepare` reads `site/` and never calls this generator, so the published site is unchanged by the fix itself.
- The stage the generator writes is temporary; the "existing WebP" it preserves comes from the committed `site/` that `release.sh` replaces at the publish step, which is why the lookup has to read that directory before the swap.
