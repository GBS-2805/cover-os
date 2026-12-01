#!/usr/bin/env bun
/**
 * Gate: every public byte belongs to this tree.
 *
 * Legacy local handoff-bundle gate. `bun run verify:published` now runs the
 * anonymous live audit; this script remains for checking a handoff-only bundle.
 * Publishing happens through the Freebuff Sites deploy tool; this host has no
 * Sites CLI or Cloudflare token, so the upload itself cannot be a shell step.
 * This command closes the local/handoff loop instead:
 *
 *   1. validate the release record, APK, checksum and handoff locally;
 *   2. walk site/ and fetch every file from every URL in site.publish.json;
 *   3. require the response bytes to equal the local file byte-for-byte;
 *   4. require the MIME type, revalidating cache policy, CSP/framing policy and security headers;
 *   5. compare the visitor directory routes (/, /handoff/, evidence index);
 *   6. require historical LumenOS artifact URLs to return 404.
 *
 * Unknown extra files cannot be enumerated over plain HTTP. The retired-version
 * checks cover the known old artifact paths; everything this build publishes is
 * checked exactly.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = join(ROOT, 'site')
const RETRY_STATUS = new Set([429, 500, 502, 503, 504])

/* The host's extension-to-MIME map, including its existing source-file quirks.
   A new extension must be added here deliberately rather than silently passing. */
const EXPECTED_CONTENT_TYPES = new Map([
  ['.html', 'text/html'],
  ['.css', 'text/css'],
  ['.md', 'text/markdown'],
  ['.json', 'application/json'],
  ['.apk', 'application/vnd.android.package-archive'],
  ['.sha256', 'application/octet-stream'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.sh', 'application/x-sh'],
  ['.xml', 'application/xml'],
  ['.py', 'application/octet-stream'],
  ['.java', 'text/x-java-source'],
  ['.mjs', 'text/javascript'],
  ['.ts', 'video/mp2t'],
  ['.tsx', 'application/octet-stream'],
])
const REQUIRED_CACHE_DIRECTIVES = ['public', 'max-age=0', 'must-revalidate']
const REQUIRED_CSP_DIRECTIVES = [
  "default-src 'none'",
  "img-src 'self' data:",
  "style-src 'unsafe-inline'",
  "script-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
]
const REQUIRED_PERMISSIONS = ['camera=()', 'microphone=()', 'geolocation=()']

function fail(message) {
  console.error(`verify:published: ${message}`)
  process.exit(1)
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function formatBytes(bytes) {
  return bytes.toLocaleString('en-US')
}

function expectedContentType(rel) {
  const type = EXPECTED_CONTENT_TYPES.get(extname(rel))
  if (!type) fail(`no content-type expectation for site/${rel}; add its extension to the gate`)
  return type
}

function securityHeaderProblems(response) {
  const problems = []

  const csp = response.headers.get('content-security-policy') ?? ''
  const missingCsp = REQUIRED_CSP_DIRECTIVES.filter((directive) => !csp.includes(directive))
  if (missingCsp.length > 0) {
    problems.push(`content-security-policy missing ${missingCsp.join(', ')}`)
  }
  const frameAncestors = /(?:^|;)\s*frame-ancestors\s+([^;]+)/i.exec(csp)?.[1]?.trim().replace(/\s+/g, ' ') ?? ''
  if (frameAncestors !== expectedFrameAncestors) {
    problems.push(`frame-ancestors ${frameAncestors || '(missing)'}, expected ${expectedFrameAncestors}`)
  }

  const nosniff = (response.headers.get('x-content-type-options') ?? '').trim().toLowerCase()
  if (nosniff !== 'nosniff') problems.push(`x-content-type-options ${nosniff || '(missing)'}, expected nosniff`)

  const referrer = (response.headers.get('referrer-policy') ?? '').trim().toLowerCase()
  if (referrer !== 'no-referrer') problems.push(`referrer-policy ${referrer || '(missing)'}, expected no-referrer`)

  const permissions = (response.headers.get('permissions-policy') ?? '').toLowerCase()
  const missingPermissions = REQUIRED_PERMISSIONS.filter((permission) => !permissions.includes(permission))
  if (missingPermissions.length > 0) {
    problems.push(`permissions-policy missing ${missingPermissions.join(', ')}`)
  }

  const hsts = response.headers.get('strict-transport-security') ?? ''
  const maxAge = /(?:^|;)\s*max-age=(\d+)/i.exec(hsts)
  if (!maxAge || Number(maxAge[1]) < 31_536_000) {
    problems.push(`strict-transport-security ${hsts || '(missing)'}, expected max-age >= 31536000`)
  }

  return problems
}

function headerProblems(response, route) {
  const problems = securityHeaderProblems(response)
  const servedType = (response.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase()
  if (servedType !== route.contentType) {
    problems.push(`content-type ${servedType || '(missing)'}, expected ${route.contentType}`)
  }

  const cache = (response.headers.get('cache-control') ?? '').toLowerCase()
  const directives = new Set(cache.split(',').map((value) => value.trim()).filter(Boolean))
  const missing = REQUIRED_CACHE_DIRECTIVES.filter((directive) => !directives.has(directive))
  if (missing.length > 0) {
    problems.push(`cache-control ${cache || '(missing)'}; missing ${missing.join(', ')}`)
  }
  const positiveSharedCache = [...directives].find((directive) => /^s-maxage=\d+/.test(directive) && directive !== 's-maxage=0')
  if (positiveSharedCache) problems.push(`cache-control allows shared caching (${positiveSharedCache})`)

  const cfStatus = (response.headers.get('cf-cache-status') ?? '').toUpperCase()
  if (cfStatus === 'STALE' || cfStatus === 'EXPIRED') problems.push(`cf-cache-status is ${cfStatus}`)
  return problems
}

function walkFiles(directory) {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...walkFiles(path))
    else if (entry.isFile()) files.push(path)
  }
  return files
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function mapLimit(items, limit, work) {
  let next = 0
  const results = new Array(items.length)
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next++
      if (index >= items.length) return
      results[index] = await work(items[index])
    }
  })
  await Promise.all(workers)
  return results
}

/**
 * Fetch one URL with bounded retries for transport failures and transient
 * server responses. A 404 is a final answer, not something to retry.
 */
async function request(url) {
  let lastError
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'LumenOS-verify-published/1.0' },
        signal: AbortSignal.timeout(30_000),
      })
      if (RETRY_STATUS.has(response.status) && attempt < 2) {
        await response.body?.cancel()
        await sleep(250 * 2 ** attempt)
        continue
      }
      return { response, bytes: Buffer.from(await response.arrayBuffer()) }
    } catch (error) {
      lastError = error
      if (attempt < 2) await sleep(250 * 2 ** attempt)
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

const publish = JSON.parse(readFileSync(join(ROOT, 'site.publish.json'), 'utf8'))
const environments = Object.entries(publish.environments ?? {})
if (environments.length === 0) fail('site.publish.json has no environments')
const expectedFrameAncestors = publish.security?.frameAncestors
if (typeof expectedFrameAncestors !== 'string' || expectedFrameAncestors.trim() === '') {
  fail('site.publish.json is missing security.frameAncestors')
}

const records = readdirSync(join(ROOT, 'artifacts')).filter((file) => /^LumenOS-.*\.release\.json$/.test(file))
if (records.length === 0) fail('no artifacts/LumenOS-*.release.json; run bun run release first')

/* Older releases stay in artifacts/ as history. The gate must compare the
   newest one, not assume the directory holds exactly one build forever. */
const meta = records
  .map((file) => JSON.parse(readFileSync(join(ROOT, 'artifacts', file), 'utf8')))
  .sort((a, b) => Date.parse(b.builtAt) - Date.parse(a.builtAt))[0]
const apkName = `LumenOS-${meta.version}.apk`

if (!existsSync(SITE)) fail('site/ is missing; run bun run release first')
const localApk = join(SITE, 'artifacts', apkName)
if (!existsSync(localApk)) fail(`site/artifacts/${apkName} is missing; run bun run release first`)
const localApkBytes = readFileSync(localApk)
const localDigest = sha256(localApkBytes)
if (localDigest !== meta.sha256) {
  fail(`site/artifacts/${apkName} is ${localDigest.slice(0, 12)}…, release record is ${meta.sha256.slice(0, 12)}…`)
}

const localShaPath = join(SITE, 'artifacts', `${apkName}.sha256`)
if (!existsSync(localShaPath)) fail(`site/artifacts/${apkName}.sha256 is missing`)
const localSha = readFileSync(localShaPath, 'utf8').trim().split(/\s+/)[0]
if (localSha !== meta.sha256) {
  fail(`site/artifacts/${apkName}.sha256 is ${localSha.slice(0, 12)}…, release record is ${meta.sha256.slice(0, 12)}…`)
}

const localPage = readFileSync(join(SITE, 'handoff', 'index.html'), 'utf8')
if (!localPage.includes(`Download the APK · ${meta.bytes.toLocaleString('en-US')} bytes`)) {
  fail('the local handoff page is missing its release receipt')
}

const localFiles = walkFiles(SITE).map((path) => {
  const rel = path.slice(SITE.length + 1)
  const bytes = readFileSync(path)
  return { rel, bytes, digest: sha256(bytes), contentType: expectedContentType(rel) }
})
if (localFiles.length === 0) fail('site/ contains no files')
const byRel = new Map(localFiles.map((file) => [file.rel, file]))
const totalBytes = localFiles.reduce((total, file) => total + file.bytes.length, 0)

function urlFor(rel) {
  return `/${rel.split(sep).map(encodeURIComponent).join('/')}`
}

const routes = localFiles.map((file) => ({ url: urlFor(file.rel), ...file }))
const aliases = [
  ['/', 'index.html'],
  ['/handoff/', 'handoff/index.html'],
  ['/artifacts/evidence/', 'artifacts/evidence/index.html'],
]
for (const [url, rel] of aliases) {
  const file = byRel.get(rel)
  if (!file) fail(`site/${rel} is missing, so ${url} cannot be checked`)
  routes.push({ url, ...file })
}

const retiredVersions = [
  ...new Set(
    records
      .map((file) => file.match(/^LumenOS-(.+)\.release\.json$/)?.[1])
      .filter((version) => version && version !== meta.version),
  ),
].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
const retired = retiredVersions.flatMap((version) =>
  ['.apk', '.apk.sha256', '.release.json'].map((suffix) => `/artifacts/LumenOS-${version}${suffix}`),
)

async function auditEnvironment(environment, base) {
  const failures = []

  await mapLimit(routes, 10, async (route) => {
    const url = `${base}${route.url}`
    try {
      const { response, bytes } = await request(url)
      if (!response.ok) {
        failures.push(`${route.url}: HTTP ${response.status}`)
        return
      }
      for (const problem of headerProblems(response, route)) failures.push(`${route.url}: ${problem}`)
      if (bytes.length !== route.bytes.length) {
        failures.push(
          `${route.url}: ${formatBytes(route.bytes.length)} bytes expected, ${formatBytes(bytes.length)} served`,
        )
        return
      }
      if (!bytes.equals(route.bytes)) {
        failures.push(
          `${route.url}: content differs (local ${route.digest.slice(0, 12)}…, served ${sha256(bytes).slice(0, 12)}…)`,
        )
      }
    } catch (error) {
      failures.push(`${route.url}: ${error instanceof Error ? error.message : String(error)}`)
    }
  })

  await mapLimit(retired, 10, async (path) => {
    try {
      const { response } = await request(`${base}${path}`)
      if (response.status !== 404) {
        failures.push(`${path}: expected 404 for a retired release, got ${response.status}`)
        return
      }
      for (const problem of securityHeaderProblems(response)) failures.push(`${path}: ${problem}`)
    } catch (error) {
      failures.push(`${path}: ${error instanceof Error ? error.message : String(error)}`)
    }
  })

  failures.sort()
  if (failures.length === 0) {
    console.log(
      `ok   ${environment}: ${localFiles.length}/${localFiles.length} files byte-identical, types/cache/security valid (${formatBytes(totalBytes)} bytes), ${aliases.length} directory routes, ${retired.length} retired URLs absent`,
    )
    return true
  }

  console.log(`FAIL ${environment}: ${failures.length} problem(s)`)
  for (const failure of failures.slice(0, 30)) console.log(`  ✗ ${failure}`)
  if (failures.length > 30) console.log(`  … and ${failures.length - 30} more`)
  return false
}

console.log(`release ${meta.version} (${meta.versionCode}) · ${apkName} · ${meta.sha256.slice(0, 12)}…`)
const results = await Promise.all(
  environments.map(([environment, base]) => auditEnvironment(environment, base.replace(/\/+$/, ''))),
)

if (results.includes(false)) {
  console.error('verify:published: the public handoff does not match this release:')
  console.error('  deploy site/ with the Freebuff Sites tool (site-deploy.json), then rerun')
  process.exit(1)
}

console.log(
  `OK: ${environments.length} environments × ${routes.length} routes match site/ (${localFiles.length} files, ${formatBytes(totalBytes)} bytes); ${retired.length} retired URLs return 404`,
)
