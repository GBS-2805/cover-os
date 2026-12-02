#!/usr/bin/env bun
/**
 * Refresh the handoff facts from the current release record, browser evidence
 * and production URL. Run this before a deploy so the page cannot carry an old
 * version, APK size, hash, check count or live link.
 *
 *   bun run handoff:refresh
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const version = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8'))
const versionName = String(version.versionName)
const releasePath = join(ROOT, 'artifacts', `LumenOS-${versionName}.release.json`)
const evidencePath = join(ROOT, 'artifacts', 'evidence', 'browser-verification.json')
const publishPath = join(ROOT, 'site.publish.json')
for (const path of [releasePath, evidencePath, publishPath]) {
  if (!existsSync(path)) throw new Error(`handoff:refresh: missing ${path}`)
}

const release = JSON.parse(readFileSync(releasePath, 'utf8'))
const evidence = JSON.parse(readFileSync(evidencePath, 'utf8'))
const publish = JSON.parse(readFileSync(publishPath, 'utf8'))
/* `live` names the environment that actually runs this build, and the handoff links that same URL the
   live audit checks, so the two can never disagree about which deployment is "the app". */
const liveEnvironment = publish.live === 'production' ? 'production' : 'preview'
const liveUrl = String(publish.environments?.[liveEnvironment] ?? '').replace(/\/+$/, '')
if (!liveUrl.startsWith('https://')) throw new Error(`handoff:refresh: site.publish.json has no https ${liveEnvironment} URL`)
if (!/\/\/[a-z0-9-]+\.freebuff\.site$/.test(liveUrl)) throw new Error(`handoff:refresh: ${liveUrl} is not a freebuff.site origin`)

const built = new Date(release.builtAt)
if (Number.isNaN(built.getTime())) throw new Error(`handoff:refresh: invalid builtAt ${release.builtAt}`)
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const builtDate = `${built.getUTCDate()} ${months[built.getUTCMonth()]} ${built.getUTCFullYear()}`
const checks = Number(evidence.checks)
const captures = Array.isArray(evidence.screenshots) ? evidence.screenshots.length : 0
if (!Number.isInteger(checks) || checks <= 0) throw new Error('handoff:refresh: browser evidence has no checks count')
if (!Number.isInteger(captures) || captures <= 0) throw new Error('handoff:refresh: browser evidence has no screenshots')

const source = join(ROOT, 'handoff', 'index.html')
let html = readFileSync(source, 'utf8')

function replace(pattern, value, label) {
  pattern.lastIndex = 0
  if (!pattern.test(html)) throw new Error(`handoff:refresh: handoff is missing ${label}`)
  pattern.lastIndex = 0
  html = html.replace(pattern, value)
}

/* The install paragraph names other builds on purpose — the key history that tells a reader whether
   they can install over their current version. Mask that clause before the blanket version rewrite,
   or it becomes "shares its signing key with <this version>" and the advice turns into nonsense. */
const keyHistoryPattern = /(This build shares its signing key with[\s\S]*?leaves Smart Launcher untouched\.)/
const keyHistoryMatch = html.match(keyHistoryPattern)
if (!keyHistoryMatch) throw new Error('handoff:refresh: handoff is missing the signing-key install clause')
const keyHistoryMask = '@@KEY-HISTORY@@'
html = html.replace(keyHistoryPattern, keyHistoryMask)

/* Replace the facts in place so the prose and layout remain hand-editable.
   Patterns match any current value, not this release's literals, so the script
   is idempotent across versions. */
replace(/\b\d+\.\d+\.\d+\b/g, versionName, 'a version literal')
html = html.replace(keyHistoryMask, keyHistoryMatch[1])
replace(/versionCode \d+/g, `versionCode ${release.versionCode}`, 'the version code')
replace(/(Download the APK · )[\d,]+( bytes)/g, `$1${Number(release.bytes).toLocaleString('en-US')}$2`, 'the APK byte count')
replace(/(<dt>Size<\/dt><dd>)[\d,]+( bytes<\/dd>)/g, `$1${Number(release.bytes).toLocaleString('en-US')}$2`, 'the receipt byte count')
replace(/(<dt>SHA-256<\/dt><dd><code>)[0-9a-f]{64}(<\/code>)/g, `$1${release.sha256}$2`, 'the APK SHA-256')
replace(/(<dt>Signing key SHA-256<\/dt><dd><code>)[0-9a-f]{64}(<\/code>)/g, `$1${release.signerSha256}$2`, 'the signer SHA-256')
replace(/(<dt>Bundled JS SHA-256<\/dt><dd><code>)[0-9a-f]{64}(<\/code>)/g, `$1${release.bundledJsSha256}$2`, 'the bundled-JS SHA-256')
replace(/\b\d+ browser checks\b/g, `${checks} browser checks`, 'the browser check count')
replace(/\b\d+ captures\b/g, `${captures} captures`, 'the screenshot count')
replace(/\b\d{1,2} [A-Z][a-z]{2} \d{4}\b/g, builtDate, 'the build date')
/* The live links follow `site.publish.json`, so neither a deleted site nor an environment that has
   moved on can linger in the page: every freebuff host in it is rewritten to the one `live` names,
   and rewriting the current host to itself keeps the second run a no-op. The two link checks after
   it are what prove the result either way. */
html = html.replace(/https:\/\/[a-z0-9-]+\.freebuff\.(?:site|page)/gi, liveUrl)
for (const link of [`${liveUrl}/`, `${liveUrl}/studio`]) {
  if (!html.includes(`href="${link}"`)) throw new Error(`handoff:refresh: handoff does not link ${link}`)
}

writeFileSync(source, html)
for (const destination of [
  join(ROOT, 'site', 'handoff', 'index.html'),
  join(ROOT, 'dist', 'site', 'handoff', 'index.html'),
]) {
  if (existsSync(dirname(destination))) copyFileSync(source, destination)
}

console.log(
  `handoff:refresh: ${versionName} · ${release.bytes.toLocaleString('en-US')} bytes · ` +
    `${checks} checks · ${captures} captures · ${liveUrl}`,
)
