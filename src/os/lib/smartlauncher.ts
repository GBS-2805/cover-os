import { unzipSync } from 'fflate'

import type { Settings } from '../types'

/**
 * Smart Launcher 6 exports a `.slbk` file: a ZIP containing its private data,
 * including `shared_prefs/ginlemon.flowerfree.xml`, its SQLite database and
 * `currentWallpaper.png`. This parser only reads the archive in memory. It
 * never writes to the app's data and only returns a patch after the entire
 * archive has been validated.
 */

export const MAX_BACKUP_BYTES = 250 * 1024 * 1024
const MAX_WALLPAPER_BYTES = 12 * 1024 * 1024

export type SLFormat = 'smartlauncher' | 'unknown'

export interface SLApplied {
  field: string
  label: string
  value: string
}

export interface SLUnmapped {
  field: string
  reason: string
  value?: string
}

export interface SLImportResult {
  ok: boolean
  fileName: string
  format: SLFormat
  patch: Partial<Settings>
  applied: SLApplied[]
  unmapped: SLUnmapped[]
  notes: string[]
  error?: string
}

function emptyResult(fileName: string, error: string): SLImportResult {
  return {
    ok: false,
    fileName,
    format: 'unknown',
    patch: {},
    applied: [],
    unmapped: [],
    notes: [],
    error,
  }
}

function normaliseName(name: string): string {
  return name.replace(/\\/g, '/').replace(/^\.\/+/, '')
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&amp;/g, '&')
}

function parsePrefs(xml: string): Map<string, string> {
  const prefs = new Map<string, string>()
  const selfClosing = /<(string|int|long|float|boolean)\b([^>]*)\/>/gi
  let match: RegExpExecArray | null
  while ((match = selfClosing.exec(xml))) {
    const attributes = match[2]
    const name = /\bname\s*=\s*"([^"]+)"/i.exec(attributes)?.[1]
    const value = /\bvalue\s*=\s*"([^"]*)"/i.exec(attributes)?.[1]
    if (name && value != null) prefs.set(name, decodeXml(value))
  }

  const paired = /<(string|int|long|float|boolean|set)\b([^>]*)>([\s\S]*?)<\/\1>/gi
  while ((match = paired.exec(xml))) {
    const attributes = match[2]
    const name = /\bname\s*=\s*"([^"]+)"/i.exec(attributes)?.[1]
    if (!name) continue
    const inlineValue = /\bvalue\s*=\s*"([^"]*)"/i.exec(attributes)?.[1]
    const inner = match[3]
    const value = inlineValue != null ? inlineValue : match[1].toLowerCase() === 'set' ? inner.replace(/<[^>]*>/g, ',') : inner
    prefs.set(name, decodeXml(value))
  }
  return prefs
}

function findByKeys(prefs: Map<string, string>, keys: string[]): { key: string; value: string } | null {
  const wanted = new Set(keys.map((key) => key.toLowerCase()))
  for (const [key, value] of prefs) {
    if (wanted.has(key.toLowerCase())) return { key, value }
  }
  return null
}

function numberValue(value: string): number | null {
  const match = /-?\d+(?:\.\d+)?/.exec(value)
  if (!match) return null
  const parsed = Number(match[0])
  return Number.isFinite(parsed) ? parsed : null
}

function colourValue(value: string): string | null {
  const trimmed = value.trim()
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase()
  if (/^#[0-9a-f]{8}$/i.test(trimmed)) return `#${trimmed.slice(-6)}`.toLowerCase()
  if (/^0x[0-9a-f]{6,8}$/i.test(trimmed)) return `#${trimmed.slice(-6)}`.toLowerCase()
  if (/^\d+$/.test(trimmed)) {
    const number = Number(trimmed)
    if (Number.isFinite(number) && number >= 0 && number <= 0xffffffff) {
      return `#${(number & 0xffffff).toString(16).padStart(6, '0')}`
    }
  }
  return null
}

function bytesToDataUrl(bytes: Uint8Array): string | null {
  let mime = ''
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) mime = 'image/png'
  else if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8) mime = 'image/jpeg'
  else if (
    bytes.length > 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) mime = 'image/webp'
  if (!mime) return null

  let binary = ''
  const chunk = 0x8000
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
  }
  return `data:${mime};base64,${btoa(binary)}`
}

function findWallpaperEntry(entries: Map<string, Uint8Array>): { name: string; bytes: Uint8Array } | null {
  for (const [name, bytes] of entries) {
    if (/(^|\/)currentwallpaper\.(png|jpe?g|webp)$/i.test(name)) {
      return { name, bytes }
    }
  }
  return null
}

/**
 * Parse an exported Smart Launcher `.slbk`. Unknown or unsupported content is
 * reported as unmapped; a malformed file returns `ok: false` with an empty
 * patch. Existing Lumen settings are never touched here.
 */
export function parseSmartLauncherBackup(bytes: Uint8Array, fileName = 'Smart Launcher backup.slbk'): SLImportResult {
  if (bytes.byteLength === 0) return emptyResult(fileName, 'That file is empty.')
  if (bytes.byteLength > MAX_BACKUP_BYTES) return emptyResult(fileName, 'That backup is too large for Lumen to read.')

  let unpacked: Record<string, Uint8Array>
  try {
    // Only decompress the three entries Lumen can use. Unknown or oversized
    // entries are skipped before inflating, so a hostile ZIP cannot exhaust
    // the WebView just because it contains a huge unrelated file.
    unpacked = unzipSync(bytes, {
      filter: (file) => {
        const name = normaliseName(file.name)
        if (/(^|\/)shared_prefs\/ginlemon\.flower(free|pro|test)\.xml$/i.test(name)) return file.originalSize <= 8 * 1024 * 1024
        if (/(^|\/)database\/ginlemon\.flower[^/]*\.db$/i.test(name)) return file.originalSize <= 64 * 1024 * 1024
        if (/(^|\/)currentwallpaper\.(png|jpe?g|webp)$/i.test(name)) return file.originalSize <= MAX_WALLPAPER_BYTES
        return false
      },
    })
  } catch {
    return emptyResult(fileName, 'This is not a readable .slbk ZIP archive. Export a new backup from Smart Launcher and try again.')
  }

  const entries = new Map<string, Uint8Array>()
  for (const [name, data] of Object.entries(unpacked)) {
    const normalised = normaliseName(name)
    if (normalised && !normalised.endsWith('/')) entries.set(normalised, data)
  }

  const prefsEntry = [...entries.keys()].find((name) => /(^|\/)shared_prefs\/ginlemon\.flower(free|pro|test)\.xml$/i.test(name))
  const databaseEntry = [...entries.keys()].find((name) => /(^|\/)database\/ginlemon\.flower[^/]*\.db$/i.test(name))
  const wallpaper = findWallpaperEntry(entries)

  if (!prefsEntry && !databaseEntry && !wallpaper) {
    return emptyResult(fileName, 'No Smart Launcher backup entries were found. Export the .slbk file from Smart Launcher settings and select that file.')
  }

  const result: SLImportResult = {
    ok: true,
    fileName,
    format: 'smartlauncher',
    patch: {},
    applied: [],
    unmapped: [],
    notes: [],
  }

  let prefs = new Map<string, string>()
  if (prefsEntry) {
    try {
      prefs = parsePrefs(new TextDecoder().decode(entries.get(prefsEntry)))
    } catch {
      result.notes.push('The preferences XML could not be decoded; only the wallpaper was considered.')
    }
  }

  if (wallpaper) {
    if (wallpaper.bytes.byteLength > MAX_WALLPAPER_BYTES) {
      result.unmapped.push({ field: 'wallpaper', reason: 'The wallpaper in this backup is larger than the 12 MB import limit.', value: wallpaper.name })
    } else {
      const data = bytesToDataUrl(wallpaper.bytes)
      if (data) {
        result.patch.wallpaper = 'custom'
        result.patch.customWallpaper = data
        result.applied.push({ field: 'wallpaper', label: 'Wallpaper', value: wallpaper.name })
      } else {
        result.unmapped.push({ field: 'wallpaper', reason: 'The wallpaper entry is not a PNG, JPEG or WebP image.', value: wallpaper.name })
      }
    }
  }

  const theme = findByKeys(prefs, ['theme', 'themename', 'theme_name', 'sltheme'])
  if (theme) {
    const value = theme.value.trim().toLowerCase()
    if (value === 'dark' || value === 'light') {
      result.patch.theme = value
      result.applied.push({ field: 'theme', label: 'Theme', value: value })
    } else {
      result.unmapped.push({ field: 'theme', reason: 'Smart Launcher theme names do not map to Lumen themes; only a dark/light preference is applied.', value: theme.value })
    }
  }

  const accent = findByKeys(prefs, ['accent', 'accentcolor', 'accent_color', 'coloraccent', 'primarycolor', 'colorprimary'])
  if (accent) {
    const colour = colourValue(accent.value)
    if (colour) {
      result.patch.accent = colour
      result.applied.push({ field: 'accent', label: 'Accent colour', value: colour })
    } else {
      result.unmapped.push({ field: 'accent', reason: 'The accent value is not an RGB colour.', value: accent.value })
    }
  }

  const columns = findByKeys(prefs, ['gridcolumn', 'gridcolumns', 'grid_cols', 'gridcols', 'columns'])
  if (columns) {
    const parsed = numberValue(columns.value)
    if (parsed != null && parsed >= 2) {
      const mapped = parsed <= 2 ? 2 : 3
      result.patch.gridCols = mapped
      result.applied.push({ field: 'gridCols', label: 'Cover grid', value: `${parsed} → ${mapped} columns` })
    } else {
      result.unmapped.push({ field: 'gridCols', reason: 'The exported column count is not a usable grid size.', value: columns.value })
    }
  }

  const rows = findByKeys(prefs, ['gridrows', 'grid_rows', 'rows'])
  if (rows) {
    result.unmapped.push({ field: 'gridRows', reason: 'Lumen does not use a fixed row count; only the column count is mapped.', value: rows.value })
  }

  const iconPack = findByKeys(prefs, ['iconpack', 'icon_pack', 'iconpackpackage', 'icon_pack_package'])
  if (iconPack) {
    result.unmapped.push({ field: 'iconPack', reason: 'Lumen uses the real Android app icons. The icon-pack name is a hint only and is not applied.', value: iconPack.value })
  }

  const dockKeys = ['dockcolumns', 'dockrows', 'dockpages', 'dock_pages_count', 'dock_enable', 'dock']
  const dock = [...prefs.entries()].filter(([key]) => dockKeys.includes(key.toLowerCase()))
  if (dock.length) {
    result.unmapped.push({
      field: 'dock',
      reason: 'Smart Launcher stores dock apps and folders in its layout database, not as a portable count. Lumen keeps its own four-app dock.',
      value: dock.map(([key, value]) => `${key}=${value}`).join(', '),
    })
  }

  if (databaseEntry) {
    result.unmapped.push({
      field: 'homeLayout',
      reason: 'The backup contains Smart Launcher’s SQLite layout database. Its home-screen, folder and widget schema is not decoded, so Lumen did not import or alter it.',
      value: databaseEntry,
    })
  }

  if (prefs.size > 0) {
    result.unmapped.push({
      field: 'preferences',
      reason: `${prefs.size} Smart Launcher preferences were inspected; only the supported theme, accent, grid and wallpaper fields were mapped.`,
    })
  }

  if (result.applied.length === 0 && result.unmapped.length === 0) {
    result.notes.push('The backup was readable but contained no fields Lumen can map. Nothing was changed.')
  }

  return result
}
