#!/usr/bin/env node
/**
 * Gate: the always-on instruction surface stays small and lossless.
 *
 * The root AGENTS.md is loaded into every session, so its size is a per-task
 * tax and its platform rules are load-bearing. This gate fails when the file
 * grows past the documented target, loses a required rule, links to a missing
 * procedure document, repeats a heading, or when the cross-agent pointer file
 * starts carrying rule text of its own.
 *
 *   node scripts/verify-agent-surface.mjs             # check this repo
 *   node scripts/verify-agent-surface.mjs --self-test # prove the gate can fail
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MAX_LINES = 200
const REQUIRED = [
  'ntfy.sh/Freebuff-7OS-2805',
  '## User-facing links',
  '## Completion notification',
  '## Publishing',
  'deploy:prepare',
  'verify:published',
  'bun run verify:gates',
  'bun.lock',
  'plans/PLAN.md',
]

export function audit(root = ROOT) {
  const failures = []
  const file = join(root, 'AGENTS.md')
  if (!existsSync(file)) return ['AGENTS.md is missing']
  const text = readFileSync(file, 'utf8')
  const lines = text.split('\n').length

  if (lines > MAX_LINES) {
    failures.push(`AGENTS.md is ${lines} lines, over the ${MAX_LINES}-line target`)
  }
  for (const needle of REQUIRED) {
    if (!text.includes(needle)) failures.push(`AGENTS.md no longer contains ${JSON.stringify(needle)}`)
  }

  const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())
  const seen = new Set()
  for (const heading of headings) {
    if (seen.has(heading)) failures.push(`AGENTS.md repeats the heading ${JSON.stringify(heading)}`)
    seen.add(heading)
  }

  const refs = [...new Set([...text.matchAll(/docs\/agents\/[A-Za-z0-9._-]+\.md/g)].map((m) => m[0]))]
  for (const ref of refs) {
    if (!existsSync(join(root, ref))) failures.push(`AGENTS.md points at ${ref}, which does not exist`)
  }

  const pointer = join(root, '.github', 'copilot-instructions.md')
  if (!existsSync(pointer)) {
    failures.push('.github/copilot-instructions.md is missing')
  } else {
    const pointerLines = readFileSync(pointer, 'utf8').split('\n').filter((line) => line.trim()).length
    if (pointerLines > 5) {
      failures.push(`.github/copilot-instructions.md is ${pointerLines} non-empty lines; it must only point at AGENTS.md`)
    }
  }

  const agentsDir = join(root, 'docs', 'agents')
  const ledger = join(agentsDir, 'LEDGER.md')
  if (!existsSync(ledger)) {
    failures.push('docs/agents/LEDGER.md is missing')
  } else {
    const ledgerText = readFileSync(ledger, 'utf8')
    if (existsSync(agentsDir)) {
      for (const name of readdirSync(agentsDir).filter((n) => n.endsWith('.md') && n !== 'LEDGER.md')) {
        if (!ledgerText.includes(`docs/agents/${name}`)) {
          failures.push(`docs/agents/${name} has no loss-ledger row`)
        }
      }
    }
  }

  return failures
}

function selfTest() {
  const dir = mkdtempSync(join(tmpdir(), 'agent-surface-'))
  try {
    const bloated = Array.from({ length: 240 }, (_, i) => `line ${i + 1}`).join('\n')
    writeFileSync(join(dir, 'AGENTS.md'), bloated)
    const failures = audit(dir)
    const named = failures.filter((f) => f.includes('240 lines') || f.includes('ntfy.sh/Freebuff-7OS-2805'))
    const ok = failures.length >= 2 && named.length === 2
    console.log(`${ok ? 'PASS' : 'FAIL'} self-test: ${failures.length} failures detected`)
    for (const failure of failures) console.log(`  - ${failure}`)
    return ok ? 0 : 1
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

if (process.argv.includes('--self-test')) {
  process.exit(selfTest())
} else {
  const failures = audit()
  if (failures.length === 0) {
    const lines = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8').split('\n').length
    console.log(`agent-surface: OK (${lines} lines, ${REQUIRED.length} required strings present)`)
    process.exit(0)
  }
  console.error('agent-surface: FAIL')
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}
