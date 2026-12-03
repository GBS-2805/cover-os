#!/usr/bin/env node
/**
 * Keep the mockup in step with the app's version.
 *
 * `version.json` at the root is the only version source. The mockup carries its
 * own copy for its deploy record and its gate pins the expected release so a
 * hand-edited bump cannot slip through. `release.sh` runs this script before
 * the first gate, so cutting a release can never leave `mockup-gate` asking for
 * the version it just replaced.
 *
 * Two files are written, both from `version.json`:
 *   - mockups/studio-revamp/version.json
 *   - the CANONICAL_VERSION line in scripts/verify-mockup.mjs
 *
 * Running it twice is a no-op; it exits non-zero if either target lost the
 * shape it rewrites, rather than quietly syncing nothing.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourceVersion = join(root, 'mockups/studio-revamp/version.json')
const gate = join(root, 'scripts/verify-mockup.mjs')

const version = JSON.parse(readFileSync(join(root, 'version.json'), 'utf8'))
const versionName = String(version.versionName ?? '')
const versionCode = Number(version.versionCode)

if (!/^\d+\.\d+\.\d+$/.test(versionName)) {
  console.error(`sync-mockup-version: version.json has no usable versionName (${JSON.stringify(version.versionName)})`)
  process.exit(1)
}
if (!Number.isInteger(versionCode) || versionCode <= 0) {
  console.error(`sync-mockup-version: version.json has no usable versionCode (${JSON.stringify(version.versionCode)})`)
  process.exit(1)
}

const changed = []

const wanted = `${JSON.stringify({ versionName, versionCode }, null, 2)}\n`
const current = readFileSync(sourceVersion, 'utf8')
if (current !== wanted) {
  writeFileSync(sourceVersion, wanted)
  changed.push(relative(root, sourceVersion))
}

const pin = /^const CANONICAL_VERSION = \{ versionName: '[^']*', versionCode: \d+ \}$/m
const gateText = readFileSync(gate, 'utf8')
if (!pin.test(gateText)) {
  console.error(
    `sync-mockup-version: ${relative(root, gate)} has no "const CANONICAL_VERSION = { versionName: '…', versionCode: … }" line to rewrite`,
  )
  process.exit(1)
}
const rewritten = gateText.replace(pin, `const CANONICAL_VERSION = { versionName: '${versionName}', versionCode: ${versionCode} }`)
if (rewritten !== gateText) {
  writeFileSync(gate, rewritten)
  changed.push(relative(root, gate))
}

const status = changed.length ? `wrote ${changed.join(', ')}` : 'both targets already in step'
console.log(`mockup version ${versionName} (${versionCode}): ${status}`)
