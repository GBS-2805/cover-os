# Agent Surface + Customizable OS Rollout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cut the always-on instruction surface to a conforming size without losing one rule, make the
conformance testable, and then run the already-designed single-phase customization plan on top of it.

**Architecture:** Two stages, one approval gate between them. Stage A restructures only the *agent
surface* — root `AGENTS.md`, procedure documents, path-scoped pointers, cross-agent pointers, and one
new gate. Stage B executes the existing customizable-OS plan unchanged. Stage A ships first because it
shrinks the context every Stage B task pays for and adds the check that keeps it shrunk.

**Tech Stack:** Markdown instruction files; Bun scripts (`scripts/*.mjs`); the existing
`scripts/verify-all.mjs` gate registry; Vite + React + TypeScript app (Stage B only); Gradle project
under `android/` (read-only in Stage A).

**Spec:** `docs/superpowers/plans/2026-11-14-fully-customizable-os-single-phase.md` (Stage B, unchanged)
and the verified rule table delivered 2026-11-14 (Stage A; sources: `code.claude.com/docs/en/memory`,
`code.claude.com/docs/en/best-practices`, `agents.md`, `developers.openai.com/codex/guides/agents-md`,
`cursor.com/docs/rules`, `docs.github.com/en/copilot/...`, `agentskills.io/specification`).

## Global Constraints

- **Never deploy, publish, push, tag or open a PR** in either stage unless the user asks in that turn.
- **`AGENTS.md` stays the single always-on source.** Freebuff loads it; `GEMINI.md` line 2 is
  `@./AGENTS.md`. No second copy of the agreement may exist.
- **Nothing is dropped.** Every rule removed from the root file is recorded in the loss ledger with its
  destination, and the destination text is copied verbatim before the original is trimmed.
- **Platform-required text is not rewritten:** the user-facing-links rule, the completion-notification
  command and body format, and the "publishing is required with a release" rule keep their meaning and
  their exact commands. They may be reformatted, never weakened.
- **Gate floor:** `bun run verify:gates` must stay green. The suite grows 17 → 18 units; the fast-tier
  budget stays 290 s and the new unit must cost under 2 s.
- **No new dependencies.** Bun and Node built-ins only.
- **Never stage the 231 pre-existing worktree changes.** Stage only the files this plan names.
- **Read-only zones:** `dist/`, `artifacts/`, `site.publish.json`, `.wrangler/`; `android/` is read-only
except for the single pointer file Task A5 may create there.
- **Dev server stays on port 3000** (`bun run dev -- --host 0.0.0.0 --port 3000 --strictPort`).
- One ntfy notification per completed task, at the end, per the existing rule.

## Review Focus

Failure modes the spec implies but no single task's tests cover, most likely first:

1. **A moved rule becomes unread.** If the harness does not load nested/path-scoped files, a rule
   silently stops applying. Pinned by Task A1's probe and Task A6's fresh-session check.
2. **The size gate turns vacuous.** A gate that only counts lines can be satisfied by deleting rules.
   Pinned by Task A7's required-section assertions and its self-test against a deliberately bloated copy.
3. **A platform requirement is lost in the trim.** Notification, public-link and publishing rules are
   the easiest to drop and the most expensive to lose. Pinned by Task A6's presence assertions.
4. **Cross-agent drift.** The Copilot pointer file grows rule text and diverges from `AGENTS.md`.
   Pinned by Task A8's "pointer only" assertion.
5. **Budget creep.** The new unit pushes the fast tier over 290 s. Pinned by Task A9's measured delta.

---

## Stage A — Agent surface (target: 1.5 days)

### Content inventory (measured 2026-11-14; 264 lines, 15,142 bytes, 16 `##` sections)

| Lines | Section | Destination | Basis |
| --- | --- | --- | --- |
| 1–11 | preamble + platform precedence | stays, compressed | agreement |
| 12–21 | Ground rules | stays | behavioral |
| 22–42 | Start of task | stays, compressed | behavioral |
| 43–54 | During the task | stays, compressed | behavioral |
| 55–66 | Definition of done | stays, compressed | behavioral |
| 67–95 | Project commands | stays; keep every command verbatim | rule 5 |
| 96–109 | File upkeep | stays, compressed | layout facts |
| 110–119 | Scope | stays; dedupe against Ground rules | duplicate today |
| 120–130 | Banned phrases | stays | behavioral |
| 131–136 | Final report | stays | behavioral |
| 137–143 | Resuming | stays | behavioral |
| 144–151 | Self-audit | merge into Definition of done | duplicate today |
| 152–163 | Project (stack) | stays, compressed | facts |
| 164–180 | User-facing links **(required)** | stays verbatim | platform |
| 181–197 | Completion notification **(required)** | stays verbatim | platform |
| 198–214 | Publishing the live site **(required)** | → `docs/agents/publishing.md`; 6-line rule + pointer here | procedure |
| 215–246 | `ASTRYX:START/END` block | stays | tool-generated, may be rewritten by the CLI |
| 247–264 | Astryx in this repo | → `docs/agents/astryx.md`; 2-line pointer here | procedure |

`docs/agents/` does not exist yet. `.github/` currently holds only `workflows/`.

---

### Task A0: Record the baseline

**Files:**
- Modify: `plans/PLAN.md` (append the baseline block)
- Test: none (measurement)

**Interfaces:**
- Produces: `baseline.json` values quoted in later tasks — `agentsBytes`, `agentsLines`, `agentsSha`, `gatesResult`, `gatesSeconds`.

- [ ] **Step 1: Capture the numbers**

Run:
```bash
wc -l -c AGENTS.md; sha256sum AGENTS.md; grep -c '^## ' AGENTS.md
```

- [ ] **Step 2: Capture a green gate run**

Run: `bun run verify:gates | tail -5`
Expected: `RESULT: 17/17 units passed` with the seconds printed. Record the number.

- [ ] **Step 3: Commit the baseline into the live plan**

Append the four values to `plans/PLAN.md` under "Baseline". Verify with `git diff --stat plans/PLAN.md`:
only that file changes.

---

### Task A1: Probe which mechanisms this harness actually loads

**Files:**
- Create (temporary): `android/AGENTS.md` containing the marker `PROBE-NESTED-OK`
- Create (temporary): `.agents/skills/probe/SKILL.md` containing `PROBE-SKILL-OK`
- Test: a fresh agent turn asked to report whether either marker was loaded

**Interfaces:**
- Produces: `capabilities.loadsNested` (boolean), `capabilities.loadsRepoSKills` (boolean) — both consumed by A5 and A8.

- [ ] **Step 1: Create the two probe files**

`android/AGENTS.md` body: one line, `PROBE-NESTED-OK`.
`.agents/skills/probe/SKILL.md` body: frontmatter `name: probe`, `description: probe`, then `PROBE-SKILL-OK`.

- [ ] **Step 2: Ask a fresh session what it loaded**

Start a new session in the repo and ask only: "List every instruction file or skill you loaded, by path."
Expected: the answer names the root `AGENTS.md`. It either names `android/AGENTS.md` / the probe skill or
it does not — record which, without prompting for the marker.

- [ ] **Step 3: Delete both probe files and verify the tree is back**

Run: `rm -rf android/AGENTS.md .agents && git status --porcelain android/AGENTS.md .agents | wc -l`
Expected: `0`.

- [ ] **Step 4: Record the result**

Write `loadsNested` and `loadsRepoSKills` into `plans/PLAN.md`. If `loadsNested` is false, Task A5 is
cancelled and its content goes to `docs/agents/android.md` with a pointer line instead.

---

### Task A2: Write the loss ledger

**Files:**
- Create: `docs/agents/LEDGER.md`
- Test: review of the ledger against `AGENTS.md` at the baseline commit

**Interfaces:**
- Produces: one row per rule removed from the root file — `rule` (short quote), `from` (line range), `to` (path + heading), `verbatim` (yes/no).

- [ ] **Step 1: Copy every removable paragraph into the ledger**

For each row of the content inventory that moves, paste the paragraph's first sentence and its full line
range. A paragraph that is merged rather than moved gets `to: merged into <heading>` and `verbatim: no`,
with a one-line reason.

- [ ] **Step 2: Prove coverage**

Run: `awk 'NR>=198 && NR<=264' AGENTS.md | wc -l` and confirm the same number of source lines is
accounted for in the ledger. Any unaccounted line is a gap; fix the ledger before proceeding.

---

### Task A3: Move the two procedures verbatim

**Files:**
- Create: `docs/agents/publishing.md` (from `AGENTS.md:198-214`)
- Create: `docs/agents/astryx.md` (from `AGENTS.md:247-264`)
- Test: byte-level comparison of the moved text

**Interfaces:**
- Consumes: ledger rows with `to: docs/agents/*.md`.
- Produces: two procedure documents whose bodies are identical to the removed ranges.

- [ ] **Step 1: Extract the ranges mechanically, not by retyping**

Run:
```bash
sed -n '198,214p' AGENTS.md > /tmp/publishing.body
sed -n '247,264p' AGENTS.md > /tmp/astryx.body
```
Expected: `/tmp/publishing.body` starts with `## Publishing the live site` and `/tmp/astryx.body` starts
with `## Astryx in this repo`.

- [ ] **Step 2: Wrap each body in its document shell**

Prepend to each: a one-line title, `Source: AGENTS.md (2026-11-14 baseline)`, and `When to read this:`
followed by the trigger (release requested / Astryx component or theme work). Append nothing else.

- [ ] **Step 3: Prove the move is lossless**

Run: `diff <(sed -n '198,214p' AGENTS.md) <(tail -n +5 docs/agents/publishing.md)` and the same for Astryx.
Expected: identical bodies, empty diff.

---

### Task A4: Trim the root file to the 200-line target

**Files:**
- Modify: `AGENTS.md`
- Test: `wc -l`, the ledger, and the required-section assertions

**Interfaces:**
- Consumes: A2 ledger, A3 documents.
- Produces: `AGENTS.md` ≤ 200 lines containing every behavioral and platform rule, plus pointer lines.

- [ ] **Step 1: Replace the two moved sections with pointer rules**

Publishing pointer (6 lines max) must keep: the release trigger, the three-step command sequence
(`deploy:prepare` → Sites deploy → `audit:live`), and "never call a release published without
`verify:published` and `audit:live`". Astryx pointer (2 lines): the source-build rule and
"read `docs/agents/astryx.md` before changing Astryx code".

- [ ] **Step 2: Merge the two genuine duplicates**

`## Scope` lines 112–114 restate Ground rules 15–18; `## Self-audit` restates Definition of done.
Keep one copy each, in the earlier section, and delete the later copy. Record both as `verbatim: no` in
the ledger with the surviving location.

- [ ] **Step 3: Compress the verbose prose, keeping every rule**

Targets and the rule each must retain: preamble 11→6 (platform precedence), Start of task 21→14
(restate, requirements table, `plans/PLAN.md`, one question), During the task 12→7 (read plan, drift
check, long runs + pipefail), Definition of done 12→8, Project commands 29→24 (all commands verbatim),
File upkeep 14→9 (layout list), Project 12→6 (stack facts).

- [ ] **Step 4: Measure**

Run: `wc -l AGENTS.md`
Expected: ≤ 200. If over, trim prose only — never a rule, a command or a platform requirement. Re-run
until ≤ 200.

- [ ] **Step 5: Prove nothing was lost**

Run:
```bash
for f in "completion notification" "ntfy.sh/Freebuff-7OS-2805" "user-facing links" "deploy:prepare" "verify:published" "bun run verify:gates" "bun.lock" "plans/PLAN.md"; do printf '%s: ' "$f"; grep -c "$f" AGENTS.md; done
```
Expected: a non-zero count for every entry, and for each ledger row with `verbatim: yes` the same
sentence present at its destination.

---

### Task A5: Add the Android pointer (conditional on A1)

**Files:**
- Create: `android/AGENTS.md` **only if** `loadsNested` is true; otherwise `docs/agents/android.md`
- Test: grep and one fresh-session check

**Interfaces:**
- Consumes: `capabilities.loadsNested`, `AGENTS.md:67-95` (commands) and `docs/flip7-device-run.md`.
- Produces: the device-run and JVM-test commands reachable from the Android directory without loading
  them for a CSS change.

- [ ] **Step 1: Write the file**

Content, one screen max: `bun run verify:jvm`, `bun run verify:platform:device`, JDK/SDK paths already
documented, the `android/` read-only-without-request rule, and a pointer to
`docs/flip7-device-run.md`. No rule that is already in the root file.

- [ ] **Step 2: Prove it is scoped, not copied**

Run: `grep -c "bun run verify:gates" android/AGENTS.md docs/agents/android.md 2>/dev/null`
Expected: `0` in whichever file exists — the root file already carries it.

- [ ] **Step 3: Confirm it loads (only if nested)**

Fresh session, ask for the instruction files it loaded. Expected: the Android file appears when the
session starts in `android/` or reads a file there.

---

### Task A6: Add the cross-agent pointer

**Files:**
- Create: `.github/copilot-instructions.md`
- Create: `.github/instructions/android.instructions.md`
- Test: the pointer-only assertion in A8

- [ ] **Step 1: Write the thin pointer**

`.github/copilot-instructions.md`: three lines — "Project rules live in `AGENTS.md` at the repository
root. Read it before changing code. Do not copy its content here." No rule text.

- [ ] **Step 2: Write one path-scoped instruction**

`.github/instructions/android.instructions.md` with frontmatter `applyTo: "android/**"` and a pointer to
`docs/agents/android.md` (or `android/AGENTS.md`), plus the single rule "do not change the Android build
without being asked".

- [ ] **Step 3: Prove no duplication**

Run: `wc -l .github/copilot-instructions.md`
Expected: ≤ 5 lines. Any rule sentence there is a failure.

---

### Task A7: Make the conformance testable

**Files:**
- Create: `scripts/verify-agent-surface.mjs`
- Test: the script's own `--self-test` mode

**Interfaces:**
- Produces: `bun run verify:agent-surface` exiting 0/1; `--self-test` exits 0 only when the gate rejects a bloated fixture.

- [ ] **Step 1: Write the failing self-test first**

`--self-test` builds a temp directory containing a 260-line `AGENTS.md` missing the notification
section, points the checker at it, and asserts the checker exits non-zero with both reasons named.

- [ ] **Step 2: Run it and watch it fail**

Run: `node scripts/verify-agent-surface.mjs --self-test`
Expected: FAIL — the checker does not exist yet.

- [ ] **Step 3: Implement the checker**

Assertions: root file ≤ 200 lines; these substrings present — `ntfy.sh/Freebuff-7OS-2805`,
`## User-facing links`, `deploy:prepare`, `verify:published`, `bun run verify:gates`, `plans/PLAN.md`;
each `docs/agents/*.md` path mentioned in the root file exists; `.github/copilot-instructions.md` ≤ 5
lines; no duplicate `## ` heading text; every ledger row with `verbatim: yes` has its sentence in its
destination. Print one line per failed assertion and exit 1.

- [ ] **Step 4: Run both modes**

Run: `node scripts/verify-agent-surface.mjs --self-test && node scripts/verify-agent-surface.mjs`
Expected: self-test PASS, real check exit 0.

---

### Task A8: Register the gate

**Files:**
- Modify: `package.json` (add `"verify:agent-surface": "node scripts/verify-agent-surface.mjs"`)
- Modify: `scripts/verify-all.mjs` (`FAST_GATES`, after `typecheck`)

- [ ] **Step 1: Register**

Add the script entry and one gate object `{ name: 'agent-surface', cmd: ['bun','run','verify:agent-surface'], timeoutMs: 10_000 }`.

- [ ] **Step 2: Prove it is wired, not just present**

Temporarily append 30 blank lines to a copy of `AGENTS.md` inside the script's self-test only — never to
the real file — and confirm the gate fails. Then confirm the real tree passes.

---

### Task A9: Verify the whole surface

**Files:**
- Modify: `plans/PLAN.md` (results block)

- [ ] **Step 1: Run the full suite**

Run: `bun run verify:gates > /tmp/gates-agent.log 2>&1; echo "exit: $?"; grep RESULT /tmp/gates-agent.log`
Expected: `exit: 0`, `RESULT: 18/18 units passed`, and the seconds still under 290.

- [ ] **Step 2: Measure the delta**

Run: `wc -l -c AGENTS.md`
Expected: ≤ 200 lines, and a byte count materially below the 15,142 baseline. Record both plus the gate
seconds in `plans/PLAN.md`.

- [ ] **Step 3: Report before Stage B**

Summarise: lines/bytes before and after, the gate count, the ledger totals (`verbatim: yes` rows all
verified), the two capabilities measured in A1, and anything deliberately not done. Stop and wait for
the user's go-ahead before Stage B.

---

## Stage B — Customizable OS (unchanged; ~85 effort days)

Source of truth: `docs/superpowers/plans/2026-11-14-fully-customizable-os-single-phase.md`. Stage A does
not modify it; it lowers the cost of every task in it and adds gate 18.

| Lane | Scope | Effort |
| --- | --- | --- |
| L0 | contract spine: Layout/Widget/Motion/Pack schemas, node ids, one persistence path, fixture corpus | 5 d |
| L1 | composition: document-driven home, rearrange, drops | 12 d |
| L2 | widget engine + Widget Atlas + data sources | 15 d |
| L3 | Studio: generated inspector, edit surface, saved looks | 14 d |
| L4 | motion: transitions, reduced-motion, perf budgets | 10 d |
| L5 | packs + editorial shell + export/import | 10 d |
| L6 | hardening: parity harness, legacy retirement, regressions | 8 d |
| L7 | device proof: 44px, fold, widget hosting, Flip 7 run | 6 d |

Trains: T1 document-driven home behind the flag → T2 rearrange + widget + transition → T3 asymmetric home
built in Studio → T4 plugin block + Archive pack → T5 export/import on a fresh profile → T6 full loop with
legacy retired. No lane merges with a red gate.

Stage B's first action is L0 Task 1 (schemas + node ids), not a UI change. Its exit checklist, cut list and
four open decisions are exactly as written in that document; nothing is renegotiated here.

---

## Approval gate

Stage A stops after A9 Step 3. Nothing in Stage B starts until the user answers two questions:

1. **Does the plan capture what you want?** In particular: is a root file at ≤ 200 lines with procedures in
   `docs/agents/` acceptable, or should procedures become account-level skills instead (portable across
   projects, but not versioned with this repo)?
2. **Which execution method?**
   - **Subagent-driven** — a fresh worker per task, a fresh reviewer between tasks, whole-branch review at
     the end. Best when the tasks' interfaces matter to each other; costs a context per task.
   - **Native** — one session executes A0–A9 in order, then one review of the whole diff. Cheapest and
     fastest; the plan above is written to survive it because every step carries its own check.

   Recommendation: **native for Stage A** (ten small, independently checked tasks in two files' worth of
   surface) and **subagent-driven for Stage B**, whose lanes share interfaces and run for weeks.

---

## What this plan does not do

- No deploy, publish, push, tag or PR.
- No rewrite of the app, its copy, or the customization design.
- No new dependencies and no new test framework.
- No changes under `android/`, `dist/`, `artifacts/` or `site.publish.json`.
- No re-litigation of the verified rule table. Stage A implements rules 1 (gate), 2 (≤200 lines),
  3 (procedures out of the always-on file), 4 (path scoping, conditional on A1) and 6 (one source of
  truth, pointers not copies); it preserves rule 5's command table verbatim; rule 9 is a habit, not a file
  change.
