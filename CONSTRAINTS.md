# Constraints

Last reviewed: 2026-11-30 for this repository.

This file is the bar. It exists because the checks in this repo answer "is what exists correct", which is not
the same question as "is the work finished". Both questions now have an answer, and the second one is not a
command.

## Floor (always enforced, no setup required)

- No suppression comments to get past a check: `@ts-ignore`, `@ts-expect-error`, `eslint-disable`,
  `biome-ignore`. Fix the type.
- No unimplemented stubs in shipped paths: `throw new Error('not implemented')`, an empty `catch {}` that turns
  a failure into silence, a `TODO` where the behaviour was asked for.
- No skipped, deleted or weakened tests to reach green. No lowered budget, no removed gate, no widened
  selector to make a check stop firing.
- No secrets in source. Runtime secrets live in the deployment's own environment.
- This file is not edited in the same change that failed a check.

## Definition of done

A change is done when all four hold. The gates prove only the third.

1. **Every case the request names works** — not only the one that was reproduced. If the request says "the
   corners" that means each place a corner is drawn; if it says "the clock" that means each place the clock is
   read.
2. **Every surface that can exhibit the behaviour is covered**, and the list of those surfaces is written down
   where the next session will read it (`docs/agents/cover-build-order.md`, or the stage section of the live
   plan).
3. **The checks run and pass after the last edit**, and at least one of them would fail if the behaviour
   regressed. A check that cannot fail is documentation.
4. **The stage's remaining scope is written down**, and the next stage's dependency is satisfied — see
   `docs/agents/cover-build-order.md` for the order and the reason for it.

Corollary: `verify:gates` at 27/27, a green browser harness, or a fresh evidence record never on their own
justify the words "done", "finished" or "final stage". They justify "the checks pass".

## Enforced with numbers

Every row names the command that produces the verdict. A row with a number and no command is an aspiration.

| Dimension | Rule | Checked by | Runs at |
|---|---|---|---|
| Types | zero errors | `bun run typecheck` | every edit |
| Cover contract | zero failures | `bun run verify:cover` | every cover edit |
| Repo gates | 28/28 units pass, including the browser harness (zero failures, zero console errors) | `bun run verify:gates` | task end |
| OS surface counts | 44 checks: capabilities with a renderer, screens, one icon grid, four Home type sizes, contrast per edition, zero placeholder strings | `bun run verify:os` | every OS-surface edit |
| Live plan | the scope table names every requirement, and each row is `this task`, `failed` or `later` with the user's quoted approval | `bun run verify:plan` | task start |
| Docs metadata | README and handoff match the release record | `node scripts/verify-docs-metadata.mjs --release "artifacts/LumenOS-$(node -p "require('./version.json').versionName").release.json"` | task end |
| Agent surface | AGENTS.md and its pointers stay valid | `bun run verify:agent-surface` | task end |

## Measured, not yet enforced

Recorded so they cannot fall silently; no threshold invented.

| Metric | Today | Direction |
|---|---|---|
| Browser harness checks | 539 (`artifacts/evidence/browser-verification.json`) | must not fall |
| Cover gate checks | 652 (`bun run verify:cover`) | must not fall |
| OS gate checks | 44 (`bun run verify:os`) | must not fall |
| Capabilities with a renderer | 94 of 94 (`bun run verify:os`) | must not fall |
| Home type sizes | 4 (`bun run verify:os`) | must not rise |
| Placeholder forecast strings | 0 (`bun run verify:os`) | must stay 0 |
| Browser harness wall clock | 233.9 s against the 420 s tier budget | must not grow past the budget |
| Cover blocks the library adds | 19 of the prototype's 40 — 20 library entries plus Pill; two of those (Heat map, Stacked bars) are Bencho-inspired additions, not prototype blocks | must rise until the in-scope set is complete |

## Exceptions

None. A row that needs one gets an owner and a date here first.
