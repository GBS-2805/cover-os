#!/usr/bin/env node
/**
 * Performance budget gate for the mockup.
 *
 * Reads the measured run (`perf-report.json`) and the budgets
 * (`perf-budget.json`) and fails when any measurement is over budget. The
 * report is produced by a browser run, so this gate is the part that can run
 * anywhere — including in CI, where no browser may be available.
 *
 *   node scripts/verify-perf.mjs            # check the recorded run
 *   node scripts/verify-perf.mjs --self-test # prove it fails on a slow run
 *
 * `--self-test` writes a deliberately slow copy of the report, requires the
 * check to fail on it, restores the file and requires the check to pass again.
 * A budget gate nobody has seen fail is not a gate.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'mockups/studio-revamp')
const budgetPath = join(source, 'perf-budget.json')
const reportPath = join(source, 'perf-report.json')

const budget = JSON.parse(readFileSync(budgetPath, 'utf8')).budget

function inspect(report) {
  const problems = []
  if (report.pass !== true) problems.push('the recorded run is marked as failing')
  if (!Array.isArray(report.runs) || report.runs.length < 3) problems.push('fewer than three runs recorded')
  const median = report.median ?? {}
  if (typeof median.lcpMs !== 'number') problems.push('no LCP number was recorded')

  const lcpBudget = budget.lcpMs
  for (const [index, run] of (report.runs ?? []).entries()) {
    if (typeof run.lcpMs === 'number' && run.lcpMs > lcpBudget) {
      problems.push(`run ${index + 1}: LCP ${run.lcpMs} ms exceeds ${lcpBudget} ms`)
    }
    if (typeof run.cls === 'number' && run.cls > budget.cls) {
      problems.push(`run ${index + 1}: CLS ${run.cls} exceeds ${budget.cls}`)
    }
    if (typeof run.domContentLoadedMs === 'number' && run.domContentLoadedMs > budget.domContentLoadedMs) {
      problems.push(`run ${index + 1}: DOMContentLoaded ${run.domContentLoadedMs} ms exceeds ${budget.domContentLoadedMs} ms`)
    }
    if (typeof run.loadMs === 'number' && run.loadMs > budget.loadMs) {
      problems.push(`run ${index + 1}: load ${run.loadMs} ms exceeds ${budget.loadMs} ms`)
    }
    if (typeof run.transferKB === 'number' && run.transferKB > budget.transferKB) {
      problems.push(`run ${index + 1}: ${run.transferKB} KB exceeds ${budget.transferKB} KB`)
    }
  }
  if (typeof median.transferKB === 'number' && median.transferKB > budget.transferKB) {
    problems.push(`median transfer ${median.transferKB} KB exceeds ${budget.transferKB} KB`)
  }
  if (typeof report.inpMs === 'number' && report.inpMs > budget.inpMs) {
    problems.push(`INP ${report.inpMs} ms exceeds ${budget.inpMs} ms`)
  }
  return problems
}

function check(report) {
  const problems = inspect(report)
  if (!problems.length) return true
  for (const problem of problems) console.log(`FAIL  ${problem}`)
  return false
}

const original = readFileSync(reportPath, 'utf8')

if (process.argv.includes('--self-test')) {
  const slow = JSON.parse(original)
  slow.runs = slow.runs.map((run) => ({ ...run, lcpMs: 4200 }))
  slow.median = { ...slow.median, lcpMs: 4200 }
  writeFileSync(reportPath, `${JSON.stringify(slow, null, 2)}\n`)
  const failedOnSlow = !check(JSON.parse(readFileSync(reportPath, 'utf8')))
  writeFileSync(reportPath, original)
  const passedOnGood = check(JSON.parse(readFileSync(reportPath, 'utf8')))
  console.log(failedOnSlow ? 'PASS  the gate rejects a 4200 ms LCP' : 'FAIL  the gate accepted a 4200 ms LCP')
  console.log(passedOnGood ? 'PASS  the gate accepts the recorded run' : 'FAIL  the gate rejected the restored run')
  process.exit(failedOnSlow && passedOnGood ? 0 : 1)
}

const report = JSON.parse(original)
const ok = check(report)
console.log(
  ok
    ? `PASS  LCP ${report.runs.map((run) => run.lcpMs).join('/')} ms · CLS ${report.median.cls} · ${report.median.transferKB} KB (budgets ${budget.lcpMs} ms / ${budget.cls} / ${budget.transferKB} KB)`
    : 'FAIL  the recorded run is over budget',
)
process.exit(ok ? 0 : 1)
