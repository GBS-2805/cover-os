# Task: 2026-12-02-publish-1-12-0

Request: "Publish the 1.12.0 build: run bun run deploy:prepare, deploy to the preview environment from the generated manifest, and require bun run audit:live to exit 0 before touching production."

Restated: prepare the live bundle from the 1.12.0 tree, deploy `dist/site` to the preview environment with `site-app-deploy.json`, and require `bun run audit:live` to exit 0 against that preview deployment before any production deploy; then deploy production from the same build and audit it too, since the release is not published until production serves this build.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "run bun run deploy:prepare" | this task | `bun run deploy:prepare` exit 0: build, `handoff:refresh` (1.12.0 · 3,097,091 bytes), `dist/site` composed, site budget gate passes |
| 2 | "deploy to the preview environment from the generated manifest" | this task | `sites_deploy` preview with `site-app-deploy.json` → receipt `succeeded`; `sites_inspect` preview `deployed_at` updated |
| 3 | "require bun run audit:live to exit 0 before touching production" | this task | `bun run audit:live` exit 0 against `https://cover-os-editor-asxlv3-preview.freebuff.site` (served entry script equals `dist/site`, handoff and APK match), run before the production deploy |
| 4 | "Publish the 1.12.0 build" | this task | production deployed from the same `dist/site` after requirement 3 passed; `bun run audit:live` exit 0 against `https://cover-os-editor-asxlv3.freebuff.site`; `site.publish.json` ends on `"live": "production"` |

## Notes

- `audit:live` audits whichever environment `site.publish.json` names as `live`, so preview was audited with `live: preview` and production with `live: production`; the field ends on production, matching `docs/agents/publishing.md`.
- The preview environment's last deployment came from another chat (7OS); deploying this chat's build replaces it, which is what "deploy to the preview environment" asks for.
- Nothing in `src/` changes; the diff is the generated `handoff/`, `site/` copies and the `live` field.
