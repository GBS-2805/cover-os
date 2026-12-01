#!/usr/bin/env node
/**
 * Verify the committed, offline asset shelf.
 *
 * This is a normal project check: it has no network access and reads only the
 * manifest, the files it names, and the two source files that could introduce a
 * remote runtime URL. A bad hash, a disallowed licence, a missing file, a
 * remote path, a wrong crop dimension or an over-budget shelf exits non-zero.
 *
 * `--manifest` and `--library` exist so a deliberately broken copy can prove
 * the gate fails without touching the committed library.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(new URL('..', import.meta.url).pathname)
const args = process.argv.slice(2)
const valueOf = (name, fallback) => {
  const index = args.indexOf(name)
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback
}

const manifestPath = path.resolve(valueOf('--manifest', path.join(ROOT, 'src/assets/library/manifest.json')))
const libraryRoot = path.resolve(valueOf('--library', path.dirname(manifestPath)))
const errors = []
const fail = (message) => errors.push(message)
const isLocalPath = (value) =>
  typeof value === 'string' &&
  value.length > 0 &&
  !/^https?:\/\//i.test(value) &&
  !path.isAbsolute(value) &&
  !value.split(/[\\/]/).includes('..')

const ALLOWED = new Set(['CC0-1.0', 'PD', 'OFL-1.1', 'MIT', 'ISC', 'Apache-2.0'])
const ALLOWED_FORMATS = new Set(['avif', 'webp', 'woff2', 'svg'])
const BANNED_SOURCES = /(pexels|pixabay|unsplash)/i
const DIMENSIONS = {
  cover: [948, 1048],
  inner: [1080, 2400],
  thumb: [240, 266],
}

function digest(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

async function directoryBytes(directory) {
  let total = 0
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const child = path.join(directory, entry.name)
    if (entry.isDirectory()) total += await directoryBytes(child)
    else if (entry.isFile()) total += (await stat(child)).size
  }
  return total
}

let manifest
try {
  manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
} catch (error) {
  console.error(`FAIL: cannot read ${manifestPath}: ${error.message}`)
  process.exit(1)
}

if (manifest?.v !== 1) fail('manifest.v must be 1')
if (!Array.isArray(manifest?.assets) || manifest.assets.length === 0) {
  fail('manifest.assets must be a non-empty array')
}

const assets = Array.isArray(manifest?.assets) ? manifest.assets : []
const ids = new Set()
const counts = { font: 0, wallpaper: 0, pattern: 0 }
const formats = new Map()
let assetBytes = 0

for (const [index, asset] of assets.entries()) {
  const label = asset?.id || `assets[${index}]`
  if (!asset || typeof asset !== 'object') {
    fail(`${label}: must be an object`)
    continue
  }
  if (typeof asset.id !== 'string' || !asset.id) fail(`${label}: missing id`)
  if (ids.has(asset.id)) fail(`${label}: duplicate id`)
  ids.add(asset.id)
  if (!['font', 'wallpaper', 'pattern'].includes(asset.kind)) fail(`${label}: invalid kind ${asset.kind}`)
  else counts[asset.kind] += 1
  if (typeof asset.name !== 'string' || !asset.name) fail(`${label}: missing name`)
  if (typeof asset.author !== 'string' || !asset.author) fail(`${label}: missing author`)
  if (typeof asset.source !== 'string' || !asset.source) fail(`${label}: missing source`)
  if (typeof asset.license !== 'string' || !asset.license) fail(`${label}: missing license`)
  else if (!ALLOWED.has(asset.license)) fail(`${label}: disallowed license ${asset.license}`)
  if (BANNED_SOURCES.test(`${asset.source} ${asset.licenseUrl ?? ''}`)) fail(`${label}: banned stock-photo source`)
  if (typeof asset.retrievedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(asset.retrievedAt)) {
    fail(`${label}: retrievedAt must be YYYY-MM-DD`)
  } else if (Number.isNaN(Date.parse(asset.retrievedAt))) {
    fail(`${label}: retrievedAt is not a valid date`)
  }
  if (asset.kind !== 'pattern' && !/^https?:\/\//.test(asset.source)) {
    fail(`${label}: source must be an http(s) page`)
  }
  if (asset.kind === 'pattern' && asset.generated !== true) fail(`${label}: generated pattern must set generated: true`)
  if (asset.kind !== 'pattern' && !asset.licenseUrl) fail(`${label}: missing licenseUrl`)

  if (!Array.isArray(asset.files) || asset.files.length === 0) {
    fail(`${label}: files must be non-empty`)
    continue
  }
  const byPath = new Map()
  for (const file of asset.files) {
    if (!isLocalPath(file?.path)) {
      fail(`${label}: asset path must be local (${file?.path ?? 'missing'})`)
      continue
    }
    const absolute = path.resolve(libraryRoot, file.path)
    if (absolute !== libraryRoot && !absolute.startsWith(`${libraryRoot}${path.sep}`)) {
      fail(`${label}: path escapes the library (${file.path})`)
      continue
    }
    if (byPath.has(file.path)) fail(`${label}: duplicate file ${file.path}`)
    byPath.set(file.path, file)
    if (typeof file.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(file.sha256)) {
      fail(`${label}: invalid SHA-256 for ${file.path}`)
    }
    if (!Number.isInteger(file.bytes) || file.bytes < 0) fail(`${label}: invalid byte count for ${file.path}`)
    if (!ALLOWED_FORMATS.has(file.format)) fail(`${label}: unsupported format ${file.format}`)
    const extension = path.extname(file.path).slice(1).toLowerCase()
    if (file.format !== extension) fail(`${label}: format ${file.format} does not match ${file.path}`)

    let bytes
    try {
      bytes = await readFile(absolute)
    } catch {
      fail(`${label}: missing file ${file.path}`)
      continue
    }
    if (bytes.length !== file.bytes) fail(`${label}: byte count mismatch for ${file.path}`)
    if (digest(bytes) !== file.sha256) fail(`${label}: SHA-256 mismatch for ${file.path}`)
    if (file.format !== 'woff2' && (file.width <= 0 || file.height <= 0)) {
      fail(`${label}: invalid dimensions for ${file.path}`)
    }
    if (file.format === 'svg') {
      const text = bytes.toString('utf8')
      if (!text.includes('<svg') || !text.includes('xmlns="http://www.w3.org/2000/svg"')) {
        fail(`${label}: ${file.path} is not a self-contained SVG`)
      }
      if (text.includes('href="http') || text.includes("href='http")) fail(`${label}: ${file.path} references a remote resource`)
    }
    formats.set(file.format, (formats.get(file.format) ?? 0) + 1)
    assetBytes += bytes.length
  }

  if (asset.kind === 'font') {
    if (!asset.path || !byPath.has(asset.path)) fail(`${label}: font path is not listed in files`)
    if (asset.license !== 'OFL-1.1') fail(`${label}: fonts must be OFL-1.1`)
    if (typeof asset.family !== 'string' || !asset.family) fail(`${label}: missing family`)
    if (typeof asset.licenseFile !== 'string' || !isLocalPath(asset.licenseFile)) {
      fail(`${label}: missing local licenseFile`)
    } else {
      const licencePath = path.resolve(libraryRoot, asset.licenseFile)
      try {
        const text = await readFile(licencePath, 'utf8')
        if (!text.includes('SIL OPEN FONT LICENSE')) fail(`${label}: licenseFile is not OFL text`)
      } catch {
        fail(`${label}: missing licenseFile ${asset.licenseFile}`)
      }
    }
  }

  if (asset.kind === 'wallpaper') {
    if (!asset.original || !(asset.original.width > 0) || !(asset.original.height > 0)) {
      fail(`${label}: missing original dimensions`)
    }
    if (!asset.focalPoint || !(asset.focalPoint.x >= 0 && asset.focalPoint.x <= 1 && asset.focalPoint.y >= 0 && asset.focalPoint.y <= 1)) {
      fail(`${label}: focalPoint must be within 0..1`)
    }
    if (!asset.variants || typeof asset.variants !== 'object') {
      fail(`${label}: missing variants`)
    } else {
      for (const role of Object.keys(DIMENSIONS)) {
        const relative = asset.variants[role]
        if (!isLocalPath(relative)) {
          fail(`${label}: missing local ${role} variant`)
          continue
        }
        const file = byPath.get(relative)
        if (!file) {
          fail(`${label}: ${role} variant is not listed in files`)
          continue
        }
        const [expectedWidth, expectedHeight] = DIMENSIONS[role]
        if (file.width !== expectedWidth || file.height !== expectedHeight) {
          fail(`${label}: ${role} must be ${expectedWidth}x${expectedHeight}, got ${file.width}x${file.height}`)
        }
        if (role !== 'thumb' && file.format !== 'avif') fail(`${label}: ${role} must be AVIF`)
        if (role === 'thumb' && file.format !== 'webp') fail(`${label}: thumb must be WebP`)
      }
    }
  }

  if (asset.kind === 'pattern') {
    if (!asset.path || !byPath.has(asset.path)) fail(`${label}: pattern path is not listed in files`)
    if (asset.width !== 1080 || asset.height !== 2400) fail(`${label}: pattern must be 1080x2400`)
    const file = byPath.get(asset.path)
    if (!file || file.format !== 'svg') fail(`${label}: pattern must be SVG`)
  }
}

if (counts.font < 4) fail(`shelf has ${counts.font} fonts; at least 4 required`)
if (counts.wallpaper < 3) fail(`shelf has ${counts.wallpaper} wallpapers; at least 3 required`)
if (counts.pattern < 6) fail(`shelf has ${counts.pattern} patterns; at least 6 required`)

const totalCap = manifest?.budget?.totalBytes
if (!Number.isInteger(totalCap) || totalCap <= 0) fail('budget.totalBytes must be a positive integer')
if (totalCap && assetBytes > totalCap) fail(`asset bytes ${assetBytes} exceed total cap ${totalCap}`)
for (const kind of ['font', 'wallpaper', 'pattern']) {
  const cap = manifest?.budget?.[`${kind}Bytes`]
  if (!Number.isInteger(cap) || cap <= 0) {
    fail(`budget.${kind}Bytes must be a positive integer`)
    continue
  }
  const bytes = assets
    .filter((asset) => asset.kind === kind)
    .flatMap((asset) => (Array.isArray(asset.files) ? asset.files : []))
    .reduce((sum, file) => sum + (Number(file.bytes) || 0), 0)
  if (bytes > cap) fail(`${kind} bytes ${bytes} exceed cap ${cap}`)
}

for (const file of ['src/styles.css', 'src/os/assets/registry.ts']) {
  try {
    const text = await readFile(path.join(ROOT, file), 'utf8')
    if (/url\(\s*['"]?https?:/i.test(text)) fail(`${file}: contains a remote runtime asset URL`)
  } catch {
    fail(`missing ${file}`)
  }
}

let libraryBytes = 0
try {
  libraryBytes = await directoryBytes(libraryRoot)
} catch {
  fail(`library directory is not readable: ${libraryRoot}`)
}
if (totalCap && libraryBytes > totalCap) fail(`library bytes ${libraryBytes} exceed total cap ${totalCap}`)

if (errors.length) {
  console.error(`FAIL: asset shelf (${errors.length} error${errors.length === 1 ? '' : 's'})`)
  for (const error of errors) console.error(`  - ${error}`)
  process.exit(1)
}

const formatSummary = [...formats.entries()].map(([format, count]) => `${format}=${count}`).join(' ')
console.log(
  `OK: 4 fonts, ${counts.wallpaper} wallpapers, ${counts.pattern} patterns; ` +
    `${assetBytes.toLocaleString()} asset bytes, ${libraryBytes.toLocaleString()} library bytes / ` +
    `${totalCap.toLocaleString()} cap; ${formatSummary}`,
)
