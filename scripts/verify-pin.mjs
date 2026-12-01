#!/usr/bin/env node
/**
 * The PIN gate the plan asks for: prove the KDF actually changed behaviour.
 *
 *   1. a digest written by the old build (bare SHA-256) must not verify;
 *   2. a digest written now must verify, and must refuse the wrong PIN;
 *   3. the new derivation must be measurably slower than one SHA-256, which is
 *      the whole point of the change.
 *
 * Runs on the Node WebCrypto implementation of the same API the WebView uses,
 * so it exercises src/os/lib/pin.ts itself rather than a copy of it. Every
 * check is awaited: an async assertion that nobody awaits is not a test.
 */
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { derivePin, makePin, verifyPin, PIN_ITERATIONS, PIN_PATTERN } = await import(
  pathToFileURL(join(root, 'src/os/lib/pin.ts')).href
)

const failures = []
const passes = []
const checks = []
const check = (name, fn) => checks.push({ name, fn })
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}

const pin = '4821'
const salt = 'a1b2c3d4e5f60718'

// The exact digest the previous build wrote: SHA-256 over `lumen:<salt>:<pin>`.
const legacyDigest = createHash('sha256').update(`lumen:${salt}:${pin}`).digest('hex')

const started = performance.now()
const hash = await derivePin(pin, salt)
const deriveMs = performance.now() - started

const digestMs = await (async () => {
  const start = performance.now()
  for (let index = 0; index < 20; index += 1) {
    createHash('sha256').update(`lumen:${salt}:${pin}`).digest('hex')
  }
  return (performance.now() - start) / 20
})()

check('the digest names its KDF and work factor', () => {
  assert(hash.startsWith(`pbkdf2-sha256$${PIN_ITERATIONS}$`), `unexpected prefix in ${hash.slice(0, 24)}…`)
  assert(PIN_ITERATIONS >= 600_000, `iteration count ${PIN_ITERATIONS} is below the OWASP floor`)
  return `${PIN_ITERATIONS} iterations, 32-byte tag`
})

check('a digest written by the old build no longer verifies', async () => {
  const accepted = await verifyPin(pin, salt, legacyDigest)
  assert(!accepted, 'the legacy SHA-256 digest still verifies — old PINs were not revoked')
  return 'legacy SHA-256 rejected'
})

check('the new digest verifies, and only for the right PIN', async () => {
  assert(await verifyPin(pin, salt, hash), 'the digest it just wrote does not verify')
  assert(!(await verifyPin('4822', salt, hash)), 'a wrong PIN verified')
  assert(!(await verifyPin(pin, 'other-salt', hash)), 'the salt is not part of the derivation')
  return 'salt-bound, wrong PIN rejected'
})

check('each surface gets its own salt', async () => {
  const first = await makePin(pin)
  const second = await makePin(pin)
  assert(first.salt !== second.salt, 'two PINs share a salt')
  assert(first.hash !== second.hash, 'two salts produced the same digest')
  return `16-byte salts, e.g. ${first.salt.slice(0, 8)}…`
})

check('only 4–8 digit PINs are accepted', () => {
  for (const good of ['1234', '12345678', '0000']) assert(PIN_PATTERN.test(good), `${good} should be valid`)
  for (const bad of ['123', '123456789', '12a4', '', ' 1234']) {
    assert(!PIN_PATTERN.test(bad), `${JSON.stringify(bad)} should be rejected`)
  }
  return 'pattern pinned'
})

check('the new derivation costs far more than a bare digest', () => {
  assert(
    deriveMs > digestMs * 100,
    `derive ${deriveMs.toFixed(1)} ms vs digest ${digestMs.toFixed(2)} ms — KDF is not doing work`,
  )
  return `${deriveMs.toFixed(0)} ms vs ${digestMs.toFixed(2)} ms (${Math.round(deriveMs / digestMs)}×)`
})

for (const { name, fn } of checks) {
  try {
    const detail = await fn()
    passes.push(`${name}${detail ? ` — ${detail}` : ''}`)
  } catch (error) {
    failures.push(`${name} — ${error.message}`)
  }
}

for (const line of passes) console.log(`PASS  ${line}`)
for (const line of failures) console.log(`FAIL  ${line}`)
console.log(`\n${passes.length} passed, ${failures.length} failed`)
process.exit(failures.length ? 1 : 0)
