# Task: 2026-12-01-publish-1-11-0

Request: "Publish the 1.11.0 release: run bun run deploy:prepare, deploy to the Cover OS editor Sites project, then require bun run audit:live to exit 0."

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "run bun run deploy:prepare" | this task | `/tmp/deploy-prepare.log` ends with the compose + site budget result and exits 0, with `dist/site` holding the app root, `/handoff/` and `/artifacts/LumenOS-1.11.0.apk` |
| 2 | "deploy to the Cover OS editor Sites project" | this task | `sites_deploy` on site `7d3f2a68-1c4b-4e9f-9a52-8c6b1f0e4d21` (Cover OS editor) returns a succeeded receipt, and `sites_inspect` reports the environment published |
| 3 | "require bun run audit:live to exit 0" | this task | `bun run audit:live` exits 0 against the live origin named in `site.publish.json`; the command output is quoted |

## Notes

- `docs/agents/publishing.md` is the procedure: `deploy:prepare` → Sites deploy → `audit:live` exit 0, and production is the deployment target unless preview is asked for.
- `site.publish.json` currently names `preview` as the live environment, while `audit:live` audits whichever environment that field names. Per the same document, the field flips to `production` once production carries this build, so the handoff link and the audit cannot disagree; that flip plus a second `deploy:prepare`/deploy is the path to a consistent production audit.
- This commit-making step is included: the flip edits tracked files, so the release commit must follow the successful audit.
