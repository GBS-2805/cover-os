#!/usr/bin/env bun
/**
 * Prepare the live Sites bundle in one command:
 *   1. build the app;
 *   2. refresh handoff version/check/release facts;
 *   3. compose app root + /handoff/ + /artifacts/ into dist/site;
 *   4. rewrite app asset URLs to the site root;
 *   5. enforce the 10 MiB / 1,000-file host budget.
 *
 * The upload itself is the Sites platform step; after this, deploy
 * dist/site with site-app-deploy.json and run `bun run audit:live`.
 */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const STAGE = join(ROOT, 'dist', 'site')
const CLIENT = join(ROOT, 'dist', 'client')

function run(command, args) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function copy(source, target) {
  if (!existsSync(source)) throw new Error(`missing ${source}`)
  mkdirSync(dirname(target), { recursive: true })
  cpSync(source, target, { recursive: true })
}

const version = JSON.parse(readFileSync(join(ROOT, 'version.json'), 'utf8'))
const versionName = String(version.versionName)
const releaseName = `LumenOS-${versionName}`

console.log('deploy:prepare: build')
run('bun', ['run', 'build'])
if (!existsSync(CLIENT)) throw new Error('build did not produce dist/client')

console.log('deploy:prepare: refresh handoff')
run('bun', ['run', 'handoff:refresh'])

console.log('deploy:prepare: compose dist/site')
rmSync(STAGE, { recursive: true, force: true })
mkdirSync(STAGE, { recursive: true })

/* App at the root. */
for (const entry of ['index.html', 'favicon.svg', 'assets']) {
  copy(join(CLIENT, entry), join(STAGE, entry))
}

/* Preserved handoff, release files and docs. */
copy(join(ROOT, 'site', 'handoff'), join(STAGE, 'handoff'))
copy(join(ROOT, 'README.md'), join(STAGE, 'README.md'))
/* NOTICE.md is third-party attribution for the app itself; it stays in the repository and out of
   the upload, which spends its allowance on the APK, the app and the handoff. */
copy(join(ROOT, 'docs', 'flip7-device-run.md'), join(STAGE, 'docs', 'flip7-device-run.md'))
copy(join(ROOT, 'artifacts', `${releaseName}.apk`), join(STAGE, 'artifacts', `${releaseName}.apk`))
copy(join(ROOT, 'artifacts', `${releaseName}.apk.sha256`), join(STAGE, 'artifacts', `${releaseName}.apk.sha256`))
copy(join(ROOT, 'artifacts', `${releaseName}.release.json`), join(STAGE, 'artifacts', `${releaseName}.release.json`))
copy(join(ROOT, 'artifacts', 'platform-report.json'), join(STAGE, 'artifacts', 'platform-report.json'))
copy(join(ROOT, 'artifacts', 'evidence', 'browser-verification.json'), join(STAGE, 'artifacts', 'evidence', 'browser-verification.json'))

/* Six captures, not twelve: the signed APK plus the app and handoff fill the 10 MiB hosting
   allowance, and the extra studio shots pushed the composition over it. */
const evidence = [
  ['00-editorial-home', 'Editorial Home'],
  ['00-editorial-lock', 'Editorial lock'],
  ['45-studio-compare', 'Studio · compare'],
  ['46-studio-region-map', 'Studio · region map'],
  ['47-studio-assets', 'Studio · assets'],
  ['43-studio-pack', 'Studio · pack'],
]
for (const [name] of evidence) {
  copy(
    join(ROOT, 'site', 'artifacts', 'evidence', 'web', `${name}.webp`),
    join(STAGE, 'artifacts', 'evidence', 'web', `${name}.webp`),
  )
}

const cards = evidence
  .map(
    ([name, label]) =>
      `<a class="shot" href="web/${name}.webp"><img src="web/${name}.webp" alt="${label}" loading="lazy" /><span>${label}</span></a>`,
  )
  .join('\n')
writeFileSync(
  join(STAGE, 'artifacts', 'evidence', 'index.html'),
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Lumen OS — browser captures</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#07070b;color:#f4f4f8;font:16px/1.6 system-ui,sans-serif}
.wrap{width:min(1100px,calc(100% - 32px));margin:0 auto;padding:42px 0 64px}
.kicker{font:11px/1.4 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:#f04b18;margin:0 0 10px}
h1{font-size:clamp(32px,5vw,54px);line-height:1;letter-spacing:-.04em;margin:0 0 12px}p{color:#b9bac4;max-width:70ch}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-top:28px}
.shot{display:block;border:1px solid #ffffff1c;border-radius:12px;overflow:hidden;background:#0e0e16;text-decoration:none;color:inherit}
.shot img{display:block;width:100%;height:220px;object-fit:contain;background:#ffffff08}
.shot span{display:block;padding:9px 12px;font:12px ui-monospace,monospace;color:#b9bac4;border-top:1px solid #ffffff12}
a{color:#ff7a4d}footer{margin-top:32px;color:#8a8b96;font-size:14px}
</style></head><body><main class="wrap">
<p class="kicker">Lumen OS · browser harness</p>
<h1>Current build captures</h1>
<p>Selected browser renders from the verification harness, including the expanded Studio controls. <a href="browser-verification.json">Machine-readable result</a> · <a href="../../handoff/">Build handoff</a>.</p>
<div class="grid">${cards}</div>
<footer>Browser renders, not device photos. The signed APK remains in the handoff.</footer>
</main></body></html>
`,
)

/* A changed build must not leave old hashed assets in the upload. */
const indexPath = join(STAGE, 'index.html')
let index = readFileSync(indexPath, 'utf8')
index = index.replace('href="./favicon.svg"', 'href="/favicon.svg"')
/* Every asset link, not only the first of each kind: a relative one resolves under the route it is
   opened from, so `/settings/appearance` asked for `/settings/assets/…` and the page loaded without
   its CSS or JS. */
index = index.replaceAll('src="./assets/', 'src="/assets/').replaceAll('href="./assets/', 'href="/assets/')
writeFileSync(indexPath, index)

console.log('deploy:prepare: budget')
run('node', ['scripts/verify-site-budget.mjs', 'dist/site'])
console.log('deploy:prepare: ready — deploy dist/site with site-app-deploy.json, then run audit:live')
