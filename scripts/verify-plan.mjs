#!/usr/bin/env bun
/**
 * The live-plan gate.
 *
 * `AGENTS.md` says the first action of a task is `plans/PLAN.md`, and that a requirement may only be postponed
 * with the user's own words approving it. That was prose with nothing checking it, so a slice could be shipped
 * and called progress. This gate makes the shape of an honest plan the only shape that passes:
 *
 *   - a `# Task:` line and a `Request:` line quoting the request;
 *   - a requirements table with a `Delivery` cell and an `Evidence` cell;
 *   - every row `this task`, `failed`, or `later — "<the user's words>"`, never a bare `later`;
 *   - every `this task` or `failed` row carrying a real evidence pointer, not `todo`;
 *   - a plan that is not older than the newest committed change to `src/` or `scripts/`.
 *
 * `failed` exists because a row can be attempted and not delivered through no fault of the request. Without it
 * the only passing way to record a failure was to write `this task` and let the words carry the contradiction.
 *
 * It cannot tell whether the plan is honest. It can stop the plan from being silently narrower than the request.
 *
 * The table is parsed here and nowhere else: `notify:done` imports `readPlan` and `outstandingRows` to decide
 * whether anything is still outstanding. Two parsers would drift about what a row says, and the drift would surface
 * as a completion notification for work that is not finished.
 *
 *   bun run verify:plan
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PLAN = join(ROOT, 'plans', 'PLAN.md')

/** Split one pipe row into trimmed cells; `\|` escapes a literal pipe inside a cell. */
const cells = (line) =>
  line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim())

/** The plan's requirements table, parsed once. Pure: no filesystem, no gate, no exit. */
export function readPlan(text) {
  const at = text.search(/^##\s+Requirements\b/m)
  const section = at === -1 ? '' : text.slice(at)
  const tableEnd = section.search(/^##\s+/m) > -1 ? section.slice(1).search(/^##\s+/m) + 1 : section.length
  const tableLines = section
    .slice(0, tableEnd)
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'))

  const header = tableLines.length ? cells(tableLines[0]) : []
  const rows = tableLines
    .slice(2)
    .map(cells)
    .filter((row) => row.length > 2 && row.some((cell) => cell.length > 0))

  return {
    task: /^#\s*Task:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? '',
    request: /^Request:\s*"(.+)"\s*$/m.exec(text)?.[1]?.trim() ?? '',
    rows,
    deliveryAt: header.findIndex((cell) => /^delivery$/i.test(cell)),
    evidenceAt: header.findIndex((cell) => /^evidence$/i.test(cell)),
  }
}

/** Delivery cells that are not `this task`, one readable line each. Empty means nothing is outstanding. */
export function outstandingRows(plan) {
  if (plan.deliveryAt === -1) return ['the plan table has no Delivery column']
  return plan.rows
    .filter((row) => (row[plan.deliveryAt] ?? '').trim() !== 'this task')
    .map((row) => `row ${row[0] || '?'}: delivery is ${(row[plan.deliveryAt] ?? '').trim() || 'empty'}`)
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))

if (invokedDirectly) {
  const checks = []
  const failures = []
  const check = (ok, message) => {
    checks.push(message)
    if (!ok) failures.push(message)
  }

  const git = (...args) => {
    try {
      return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
    } catch {
      return ''
    }
  }

  check(existsSync(PLAN), 'plans/PLAN.md exists')
  const text = existsSync(PLAN) ? readFileSync(PLAN, 'utf8') : ''
  const plan = readPlan(text)

  /* The task line and the request quote: a plan written for another task fails both. */
  check(plan.task.length > 2, 'the plan names its task (`# Task: …`)')
  check(plan.request.length >= 20, 'the plan quotes the request it answers (`Request: "…"`)')

  /* The table. A row is a line of pipe-separated cells; a cell may hold backticks but not a bare pipe. */
  check(
    plan.deliveryAt > -1 && plan.evidenceAt > -1,
    'the requirements table has a `Delivery` and an `Evidence` column',
  )
  check(plan.rows.length > 0, 'the requirements table has at least one row')

  const placeholder = /^(|todo|tbd|\.\.\.|…|-|—)$/i
  const approved = /^later\s+[—-]\s+"(.{8,})"$/
  plan.rows.forEach((row, index) => {
    const id = row[0] || String(index + 1)
    const delivery = (row[plan.deliveryAt] ?? '').trim()
    const evidence = (row[plan.evidenceAt] ?? '').trim()
    const past = approved.exec(delivery)
    const ok = delivery === 'this task' || delivery === 'failed' || (past && past[1].trim().length >= 8)
    check(ok, `row ${id}: delivery is \`this task\`, \`failed\`, or \`later — "<the user's words>"\``)
    if (delivery !== 'this task' && delivery !== 'failed') return
    check(!placeholder.test(evidence), `row ${id}: a \`this task\` row names its evidence, not \`todo\``)
    check(/`|artifacts\//.test(evidence), `row ${id}: evidence names a command or a screenshot path`)
  })

  /* Not older than the newest committed change to the code it plans: a plan that predates the code it describes
     is how an earlier task started. An uncommitted edit to the plan counts as fresh — that is a plan being written. */
  const planDirty = git('status', '--porcelain', 'plans/PLAN.md').length > 0
  const planCommit = Number(git('log', '-1', '--format=%ct', '--', 'plans/PLAN.md') || 0)
  const codeCommit = Math.max(
    Number(git('log', '-1', '--format=%ct', '--', 'src') || 0),
    Number(git('log', '-1', '--format=%ct', '--', 'scripts') || 0),
  )
  check(planDirty || planCommit >= codeCommit, 'the plan is not older than the code it plans')

  if (failures.length) {
    for (const failure of failures) console.error(`  ✗ ${failure}`)
    console.error(`FAIL: verify:plan — ${failures.length} of ${checks.length} checks`)
    process.exit(1)
  }
  console.log(
    `OK: ${checks.length} checks — the live plan names its task, quotes its request, and leaves no requirement unapproved or unevidenced`,
  )
}
