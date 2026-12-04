#!/usr/bin/env bun
/**
 * Composite verification: every gate suite the project publishes, run together
 * in one invocation, with a real aggregate exit.
 *
 *   bun run verify:gates                        # tier: fast (budget 420 s)
 *   bun run verify:gates --tier=release         # APK + JVM + browser (420 s)
 *   bun run verify:gates --tier=faults          # 16-case fault proof (1800 s)
 *   bun run verify:gates --budget-ms=1000 --only=typecheck   # budget failure
 *
 * Tiers exist because the checks have different honest costs:
 *
 *   fast     the gate suites plus the native JVM tests, concurrent. Budget 420 s:
 *            the browser harness is the long pole and measured 238-242 s on an
 *            idle four-core host, so a 290 s budget with a 260 s gate timeout
 *            killed a green harness the moment a Gradle build shared the cores.
 *   release  the browser harness, then the release pipeline (`bun run release`:
 *            gates, APK, byte-identical rebuild, audits, JVM tests, publish).
 *            Sequential because the harness rewrites artifacts/evidence, which
 *            the pipeline's handoff step copies. Budget 420 s.
 *   faults   one real fault per release gate, each proven to block the
 *            canonical release, across 16 cases. Budget 1800 s.
 *
 * The fault tier shards itself. The suite runs a full `bun run release` per
 * case, so a single sequential pass is roughly eight minutes — longer than this
 * runner's five-minute wall clock. Each shard therefore runs in its own
 * temporary copy of the worktree (node_modules symlinked, build caches and the
 * published site left out) and three shards run at a time. The copies are what make concurrency
 * safe: every case mutates the tree it runs in, and two releases must never
 * share dist-native, a Gradle build directory or artifacts/. The aggregate
 * exit and per-case verdicts still come from this one command.
 *
 * Each gate runs as its own process with its own log; a gate passes only when
 * it exits 0 without a signal or timeout. A tier also owns a wall-clock budget:
 * overrunning it fails the run even if every gate passed, so a slow run can
 * never look like a green one.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { closeSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const LOGS = join(ROOT, 'artifacts', 'evidence')
mkdirSync(LOGS, { recursive: true })

const versionName = (() => {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8')).versionName ?? null
  } catch {
    return null
  }
})()
if (!versionName) {
  console.error('could not read versionName from version.json')
  process.exit(2)
}
const releaseJson = `artifacts/LumenOS-${versionName}.release.json`

/* Tie each record to the tree it actually covered. A green run over a dirty
 * worktree is a green run for a commit that does not exist yet, so the flag is
 * as important as the SHA. Captured once at start-up: the run itself writes
 * artifacts/evidence, which would otherwise make every run look dirty. */
const git = (() => {
  try {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()
    const changed = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean)
    return { commit, shortCommit: commit.slice(0, 7), dirty: changed.length > 0, changedFiles: changed.length }
  } catch {
    return { commit: null, shortCommit: null, dirty: null, changedFiles: null }
  }
})()

const FAST_GATES = [
  { name: 'agent-surface', cmd: ['bun', 'run', 'verify:agent-surface'], timeoutMs: 10_000 },
  { name: 'layout-contract', cmd: ['bun', 'run', 'verify:layout'], timeoutMs: 30_000 },
  { name: 'live-plan', cmd: ['bun', 'run', 'verify:plan'], timeoutMs: 15_000 },
  { name: 'cover-port', cmd: ['bun', 'run', 'verify:cover'], timeoutMs: 30_000 },
  { name: 'os-surface', cmd: ['bun', 'run', 'verify:os'], timeoutMs: 30_000 },
  { name: 'widget-contract', cmd: ['bun', 'run', 'verify:widgets'], timeoutMs: 30_000 },
  { name: 'plugin-host', cmd: ['bun', 'run', 'verify:plugins'], timeoutMs: 30_000 },
  { name: 'studio-registry', cmd: ['bun', 'run', 'verify:studio'], timeoutMs: 30_000 },
  { name: 'typecheck', cmd: ['bun', 'run', 'typecheck'], timeoutMs: 120_000 },
  { name: 'design-contract', cmd: ['bun', 'run', 'verify:design'], timeoutMs: 60_000 },
  { name: 'theme-contract', cmd: ['bun', 'run', 'verify:theme'], timeoutMs: 60_000 },
  { name: 'revamp-contract', cmd: ['bun', 'run', 'verify:revamp'], timeoutMs: 60_000 },
  { name: 'suggestions-contract', cmd: ['bun', 'run', 'verify:suggestions:static'], timeoutMs: 30_000 },
  { name: 'asset-shelf', cmd: ['bun', 'run', 'verify:assets'], timeoutMs: 60_000 },
  { name: 'capability-coverage', cmd: ['bun', 'run', 'verify:capabilities'], timeoutMs: 60_000 },
  { name: 'import-fixture', cmd: ['bun', 'run', 'verify:import'], timeoutMs: 60_000 },
  { name: 'platform-contract', cmd: ['bun', 'run', 'verify:platform'], timeoutMs: 60_000 },
  { name: 'native-jvm-tests', cmd: ['bun', 'run', 'verify:jvm'], timeoutMs: 150_000 },
  /* android-native is a separate Gradle project on JDK 21 / SDK 36.1, so it
     gets its own unit: a Kotlin or Compose break must fail here, not be found
     by whoever next opens that tree. */
  { name: 'native-android-build', cmd: ['bun', 'run', 'verify:android-native'], timeoutMs: 300_000 },
  { name: 'docs-metadata', cmd: ['node', 'scripts/verify-docs-metadata.mjs', '--release', releaseJson], timeoutMs: 60_000 },
  { name: 'site-budget', cmd: ['bun', 'run', 'verify:site-budget'], timeoutMs: 30_000 },
  { name: 'handoff-links', cmd: ['bun', 'run', 'verify:handoff-links'], timeoutMs: 15_000 },
  { name: 'handoff-install', cmd: ['bun', 'run', 'verify:handoff-install'], timeoutMs: 15_000 },
  { name: 'mockup-gate', cmd: ['node', 'scripts/verify-mockup.mjs'], timeoutMs: 90_000 },
  { name: 'pin-gate', cmd: ['node', 'scripts/verify-pin.mjs'], timeoutMs: 90_000 },
  { name: 'perf-budget', cmd: ['node', 'scripts/verify-perf.mjs'], timeoutMs: 30_000 },
  { name: 'shade-flick', cmd: ['node', 'scripts/verify-shade.mjs'], timeoutMs: 90_000 },
  /* The harness measured 238-242 s on this class of host (its own log ended
     `RESULT {"ok":true,…,"checks":517}` while a 260 s timeout killed it during a
     concurrent JVM build). 360 s is the timeout the release tier already uses for
     the same gate, above its measured cost, so a slow-but-honest run is not
     mistaken for a hang. */
  { name: 'browser-harness', cmd: ['bun', 'run', 'verify:browser'], timeoutMs: 360_000 },
]

/* Browser first: the harness deletes and rewrites artifacts/evidence, and the
   release pipeline's handoff step copies that directory. They must not overlap. */
const RELEASE_GATES = [
  /* The tier budget is 420 s and the harness measured 211-216 s on 4 cores and
     8; a 300 s gate timeout would kill a slower-but-in-budget run, so leave the
     remaining budget to the browser rather than to the timeout. */
  { name: 'browser-harness', cmd: ['bun', 'run', 'verify:browser'], timeoutMs: 360_000 },
  { name: 'release-pipeline', cmd: ['bun', 'run', 'release'], timeoutMs: 330_000 },
]

/* Cost-balanced shards: the seven cheap cases together, the four APK-build cases
   split in half, the three docs/rebuild cases split, and the browser case alone.
   Nothing is dropped; the union is all sixteen cases. */
const FAULT_SHARDS = [
  ['typecheck', 'capability-coverage', 'design-contract', 'platform-contract', 'import-fixture', 'surface-diagnostics-docs', 'native-jvm-tests'],
  ['manifest-home', 'signature'],
  ['bundle-parity', 'strings'],
  ['reproducible-build'],
  ['docs-metadata', 'site-budget'],
  ['handoff-bundle'],
  ['browser-harness'],
]
const FAULT_JOBS = 3

const TIERS = {
  fast: { budgetMs: 420_000, description: 'gate suites + JVM tests + browser harness', gates: FAST_GATES },
  release: { budgetMs: 420_000, sequence: true, description: 'browser harness, then the release pipeline (APK, JVM, audits, publish)', gates: RELEASE_GATES },
  faults: { budgetMs: 1_800_000, description: '16 fault-injection cases, sharded internally', shards: FAULT_SHARDS },
}

const args = process.argv.slice(2)
const tierName = args.find((arg) => arg.startsWith('--tier='))?.slice('--tier='.length) ?? 'fast'
const tier = TIERS[tierName]
if (!tier) {
  console.error(`unknown tier "${tierName}"; known tiers: ${Object.keys(TIERS).join(', ')}`)
  process.exit(2)
}

const budgetArg = args.find((arg) => arg.startsWith('--budget-ms='))
let budgetMs = tier.budgetMs
if (budgetArg) {
  const value = Number(budgetArg.slice('--budget-ms='.length))
  if (!Number.isInteger(value) || value <= 0) {
    console.error('--budget-ms needs a positive integer')
    process.exit(2)
  }
  budgetMs = value
}

const fmtBudget = (ms) => (ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(0)}s`)

const only = args
  .filter((arg) => arg.startsWith('--only='))
  .flatMap((arg) => arg.slice('--only='.length).split(','))
  .map((name) => name.trim())
  .filter(Boolean)
const passthrough = args.includes('--') ? args.slice(args.indexOf('--') + 1) : []

const t0 = performance.now()
const startedAt = new Date()
const label = startedAt.toISOString().replace(/[:.]/g, '-')

function finish({ name, status, code, signal, durationMs, log, detail, cases }) {
  return { name, status, code, signal, durationMs, log, detail, cases }
}

function spawnGate(gate, { cwd = ROOT, logName = gate.name, extra = [], timeoutMs = gate.timeoutMs } = {}) {
  const log = join(LOGS, `verify-all-${logName}.log`)
  const fd = openSync(log, 'w')
  const begin = performance.now()
  return new Promise((resolveGate) => {
    let settled = false
    const child = spawn(gate.cmd[0], [...gate.cmd.slice(1), ...extra], {
      cwd,
      stdio: ['ignore', fd, fd],
      env: { ...process.env, FORCE_COLOR: '0' },
    })
    const done = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      closeSync(fd)
      resolveGate(finish({ name: gate.name, ...result, durationMs: Math.round(performance.now() - begin), log }))
    }
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      done({ status: 'timeout', code: null, signal: 'SIGKILL', detail: `timed out after ${Math.round(timeoutMs / 1000)}s` })
    }, timeoutMs)
    child.on('error', (error) => done({ status: 'error', code: null, signal: null, detail: `could not start (${error.message})` }))
    child.on('exit', (code, signal) => {
      if (signal) done({ status: 'signal', code, signal, detail: `killed by ${signal}` })
      else done({ status: code === 0 ? 'pass' : 'fail', code, signal, detail: `exit ${code}` })
    })
  })
}

/* ---------------------------------------------------------------- */
/*  Fault tier: one isolated copy per shard, three shards at a time  */
/* ---------------------------------------------------------------- */

/* Copy everything the release pipeline reads, so a shard starts from the same
   tree as the real run; only node_modules (symlinked), VCS state, the publish
   output and build caches are left out. */
const COPY_EXCLUDES = [
  'node_modules',
  '.git',
  'site',
  'android/app/build',
  'android/.gradle',
  'android-native/app/build',
  'android-native/.gradle',
  'android-native/build',
  '.gradle',
]

function makeCopy() {
  const dest = mkdtempSync(join(tmpdir(), 'lumen-fault-'))
  const result = spawnSync('rsync', ['-a', ...COPY_EXCLUDES.flatMap((entry) => ['--exclude', entry]), `${ROOT}/`, `${dest}/`], {
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  if (result.status !== 0) {
    rmSync(dest, { recursive: true, force: true })
    throw new Error(`could not copy the worktree for a fault shard: ${String(result.stderr).trim()}`)
  }
  spawnSync('ln', ['-s', join(ROOT, 'node_modules'), join(dest, 'node_modules')])
  return dest
}

async function runFaultShard(cases, index) {
  let dest = null
  try {
    dest = makeCopy()
  } catch (error) {
    return finish({ name: `faults/${cases.join('+')}`, status: 'error', code: null, signal: null, durationMs: 0, log: '', detail: String(error.message), cases })
  }
  const gate = { name: `faults-${index}`, cmd: ['bash', 'scripts/verify-release-gates.sh'], timeoutMs: 600_000 }
  const result = await spawnGate(gate, {
    cwd: dest,
    logName: `faults-shard-${index}`,
    extra: cases,
    timeoutMs: 600_000,
  })
  rmSync(dest, { recursive: true, force: true })
  return finish({ ...result, name: `faults/${cases.join('+')}`, cases })
}

async function runSharded(cases, jobs) {
  const results = []
  let next = 0
  const workers = Array.from({ length: Math.min(jobs, FAULT_SHARDS.length) }, async () => {
    while (next < cases.length) {
      const index = next
      next += 1
      results[index] = await runFaultShard(cases[index], index)
    }
  })
  await Promise.all(workers)
  return results
}

/* ---------------------------------------------------------------- */

console.log(`tier: ${tierName} (${tier.description}); budget ${fmtBudget(budgetMs)}`)

let results
if (tierName === 'faults') {
  const selected = passthrough.length ? [passthrough] : tier.shards
  results = await runSharded(selected, FAULT_JOBS)
} else {
  const selected = only.length ? tier.gates.filter((gate) => only.includes(gate.name)) : tier.gates
  if (!selected.length) {
    console.error(`no gate in tier "${tierName}" matched ${JSON.stringify(only)}; known gates: ${tier.gates.map((gate) => gate.name).join(', ')}`)
    process.exit(2)
  }
  if (tier.sequence) {
    results = []
    for (const gate of selected) results.push(await spawnGate(gate, { extra: passthrough }))
  } else {
    results = await Promise.all(selected.map((gate) => spawnGate(gate, { extra: passthrough })))
  }
}

const elapsedMs = performance.now() - t0
let failed = 0
for (const result of results) {
  const seconds = (result.durationMs / 1000).toFixed(1)
  const unitLabel = result.cases ? `${result.name} (${result.cases.length} cases)` : result.name
  if (result.status === 'pass') {
    console.log(`PASS ${unitLabel.padEnd(58)} ${seconds}s`)
    continue
  }
  failed += 1
  console.log(`FAIL ${unitLabel.padEnd(58)} ${seconds}s ${result.detail ?? result.status}`)
  if (result.log) {
    const tail = readFileSync(result.log, 'utf8').trimEnd().split('\n').slice(-10)
    for (const line of tail) console.log(`     ${line}`)
  }
}

const overBudget = elapsedMs > budgetMs
if (overBudget) {
  console.log(`FAIL budget ${(elapsedMs / 1000).toFixed(1)}s exceeds the ${fmtBudget(budgetMs)} budget for tier ${tierName}`)
  failed += 1
}

const report = {
  startedAt: startedAt.toISOString(),
  finishedAt: new Date().toISOString(),
  tier: tierName,
  budgetMs,
  elapsedMs: Math.round(elapsedMs),
  version: versionName,
  git,
  failed,
  results: results.map(({ log, ...rest }) => ({ ...rest, log: log ? log.replace(`${ROOT}/`, '') : null })),
}
writeFileSync(join(LOGS, `verify-all-${label}.json`), `${JSON.stringify(report, null, 2)}\n`)

if (failed) {
  const gateFailures = results.filter((result) => result.status !== 'pass')
  if (!gateFailures.length && overBudget) {
    console.error(`\nRESULT: all ${results.length} units passed, but the run exceeded its ${fmtBudget(budgetMs)} budget (${(elapsedMs / 1000).toFixed(1)}s)`)
  } else {
    console.error(`\nRESULT: ${results.length - gateFailures.length}/${results.length} units passed; failed: ${gateFailures.map((result) => result.name).join(', ')}`)
  }
  console.error('logs: artifacts/evidence/verify-all-*.log')
  process.exit(1)
}

console.log(`\nRESULT: ${results.length}/${results.length} units passed in ${(elapsedMs / 1000).toFixed(1)}s (budget ${(budgetMs / 1000).toFixed(0)}s)`)
