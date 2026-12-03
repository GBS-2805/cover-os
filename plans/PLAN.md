# Task: 2026-12-03-full-gates

Request: "Run bun run verify:gates in the background and report where it lands, so the new handoff-install unit is green in the full tier."

Restated: run the whole fast tier — all 27 units, browser harness and the new `handoff-install` check included — detached with its output in a log, then report its exit status and the unit verdicts, so `handoff-install` is proven green alongside the rest rather than only under `--only=`.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Run bun run verify:gates in the background" | this task | `bun run verify:gates` started detached with `setsid nohup`, output in `/tmp/verify-gates-full-3.log`, polled until it exited |
| 2 | "report where it lands" | this task | the log's `RESULT: 27/27 units passed in 290.6s (budget 420s)`, with every unit's `PASS` line reported as printed |
| 3 | "so the new handoff-install unit is green in the full tier" | this task | `PASS handoff-install 0.2s` inside that same 27-unit run |

## Notes

- The tier's long pole is `browser-harness` (360 s timeout); a restore can leave Chromium uninstalled, which the harness reports as an invalid case rather than a pass.
- The first run landed 26/27: `mockup-gate` failed because the restorable sandbox had no `mockups/studio-revamp/dist/mockup` build, and once rebuilt the gate's own pin still demanded `1.11.0`/24 — the 1.12.0 release updated neither the mockup's `version.json` nor the pin in `scripts/verify-mockup.mjs`. Both were brought to 1.12.0/25, `mockup:verify` went 35/35, and the tier rerun landed 27/27.
