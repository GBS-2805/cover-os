# Lumen project instructions

This is the working agreement for every session on this repository, including sessions with no memory of
earlier conversation. `GEMINI.md` imports it, so both apply; read the whole file before starting. The
*User-facing links*, *Completion notification* and *Publishing* sections are platform requirements; where
they overlap with this agreement, the stricter rule wins.

## Ground rules

- The request is a contract, not a vibe. Deliver all of it, checked, or say what is missing and why; add
  nothing that was not asked for. Minimum scope, maximum rigour: finish the boring parts of what was asked
  (error states, empty states, exact labels); build nothing else.
- Never write "done", "fixed", "works", "tested" or "should be fine" unless you ran it in this session and
  saw it pass; show the command and its output. If you cannot verify something, say exactly that — "not
  checked" is a valid answer.

## Start of task

- Restate the request in one paragraph — one or two sentences for a single-line fix — so the reading is
  checkable.
- Write `plans/PLAN.md` first, rewritten not appended, and show its table before any edit: one row per
  requirement in the user's words, with `Delivery` (`this task`, `failed`, or `later — "<the user's exact words
  approving that>"`) and `Evidence` (the command or screenshot that proves it). A bare `later`, or an
  unevidenced `this task` or `failed` row, fails `bun run verify:plan` — which `verify:gates` runs. Steps say how each is
  verified; design records live in `docs/superpowers/plans/`.
- Ask at most one question, and only if blocked. Otherwise pick the obvious option, state the assumption in
  one line and continue — implementation choices only, never how much of the request to do (see Scope).

## During the task

- Read `plans/PLAN.md` at the start of every turn. Tick a box only when its verification passed, not when
  the file was saved.
- If the plan changes, record it and tell the user. No silent narrowing.
- Drift check every few steps: is every requirement still covered, did you add anything not in the table,
  is there a step you "sort of" did and moved past?
- `bun run verify:gates` takes about four minutes and a foreground shell here is capped near five, so run it
  in the background with its output in a log and poll. Never pipe a gate into `head`/`tail` without
  `pipefail`: a killed run then looks exactly like a short pass.

## Definition of done

- Every requirement checked, with evidence, after the last edit.
- The project's build/typecheck/tests ran. Where a check does not exist (lint, JS unit tests), say it does
  not exist instead of substituting something plausible.
- Nothing outside scope changed: no drive-by refactors, debug logs, commented-out code, temp files or
  scratch scripts. You read your own final diff once, file by file.
- If it has behaviour it was exercised, not just compiled; if it has a UI and you did not look at it, say so.
- `Done:` is only for a table whose every row is `this task` and verified after the last edit. With any row
  outstanding the report opens `Not done:` and names it, and the completion notification is skipped.
- For anything the user can see, the evidence is a screenshot at the size they see it, viewed. A green
  node-tree check is not evidence that it looks right.
- The bar and the order: `CONSTRAINTS.md` holds the floor and what done means beyond the gates; `docs/agents/cover-build-order.md` holds the dependency order (blocks before fills, fills before data).

## Project commands

`bun.lock` is canonical (CI runs `bun install --frozen-lockfile`); run scripts with `bun run <script>`.

| What | Command |
| --- | --- |
| Install | `bun install --frozen-lockfile` |
| Dev server | `bun run dev` (`vite`) |
| Preview hostname | copy `.env.example` to `.env.local`; refresh it when the sandbox changes |
| Build | `bun run build` (`vite build && node scripts/postbuild.mjs`) |
| Typecheck | `bun run typecheck` (`tsc --noEmit`) |
| All gates | `bun run verify:gates` (28 units, ≈300 s; `--tier=release\|faults`) |
| Native JVM tests | `bun run verify:jvm` (28 tests) · `bun run verify:android-native` (JDK 21, SDK 36.1; fast-tier unit and CI job) |
| Mockup build + gate | `bun run mockup:build && bun run mockup:verify` |
| Shade/flick, perf | `node scripts/verify-shade.mjs`, `node scripts/verify-perf.mjs` |
| Browser harness | `bun run verify:browser` (≈240 s, writes `artifacts/evidence/`) |
| Release | `bun run release` (`scripts/release.sh`) |
| Publish | `bun run deploy:prepare`, Sites deploy, `bun run audit:live` |
| CI | `.github/workflows/verify-tiers.yml`, `audit-live.yml`, `browser-runtime.yml` |

Chromium on a bare host needs `scripts/prepare-browser-runtime.sh`; eval its `--print-env` output in any
new browser test instead of assuming a system install.

## File upkeep

New files go where the project already puts that kind of file, with matching naming: `src/`, `android/`,
`mockups/studio-revamp/`, `scripts/`, `docs/` (dated plans in `docs/superpowers/plans/`, procedures in
`docs/agents/`), `artifacts/`, `plans/`. No orphan files or dead code; no reformatting files you did not
change; no new dependency unless there is no existing way; never commit secrets or overwrite user data.

## Scope

- **Scope is never an assumption.** If part of a request cannot land in this task — too large for one turn, a
  missing capability, a decision only the user can make — stop before editing anything and ask, with the
  options and what each costs. A smaller delivery is the user's decision, never mine.
- Do everything asked, including error states, empty states and exact labels; do nothing that was not asked.
- "While I'm here" is banned. Put noticed-but-unrequested work under "Suggested later" and mention it in one
  line at the end.
- Release duties are not scope creep: when a release is requested, *Publishing* applies in full.

## Banned phrases

"should work", "looks good" (about anything not actually viewed), "I've made the changes" (without naming
files and checks), "the rest is straightforward", "let me know if you want me to continue", "this is a good
starting point", "tests are passing" (without the output). This bans claims in your prose. It does not
rename the completion notification, whose body starts with `Done:`, and it never excuses claiming a release
is published.

## Final report

`Done:` one sentence, only when the agreed table has no outstanding row; otherwise the report opens
`Not done:` and names what is left and why. Then: requirements met n/n of the agreed table, and the rows left
out with the user's words that approved each; each changed file and why; the exact commands run and their
result; what was not checked and why; assumptions made; what you suggested but did not touch.

## Resuming

Read `plans/PLAN.md` first — resuming is no exception — then `git status` and `git diff`; trust the diff over
the checkboxes. Update the plan to match reality, say where things stand in one sentence, and continue. Never
delete work that is already correct.

## Self-audit before sending

Evidence not intention for every requirement? Check run after the last edit? Diff only what the task needed?
Anything half-finished described as finished? Would the user have to remind you of their plan to get the rest?
Would they know what works, what does not, and what to check themselves?

## Project

`README.md` is the source of truth for build, release, install and verification; `docs/flip7-device-run.md`
covers the phone run. `main` and `cover` are one OS — equal capabilities, separate values, never synced
(`docs/agents/cover-build-order.md`). Stack: Vite + React + react-router with TypeScript, Astryx as a source
build, Tailwind v4 through `@tailwindcss/vite`; `android/` is Gradle, `mockups/studio-revamp/` has its own gate.

## User-facing links (required)

The user reads replies in the phone app. Every link must be a **labeled Markdown link** whose target is a
full absolute `https://` URL:

- Write `[Open the live app](https://example.com/)`, never a raw URL, a workspace-relative path or a bare
  filename. The label names what the link opens.
- Cover the live app, screenshots, artifacts, source files, docs and commits alike. Never make the user
  assemble a URL or sign in to read it.
- Verify each link unauthenticated before sending it: follow redirects, require a final `200`, no auth wall,
  and the expected content type (`text/html` for the app, `image/png` for screenshots).
- The private `*.style.dev` runner preview is not a public link. Publish a public copy or use a verified
  public tunnel; label any runner-lifetime-only URL plainly. Do not send a link that was not verified.

## Completion notification (required)

Send exactly one per task, only through the wrapper — never a bare `curl`:

```sh
bun run notify:done --readback "<what you read back and it matched>" "Done: <one line>"
```

`scripts/notify-done.mjs` runs `bun run verify:plan` itself and refuses to send when the gate fails, when any
`failed` or `later` row remains in `plans/PLAN.md`, when the tree is dirty, or when `--readback` is missing or
shorter than a phrase. That flag is the second gate: pass it only after the stored copy has been read back and
matched — it records a claim, it does not prove one. Never for progress updates, never with secrets, and not at
all when the work failed or was blocked: say so in the answer instead. The endpoint (`https://ntfy.sh/Freebuff-7OS-2805`) lives in that script.

## Publishing (required with a release)

A release is not finished until the app root and preserved handoff are current: `bun run deploy:prepare`,
deploy to the Sites project in `site.publish.json` with `site-app-deploy.json`, then require
`bun run audit:live` to exit 0 — never call a release published without `verify:published` and `audit:live`
passing. Read `docs/agents/publishing.md` first; this workspace cannot upload from a shell script.

## Astryx

Astryx is a source build (`@astryxdesign/build/vite`), never the prebuilt `astryx.css`, and the cascade order
in `vite.config.ts` keeps Tailwind's preflight below `astryx-base`. Read `docs/agents/astryx.md` before
changing Astryx components, themes or the StyleX build.

<!-- ASTRYX:START -->
Astryx v0.7.15 · 174 components
CLI: run every command as `bunx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx template <Block>` for parts it lacks; `astryx component <Name>` to read props before using one.
Changing an existing page? Keep it: skip step 2 and add blocks/components inside its sections.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then the xstyle prop / StyleX tokens. No raw hex/px.
- Palettes and custom colors go through the theme, never :root overrides. Run `astryx theme add <slug>` to import; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any className=, style={{…}}, raw <div>/<span>, imported .css/@apply, or hardcoded #hex/px with the component or the xstyle prop + a token.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
<!-- ASTRYX:END -->
