// Strips files the Sites uploader refuses (hidden files and source maps)
// from the build output, so `deploy.json` can point straight at dist/.
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

// `vite build` writes dist/, `LUMEN_NATIVE=1 vite build` writes dist-native/.
// Cleaning a directory the build never wrote fails on a fresh checkout.
const OUT = new URL(process.env.LUMEN_NATIVE === '1' ? '../dist-native' : '../dist', import.meta.url).pathname

function clean(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (name.startsWith('.') || name.endsWith('.map')) {
      rmSync(path, { recursive: true, force: true })
      continue
    }
    if (statSync(path).isDirectory()) clean(path)
  }
}

if (existsSync(OUT)) clean(OUT)
