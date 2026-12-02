# Task: 2026-12-02-redeploy-production

Request: "Deploy the new build to production so the live site matches dist/site, then run bun run audit:live and confirm it exits 0."

Restated: put the headroom build already composed in `dist/site` (commit `8774d31`) on the production environment of the Sites project in `site.publish.json`, then run `bun run audit:live` and show it exiting 0 — no other change.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Deploy the new build to production so the live site matches dist/site" | this task | `bun run deploy:prepare` exited 0 — `OK: dist/site fits the hosting allowance (57 files, 9,348,114 bytes; ... 1,137,646 bytes free, margin 262,144)`, entry `/assets/index-Ptjt8CQH.js`; `sites_deploy` to production returned receipt `succeeded` (`57f0b833-2d11-4005-afa7-9fe187748182`, `2026-12-02T01:14:19.541Z`) and `sites_inspect` shows `deployed_at 2026-12-02T01:14:19.522Z`, `published: true` |
| 2 | "then run bun run audit:live and confirm it exits 0" | this task | `bun run audit:live` exited 0 with `OK — app root, CSS/JS, deep routes, Studio controls, handoff and LumenOS-1.11.0.apk all match`, which includes the entry-script check that failed before this deploy |

## Notes

- The build deployed is the one committed in `8774d31`; `deploy:prepare` rebuilt it identically (`9,348,114` bytes, same entry hash) and no source file changed in this task.
- `site.publish.json` already has `live: "production"`, so the handoff refresh and the audit agree on the origin; the preview environment was not touched.
- `bun run verify:gates` was not run: this task changes no code, and the release tier cannot finish on this host (browser harness hits its 360 s ceiling).
