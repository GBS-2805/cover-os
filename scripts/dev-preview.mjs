#!/usr/bin/env node
/**
 * Start the dev server where the runner preview expects it, with the right host allowed.
 *
 * The preview panel maps one per-sandbox hostname to port 3000. That hostname changes when the sandbox
 * is restored, and Vite refuses an unknown host with a 403, so the manual fix used to be: edit
 * `.env.local`, remember the port, restart. This does that in one command:
 *
 *   bun run dev:preview                       # reuse the host already in .env.local
 *   bun run dev:preview --host pv-…freebuff.site
 *   PREVIEW_HOST=pv-…freebuff.site bun run dev:preview
 *
 * It writes `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` into `.env.local` (git-ignored), starts Vite on
 * port 3000 bound to every interface, and prints the local and preview URLs. It cannot invent the
 * hostname: the runner registers it, `cloud_show_dev_server` reports it, and a sandbox that moved
 * needs the new one passed in. What it removes is the editing and the remembering.
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ENV_FILE = join(ROOT, '.env.local')
const KEY = '__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS'
/**
 * The shapes the runner's preview hostname has had: `pv-…style.dev`, `pv-…freebuff.site`, and now
 * `<id>-3000.agent37.app`. A new shape is a one-line change here rather than a silent 403.
 */
const HOST_SHAPE = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.(?:style\.dev|freebuff\.site|agent37\.app)$/

function fail(message) {
  console.error(`dev:preview: ${message}`)
  process.exit(1)
}

function argValue(name) {
  const args = process.argv.slice(2)
  const inline = args.find((arg) => arg.startsWith(`--${name}=`))
  if (inline) return inline.slice(name.length + 3)
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] : undefined
}

/** Every host the env file already allows, in order; the last one it names is the newest. */
function envHosts() {
  if (!existsSync(ENV_FILE)) return []
  const line = readFileSync(ENV_FILE, 'utf8')
    .split('\n')
    .reverse()
    .find((entry) => entry.trim().startsWith(`${KEY}=`))
  if (!line) return []
  return line
    .slice(line.indexOf('=') + 1)
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean)
}

const requested = argValue('host') ?? process.env.PREVIEW_HOST
const known = envHosts()
const host = requested ?? known[known.length - 1]
const port = Number(argValue('port') ?? 3000)

if (!host) {
  fail(
    'no preview host to allow.\n' +
      '  Pass the hostname cloud_show_dev_server reports:  bun run dev:preview --host <id>-3000.agent37.app\n' +
      '  (cloud_show_dev_server returns it; the panel URL is the same host.)',
  )
}
if (!HOST_SHAPE.test(host)) fail(`${host} is not a runner preview hostname (…style.dev or …freebuff.site)`)

/* Keep any other line the file carries, and rewrite only the host line. */
const header = [
  '# Local only, never committed: the runner preview hostname for this sandbox.',
  '# Written by `bun run dev:preview`; regenerate it by passing the host the panel reports.',
].join('\n')
/* One host, the current one: accumulating old names hides which one the panel uses. */
const hosts = [host]
writeFileSync(ENV_FILE, `${header}\n${KEY}=${host}\n`)

const url = `https://${host}/`
console.log(`dev:preview: ${host} → ${url}`)
console.log(`dev:preview: local http://localhost:${port}/  (Ctrl+C stops it)`)
console.log(
  requested ? 'dev:preview: .env.local updated' : 'dev:preview: reusing the host in .env.local (pass --host to change it)',
)

const child = spawn('bun', ['run', 'dev', '--', '--port', String(port)], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, [KEY]: hosts.join(','), PREVIEW_HOST: host },
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal)
    process.exit(0)
  })
}
child.on('exit', (code) => process.exit(code ?? 0))
