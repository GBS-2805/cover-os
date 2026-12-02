#!/usr/bin/env node
/**
 * Gate: the handoff bundle fits the Freebuff Sites upload allowance.
 *
 * Sites accepts at most 10 MiB and 1,000 assets per deployment. The release
 * checks the staged site/ before Publish, so an over-budget bundle can never
 * replace the live one. The same command can check the published site/ later:
 *
 *   node scripts/verify-site-budget.mjs [site-directory]
 *
 * Exit 0 when the directory is within both limits, 1 with the measured values
 * otherwise.
 */
import { readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const HOST_LIMIT_BYTES = 10 * 1024 * 1024
const HOST_LIMIT_FILES = 1_000
/* A bundle that lands on the exact limit publishes once and breaks the next release, so a
   bundle is only ready when this much of the allowance is still free for the next APK or asset. */
const MIN_FREE_BYTES = 256 * 1024

const arg = process.argv[2] ?? 'site'
const target = resolve(arg)
const label = process.argv[2] ?? 'site/'

let bytes = 0
let files = 0
const problems = []

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(path)
    } else if (entry.isFile()) {
      bytes += statSync(path).size
      files += 1
    } else {
      problems.push(`unsupported non-file entry: ${path}`)
    }
  }
}

try {
  walk(target)
} catch (error) {
  console.error(`site asset budget: cannot read ${target}: ${error.message}`)
  process.exit(1)
}

if (bytes > HOST_LIMIT_BYTES) {
  problems.push(
    `${bytes.toLocaleString('en-US')} bytes is over the ${HOST_LIMIT_BYTES.toLocaleString('en-US')}-byte (10 MiB) hosting limit`,
  )
} else if (HOST_LIMIT_BYTES - bytes < MIN_FREE_BYTES) {
  problems.push(
    `${bytes.toLocaleString('en-US')} bytes leaves ${(HOST_LIMIT_BYTES - bytes).toLocaleString('en-US')} bytes free, ` +
      `under the ${MIN_FREE_BYTES.toLocaleString('en-US')}-byte (256 KiB) margin this gate requires so the next release still fits`,
  )
}
if (files > HOST_LIMIT_FILES) {
  problems.push(
    `${files.toLocaleString('en-US')} files is over the ${HOST_LIMIT_FILES.toLocaleString('en-US')}-asset hosting limit`,
  )
}

if (problems.length > 0) {
  console.error('site asset budget exceeded:')
  for (const problem of problems) console.error(`  ✗ ${problem}`)
  process.exit(1)
}

console.log(
  `OK: ${label} fits the hosting allowance (${files.toLocaleString('en-US')} files, ` +
    `${bytes.toLocaleString('en-US')} bytes; limit ${HOST_LIMIT_BYTES.toLocaleString('en-US')} bytes / ` +
    `${HOST_LIMIT_FILES.toLocaleString('en-US')} files; ` +
    `${(HOST_LIMIT_BYTES - bytes).toLocaleString('en-US')} bytes free, margin ${MIN_FREE_BYTES.toLocaleString('en-US')})`,
)
