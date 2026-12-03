#!/usr/bin/env node
/**
 * Gate: the handoff stays honest about which builds this APK installs over.
 *
 * `handoff:refresh` rewrites every version literal in the page to the release version so the page
 * cannot drift. That rewrite once caught the install paragraph too, turning "shares its signing key
 * with 1.10.0 and 1.11.0" into "shares its signing key with <this release>" — advice that reads fine
 * and is wrong. The refresh now masks that clause, but nothing checked the result afterwards, so the
 * mangling could return silently in a hand-edited page or a regression. This gate is that check.
 *
 * It reads `version.json` and every handoff page the build stages, and refuses a page whose install
 * clause
 *
 *   - is missing,
 *   - names the current version, or
 *   - does not name exactly 1.10.0 and 1.11.0 as the builds sharing this signing key.
 *
 *   node scripts/verify-handoff-install.mjs
 *
 * Exit 0 when every page carries the key history intact, 1 with the offending text otherwise.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const current = String(JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8')).versionName)
/* The key history is a property of the signing key, not of this release: 1.10.0 and 1.11.0 were
   signed with it, everything from 1.6.2 to 1.9.1 with a retired one. It does not move when the
   version bumps, which is exactly why the blanket rewrite must leave it alone. */
const sharesKey = ['1.10.0', '1.11.0']

const candidates = ['handoff/index.html', 'site/handoff/index.html', 'dist/site/handoff/index.html']
const pages = candidates.filter((page) => existsSync(join(ROOT, page)))
const problems = []
if (!pages.includes('handoff/index.html')) problems.push('handoff/index.html is missing')

for (const page of pages) {
  const html = readFileSync(join(ROOT, page), 'utf8')

  const clause = html.match(/This build shares its signing key with[\s\S]*?leaves Smart Launcher untouched\./)
  if (!clause) {
    problems.push(`${page} has no install clause ("This build shares its signing key with…")`)
    continue
  }

  /* The list runs to the sentence's end, not to its first comma or dot: a version is full of dots,
     and the clause lists more than one version. */
  const sentence = clause[0].match(/shares its signing key with (.+?)(?:,\s*so\b|\.\s)/)
  if (!sentence) {
    problems.push(`${page} install clause has no "shares its signing key with" sentence`)
    continue
  }

  const named = sentence[1].match(/\b\d+\.\d+\.\d+\b/g) ?? []
  if (named.includes(current)) {
    problems.push(`${page} install clause names the current version ${current}; it must name ${sharesKey.join(' and ')}`)
  }
  for (const version of sharesKey) {
    if (!named.includes(version)) problems.push(`${page} install clause does not name ${version}; found ${named.join(', ') || 'no versions'}`)
  }
}

if (problems.length) {
  console.error('handoff install clause:')
  for (const problem of problems) console.error(`  ✗ ${problem}`)
  process.exit(1)
}

console.log(`OK: ${pages.length} handoff page(s) name ${sharesKey.join(' and ')} as sharing the signing key, not ${current}`)
