#!/usr/bin/env bun
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'mockups/studio-revamp')
const output = join(source, 'dist/mockup')
const fonts = ['bricolage-grotesque.woff2', 'fraunces.woff2', 'geist.woff2', 'ibm-plex-mono.woff2', 'instrument-serif-italic.woff2', 'instrument-serif.woff2', 'newsreader.woff2', 'space-grotesk.woff2', 'material-symbols-subset.woff2']
const iconFont = 'material-symbols-subset.woff2'
await mkdir(join(output, 'assets/lawnicons'), { recursive: true })

const hash = (value) => createHash('sha256').update(value).digest('hex')

await rm(output, { recursive: true, force: true })
await mkdir(join(output, 'assets/fonts'), { recursive: true })

for (const file of ['studio.css', 'surface.css', 'tokens.css', 'os.css', 'perf.js', 'store.js', 'palettes.generated.js', 'studio.js', 'os.js', 'worker.js']) {
  await cp(join(source, file), join(output, file))
}

// Cache-bust from the actual bytes, not the human version. A CSS or JS edit
// must produce a new URL on the next deploy, even within the same version.
const assetToken = hash(Buffer.concat([
  await readFile(join(source, 'studio.css')),
  await readFile(join(source, 'surface.css')),
  await readFile(join(source, 'tokens.css')),
  await readFile(join(source, 'os.css')),
  await readFile(join(source, 'perf.js')),
  await readFile(join(source, 'store.js')),
  await readFile(join(source, 'palettes.generated.js')),
  await readFile(join(source, 'studio.js')),
  await readFile(join(source, 'os.js')),
])).slice(0, 10)
const sourceHtml = await readFile(join(source, 'index.html'), 'utf8')
const builtHtml = sourceHtml.replace(/\?v=[^"']+/g, `?v=${assetToken}`)
await writeFile(join(output, 'index.html'), builtHtml)

const version = JSON.parse(await readFile(join(root, 'version.json'), 'utf8'))
await writeFile(join(output, 'version.json'), `${JSON.stringify(version, null, 2)}\n`)

const assetRows = []
for (const font of fonts) {
  const bytes = await readFile(join(source, 'assets/fonts', font))
  await cp(join(source, 'assets/fonts', font), join(output, 'assets/fonts', font))
  assetRows.push({
    path: `assets/fonts/${font}`,
    bytes: bytes.length,
    sha256: hash(bytes),
    license: font === iconFont ? 'Apache License 2.0' : 'SIL Open Font License 1.1',
    source: font === iconFont ? 'Material Symbols Rounded, subset to the glyphs in use' : 'Google Fonts',
  })
}

// Lawnicons supply the app glyphs; they are masks, so the SVGs are small and the
// plate colour still comes from the CSS tint.
for (const icon of ['weather.svg', 'clock.svg', 'note.svg', 'calendar.svg', 'LICENSE.txt']) {
  if (!existsSync(join(source, 'assets/lawnicons', icon))) continue
  await cp(join(source, 'assets/lawnicons', icon), join(output, 'assets/lawnicons', icon))
}

await writeFile(join(output, 'assets/manifest.json'), `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  version: version.versionName,
  assets: assetRows,
}, null, 2)}\n`)

const total = assetRows.reduce((sum, row) => sum + row.bytes, 0)
console.log(`mockup built: ${output}`)
console.log(`version ${version.versionName}; token ${assetToken}; ${assetRows.length} fonts; ${(total / 1024).toFixed(1)} KiB`)
