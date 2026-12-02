# Publishing the live site

Source: `AGENTS.md` (2026-11-14 baseline, lines 198-214).
When to read this: a release is requested, or the live site must be refreshed.

The production root is the app, not a redirect to the handoff. A release is not finished until both the
app root and the preserved handoff are current:

1. Run `bun run deploy:prepare`. It builds the app, refreshes the handoff, composes `dist/site` (app at
   `/`, handoff at `/handoff/`, release files at `/artifacts/`, root-absolute app asset URLs) and runs
   the site budget gate.
2. Deploy to the Sites project recorded in `site.publish.json` (production, and preview when asked)
   using `site-app-deploy.json`.
3. Run `bun run audit:live` and require exit 0. It checks the anonymous production app root, JS/CSS,
   every asset a deep route references resolved against that route as a browser resolves it (a
   relative link that 404s on `/settings/appearance` fails), the served CSP still naming
   `https://static.cloudflareinsights.com` in `script-src` and `https://cloudflareinsights.com` in
   `connect-src` for the host's analytics beacon, Studio, the handoff and the signed APK/record.
   `bun run audit:studio` adds the Playwright check that `/studio` renders the full editor.

`site.publish.json` also names `live`: the environment that actually runs the current build. The handoff
refresh links that URL and `audit:live` audits it, so the page and the audit cannot disagree about which
deployment is "the app". Flip the field to `production` once production has been redeployed from this build;
nothing else changes.

Two checks keep the page honest: `bun run verify:handoff-links` (a gate unit) fails on any
`site-<id>.freebuff.page` link or any host other than `live`, and `audit:live` fails when the live origin's
entry script is not the one `dist/site` ships — a handoff link to an older deployment cannot pass.

The upload is a platform Sites deploy; this workspace has no Sites CLI and no Cloudflare token, so
a shell script cannot perform it. Never call a release published without `verify:published` and `audit:live` passing; both now run the anonymous live audit.
