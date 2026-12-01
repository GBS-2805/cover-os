import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { strToU8, zipSync } from 'fflate'

import { parseSmartLauncherBackup } from '../src/os/lib/smartlauncher.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const png = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
])

const prefs = `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map>
  <string name="theme">dark</string>
  <string name="accentColor">#54AEFF</string>
  <int name="gridColumn" value="5" />
  <string name="iconpack">com.example.icons</string>
  <int name="dockColumns" value="4" />
  <int name="dockRows" value="2" />
  <boolean name="dock_enable" value="true" />
  <string name="wallpapers">device</string>
</map>`

const fixture = zipSync(
  {
    'shared_prefs/ginlemon.flowerfree.xml': strToU8(prefs),
    'currentWallpaper.png': png,
    'database/ginlemon.flower.db_v1.db': new Uint8Array([1, 2, 3, 4]),
  },
  // A fixed entry time keeps the committed fixture byte-identical run to run.
  // DOS zip dates start at 1980; local noon is still 1980 in every timezone.
  { mtime: new Date(1980, 0, 1, 12, 0, 0) },
)

const result = parseSmartLauncherBackup(fixture, 'Smart_Launcher_6.6_fixture.slbk')
assert.equal(result.ok, true)
assert.equal(result.format, 'smartlauncher')
assert.equal(result.patch.theme, 'dark')
assert.equal(result.patch.accent, '#54aeff')
assert.equal(result.patch.gridCols, 3)
assert.equal(result.patch.wallpaper, 'custom')
assert.match(result.patch.customWallpaper, /^data:image\/png;base64,/)
assert.ok(result.applied.some((item) => item.field === 'wallpaper'))
assert.ok(result.unmapped.some((item) => item.field === 'iconPack'))
assert.ok(result.unmapped.some((item) => item.field === 'dock'))
assert.ok(result.unmapped.some((item) => item.field === 'homeLayout'))

const first = JSON.stringify({ ...result.patch })
const second = parseSmartLauncherBackup(fixture, 'same.slbk')
assert.equal(JSON.stringify({ ...second.patch }), first, 'import must be idempotent')

const broken = parseSmartLauncherBackup(new Uint8Array([1, 2, 3]), 'broken.slbk')
assert.equal(broken.ok, false)
assert.deepEqual(broken.patch, {})

const unknownZip = parseSmartLauncherBackup(zipSync({ 'readme.txt': strToU8('not a backup') }), 'other.zip')
assert.equal(unknownZip.ok, false)
assert.deepEqual(unknownZip.patch, {})

const fixtureDir = join(root, 'artifacts', 'fixtures')
mkdirSync(fixtureDir, { recursive: true })
const fixturePath = join(fixtureDir, 'smartlauncher-6.6-sample.slbk')
// Keep the committed fixture byte-stable; rewriting identical bytes on every
// run only churns its mtime and defeats artifact-untouched checks.
if (!existsSync(fixturePath) || !readFileSync(fixturePath).equals(Buffer.from(fixture))) {
  writeFileSync(fixturePath, fixture)
}

console.log('OK: Smart Launcher fixture import')
console.log(`  applied: ${result.applied.map((item) => item.field).join(', ')}`)
console.log(`  unmapped: ${result.unmapped.map((item) => item.field).join(', ')}`)
console.log(`  fixture: ${fixturePath}`)
