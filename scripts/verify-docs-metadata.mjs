#!/usr/bin/env node
/**
 * Gate: the README and the handoff page describe the build that is on disk.
 *
 * Every fact a reader relies on before installing the APK — version, size,
 * digest, signing-key digest, bundled-JS digest, home activity and the gates
 * that ran — must equal artifacts/LumenOS-<version>.release.json. Any 64-hex
 * literal in the docs must be one of the three current hashes, so a stale
 * digest cannot survive even in prose that is not parsed structurally.
 *
 * Exit 0 when the docs match, 1 with one line per drift otherwise.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}

const errors = []
const check = (condition, message) => {
  if (!condition) errors.push(message)
}
const read = (path) => readFileSync(path, 'utf8')
const hexes = (text) => new Set(text.match(/\b[0-9a-f]{64}\b/g) ?? [])
const squeeze = (text) => text.replace(/\s+/g, ' ').replace(/>\s+</g, '><')

function formattedBytes(bytes) {
  return bytes.toLocaleString('en-US')
}

// Read the record first so a malformed file fails loudly instead of checking prose.
const releaseArg = option('release')
const releasePath = releaseArg
  ? resolve(releaseArg)
  : resolve(ROOT, 'artifacts', `LumenOS-${option('version', '')}.release.json`)
const meta = JSON.parse(readFileSync(releasePath, 'utf8'))
const readmePath = resolve(option('readme', join(ROOT, 'README.md')))
const handoffPath = resolve(option('handoff', join(ROOT, 'handoff/index.html')))

const expected = {
  name: `LumenOS-${meta.version}.apk`,
  bytes: formattedBytes(Number(meta.bytes)),
  sha: meta.sha256,
  signer: meta.signerSha256,
  bundledJs: meta.bundledJsSha256,
  versionLine: `${meta.version} (versionCode ${meta.versionCode})`,
}

check(/^[0-9a-f]{64}$/.test(expected.sha), `release.json sha256 is not a 64-hex digest: ${expected.sha}`)
check(/^[0-9a-f]{64}$/.test(expected.signer), 'release.json signerSha256 is not a 64-hex digest')
check(/^[0-9a-f]{64}$/.test(expected.bundledJs), 'release.json bundledJsSha256 is not a 64-hex digest')
check(meta.name === expected.name, `release.json name ${meta.name} does not match ${expected.name}`)
check(Array.isArray(meta.gates) && meta.gates.length > 0, 'release.json lists no gates')

const allowlist = new Set([expected.sha, expected.signer, expected.bundledJs])
allowlist.delete(undefined)

const readme = read(readmePath)
check(readme.includes(expected.name), `README does not name ${expected.name}`)
check(readme.includes(`${expected.bytes} bytes`), `README does not state the APK size (${expected.bytes} bytes)`)
check(
  readme.includes(`currently \`${expected.sha}\``),
  `README's "currently" digest is not ${expected.sha}`,
)
for (const found of hexes(readme)) {
  check(allowlist.has(found), `README contains a stale hash that is not this build's APK, signer or bundled JS: ${found}`)
}

const handoff = read(handoffPath)
const flat = squeeze(handoff)
const facts = [
  [`<dt>SHA-256</dt><dd><code>${expected.sha}</code></dd>`, 'handoff SHA-256'],
  [`<dt>Size</dt><dd>${expected.bytes} bytes</dd>`, 'handoff size'],
  [`<dt>Version</dt><dd>${expected.versionLine}</dd>`, 'handoff version'],
  [`<dt>Signing key SHA-256</dt><dd><code>${expected.signer}</code></dd>`, 'handoff signing-key digest'],
  [`<dt>Bundled JS SHA-256</dt><dd><code>${expected.bundledJs}</code></dd>`, 'handoff bundled-JS digest'],
  [`<dt>Home activity</dt><dd><code>${meta.homeActivity}</code></dd>`, 'handoff home activity'],
  [`Download the APK · ${expected.bytes} bytes`, 'handoff download size'],
]
check(flat.includes(expected.name), `handoff does not name ${expected.name}`)
for (const [needle, label] of facts) {
  check(flat.includes(needle), `${label} does not match release.json (expected ${JSON.stringify(needle)})`)
}
for (const found of hexes(handoff)) {
  check(allowlist.has(found), `handoff contains a stale hash that is not this build's APK, signer or bundled JS: ${found}`)
}

const gateBlock = handoff.match(/<ul id="release-gates"[^>]*>([\s\S]*?)<\/ul>/)
check(Boolean(gateBlock), 'handoff has no <ul id="release-gates"> list')
if (gateBlock) {
  const documented = [...gateBlock[1].matchAll(/<code class="gate">([^<]+)<\/code>/g)].map((match) => match[1])
  check(
    documented.length === meta.gates.length,
    `handoff lists ${documented.length} gates but release.json records ${meta.gates.length}`,
  )
  for (const gate of meta.gates) {
    check(documented.includes(gate), `handoff gate list is missing ${gate}`)
  }
  for (const gate of documented) {
    check(meta.gates.includes(gate), `handoff lists a gate this release did not run: ${gate}`)
  }
}

if (errors.length > 0) {
  console.error(`docs metadata drift (${meta.name}):`)
  for (const message of errors) console.error(`  \u2717 ${message}`)
  process.exit(1)
}

console.log(
  `OK: README and handoff match ${expected.name} ` +
    `(${expected.bytes} bytes, sha256 ${expected.sha.slice(0, 12)}…, ${meta.gates.length} gates)`,
)
