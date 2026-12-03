# Task: 2026-12-03-handoff-install-gate

Request: "Add a gate check that fails if the handoff install clause names the current version instead of 1.10.0/1.11.0, so the refresh mangling can't come back silently."

Restated: the handoff page's install paragraph must keep naming 1.10.0 and 1.11.0 as the builds that share this signing key, and a `verify:gates` unit must exit non-zero when it names the current release instead (the exact damage `handoff:refresh`'s blanket version rewrite used to do), so a regression is caught by a gate rather than by a reader.

## Requirements

| # | Requirement (the user's words) | Delivery | Evidence |
| --- | --- | --- | --- |
| 1 | "Add a gate check that fails if the handoff install clause names the current version instead of 1.10.0/1.11.0" | this task | `node scripts/verify-handoff-install.mjs` exit 0 on the shipped pages; the same page with the clause changed to "shares its signing key with 1.12.0" exits 1 naming the current version and both missing versions; restored page exits 0 again |
| 2 | "so the refresh mangling can't come back silently" | this task | the check is the `handoff-install` unit in `scripts/verify-all.mjs` and `verify:handoff-install` in `package.json`; `bun run verify:gates --only=handoff-install,handoff-links` prints `PASS handoff-install` and `RESULT: 2/2 units passed` |

## Notes

- The expected key history (1.10.0 and 1.11.0 share the key; 1.6.2–1.9.1 used a retired one) is a property of the signing key, not of the release, so the gate holds it as a constant instead of deriving it from `version.json`.
- The gate reads the source page and both staged copies, the same three files `verify-handoff-links` walks.
- The fast tier gains one unit (26 → 27); `AGENTS.md` and `CONSTRAINTS.md` are updated to the new count.
