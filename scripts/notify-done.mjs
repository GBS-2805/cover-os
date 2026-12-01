#!/usr/bin/env bun
/**
 * notify-done — the only way to send the completion notification.
 *
 * The order "verify, then notify" slipped twice: the notification was written while a check was outstanding, and
 * once while the check it claimed had been refused. Prose in AGENTS.md did not stop that, so the rule lives in a
 * command that refuses.
 *
 * Refuses to send when:
 *   1. `bun run verify:plan` exits non-zero;
 *   2. `plans/PLAN.md` holds a row whose Delivery is not `this task`, read with `readPlan` from the gate itself so
 *      the two can never disagree about what a row says;
 *   3. a path outside `artifacts/evidence/` is modified, staged, untracked or renamed;
 *   4. `--readback "<what>"` is absent or shorter than a phrase;
 *   5. the body does not start with `Done:` and read as one line.
 *
 * Why `artifacts/evidence/` is exempt: the browser harness and the all-gates runner rewrite it on every pass, so
 * without the exemption a passing gate guaranteed a dirty tree and the notification was unreachable exactly when
 * every check had just succeeded.
 *
 * The status is read with `-z` and `--untracked-files=all`, for two reasons the line format gets wrong:
 *   - a rename is `R  new-path\0old-path\0`, so both sides are collected and BOTH must sit under the exempt
 *     directory. Line parsing reads `old -> new` as one string, which files `artifacts/evidence/x.png -> src/x.png`
 *     under the exemption and hides a real change to `src/`;
 *   - `-z` prints paths raw, so a path containing spaces, quotes or non-ASCII is compared as it is rather than as
 *     a C-quoted string with escapes in it.
 *
 * What it cannot check: whether the read-back actually happened. `--readback` records the claim and prints it on
 * every refusal, so a wrong claim is visible in the log rather than buried in a chat message. Passing it is the
 * operator's assertion; the three checks above are the machine's.
 *
 * Usage:
 *   bun run notify:done --readback "documentation read back: examples, rebuttal table, when-not-to present" \
 *     "Done: documentation restored its examples and rebuttals"
 *   bun run notify:done --check --readback "…" "Done: …"    # every check, sends nothing, exits 0 or 2
 *
 * Exit codes: 0 sent (or, with `--check`, would send), 2 refused (nothing sent), 3 the send itself failed.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { outstandingRows, readPlan } from './verify-plan.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ENDPOINT = 'https://ntfy.sh/Freebuff-7OS-2805'
const PLAN = join(ROOT, 'plans', 'PLAN.md')

/** Rewritten by every browser and all-gates run: regenerable output, not work in progress. */
const GENERATED = 'artifacts/evidence/'
const exempt = (path) => path === GENERATED.slice(0, -1) || path.startsWith(GENERATED)

const argv = process.argv.slice(2)
let readback = ''
let dryRun = false
const rest = []
for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i]
  if (arg === '--readback') {
    readback = argv[i + 1] ?? ''
    i += 1
  } else if (arg.startsWith('--readback=')) {
    readback = arg.slice('--readback='.length)
  } else if (arg === '--check') {
    dryRun = true
  } else {
    rest.push(arg)
  }
}
const body = rest.join(' ').replace(/\s+/g, ' ').trim()

function refuse(reason, detail = '') {
  process.stderr.write(`notify-done: refused — ${reason}\n`)
  if (readback.trim()) process.stderr.write(`notify-done: read-back claimed: ${readback.trim()}\n`)
  if (detail.trim()) process.stderr.write(`${detail.trim().split('\n').map((line) => `  ${line}`).join('\n')}\n`)
  process.stderr.write('notify-done: nothing was sent.\n')
  process.exit(2)
}

function run(command, args) {
  return spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', env: process.env })
}

/** Every path `git status --porcelain=v1 -z` reports, with both sides of a rename or copy. */
function changedPaths(porcelainZ) {
  const entries = porcelainZ.split('\0')
  const paths = []
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i]
    if (entry.length < 4) continue
    paths.push(entry.slice(3))
    if (/[RC]/.test(entry.slice(0, 2)) && entries[i + 1]) {
      paths.push(entries[i + 1])
      i += 1
    }
  }
  return paths
}

if (!/^Done:\s+\S/.test(body)) refuse('the body must be one line starting `Done: `', body)
if (body.length > 400) refuse('the body is too long for a notification', `${body.length} characters`)
if (readback.trim().length < 12) {
  refuse(
    '`--readback "<what you read back and it matched>"` is missing or too short',
    'Pass it only after the stored copy of what you changed has been read back.',
  )
}

const gate = run('bun', ['run', 'verify:plan'])
if (gate.status !== 0) refuse('`bun run verify:plan` failed', `${gate.stdout ?? ''}${gate.stderr ?? ''}`)

let plan = ''
try {
  plan = readFileSync(PLAN, 'utf8')
} catch {
  refuse('`plans/PLAN.md` could not be read', PLAN)
}
const outstanding = outstandingRows(readPlan(plan))
if (outstanding.length) refuse('the plan still has work outstanding', outstanding.join('\n'))

const status = run('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'])
if (status.status !== 0) refuse('`git status` failed', `${status.stdout ?? ''}${status.stderr ?? ''}`)
const paths = changedPaths(status.stdout ?? '')
const substance = [...new Set(paths.filter((path) => !exempt(path)))]
if (substance.length) refuse('the working tree has uncommitted work; commit first', substance.join('\n'))
const generated = paths.length - paths.filter((path) => !exempt(path)).length

if (dryRun) {
  process.stdout.write(`notify-done: checks passed — would send: ${body}\n`)
  if (generated) process.stdout.write(`notify-done: ignored ${generated} regenerated evidence path(s)\n`)
  process.stdout.write('notify-done: --check, so nothing was sent.\n')
  process.exit(0)
}

const response = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { Title: 'Freebuff', Tags: 'white_check_mark' },
  body,
})
const text = await response.text()
if (!response.ok) {
  process.stderr.write(`notify-done: the send failed with HTTP ${response.status}\n${text}\n`)
  process.exit(3)
}

process.stdout.write(`notify-done: sent — ${body}\n`)
if (generated) process.stdout.write(`notify-done: ignored ${generated} regenerated evidence path(s)\n`)
process.stdout.write(`notify-done: read-back recorded — ${readback.trim()}\n`)
