#!/usr/bin/env node
/**
 * Gate: the build handoff links this deployment and nothing dead.
 *
 * The handoff page is hand-edited HTML whose live links are rewritten from `site.publish.json`. That went
 * wrong once: the file named a deleted site, so the rewrite rewrote the dead URL to itself and the page
 * shipped a 404. This gate reads the source page and both staged copies and refuses a page that
 *
 *   - links a `site-<id>.freebuff.page` platform URL (those name per-deployment hostnames and die with them),
 *   - links a freebuff host other than the one `site.publish.json` names as `live`,
 *   - is missing the app root or the Studio link,
 *   - or carries no live app link at all.
 *
 *   node scripts/verify-handoff-links.mjs
 *
 * Exit 0 when every page agrees with `live`, 1 with the offending links otherwise.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publish = JSON.parse(readFileSync(join(ROOT, 'site.publish.json'), 'utf8'))
const liveEnvironment = publish.live === 'production' ? 'production' : 'preview'
const live = String(publish.environments?.[liveEnvironment] ?? '').replace(/\/+$/, '')

const problems = []
if (!live.startsWith('https://')) problems.push(`site.publish.json has no https ${liveEnvironment} URL`)

const candidates = ['handoff/index.html', 'site/handoff/index.html', 'dist/site/handoff/index.html']
const pages = candidates.filter((page) => existsSync(join(ROOT, page)))
if (!pages.includes('handoff/index.html')) problems.push('handoff/index.html is missing')

for (const page of pages) {
  const html = readFileSync(join(ROOT, page), 'utf8')

  const stale = [...html.matchAll(/https:\/\/site-[a-f0-9]+\.freebuff\.page/gi)].map((match) => match[0])
  if (stale.length) problems.push(`${page} links a platform site URL: ${stale[0]}`)

  const links = [...html.matchAll(/href="(https:\/\/[^"]*freebuff[^"]*)"/g)].map((match) => match[1])
  const foreign = links.filter((url) => !url.startsWith(`${live}/`))
  if (foreign.length) problems.push(`${page} links ${foreign[0]}, not ${live}/`)
  if (!links.length) problems.push(`${page} has no live app link at all`)

  for (const link of [`${live}/`, `${live}/studio`]) {
    if (!html.includes(`href="${link}"`)) problems.push(`${page} does not link ${link}`)
  }
}

if (problems.length) {
  console.error('handoff links:')
  for (const problem of problems) console.error(`  ✗ ${problem}`)
  process.exit(1)
}

console.log(`OK: ${pages.length} handoff page(s) link ${live}/ and ${live}/studio, and no platform site URL`)
