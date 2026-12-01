#!/usr/bin/env bun
/**
 * Gate: the ThemeDoc v2 contract.
 *
 * Proves four things a theme phase can silently break:
 *   1. the defaults are complete and valid for both modes;
 *   2. the validator rejects out-of-range and unknown enum values, naming the path;
 *   3. migration from Settings v1 is visually neutral, non-destructive, and keeps
 *      a valid stored document (including unknown fields) untouched;
 *   4. the resolver maps tokens onto the CSS variables and attributes the shell uses.
 */
import {
  THEME_LIMITS,
  THEME_VERSION,
  themeDefaults,
  validateTheme,
} from '../src/os/schema/theme.ts'
import { migrateTheme, themeFromSettings } from '../src/os/theme/migrate.ts'
import { themeAttributes, themeVariables } from '../src/os/theme/apply.ts'
import { THEME_PRESET_DOCS, presetDoc } from '../src/os/theme/presets.ts'
import { REFERENCE_SCENES } from '../src/os/theme/scenes.ts'
import { lintTheme } from '../src/os/theme/lint.ts'
import { PACK_LIMITS, exportThemePack, parseThemePack } from '../src/os/theme/pack.ts'
import {
  APP_THEME_INDEX,
  SETTINGS_KEYS,
  THEME_KEYS,
  THEME_LAYOUT_BINDING,
  adoptLegacyLayout,
  effectiveSettings,
  readSurfaceSettings,
  appScope,
  appThemeKey,
  appearanceLayers,
  cascadeAppearance,
  isAppScope,
  loadThemeState,
  memoryThemeStorage,
  mergeTheme,
  mirrorSurfaceSettings,
  resetThemeState,
  resolveTheme,
  settingsFromTheme,
  themeDiff,
  themeMatchesSettings,
  writeThemeDoc,
} from '../src/os/theme/store.ts'

const errors = []
const passes = []
const check = (ok, message) => {
  if (ok) passes.push(message)
  else errors.push(message)
}
const expectPath = (result, path) =>
  result.errors.some((error) => error.startsWith(`${path} `) || error.startsWith(`${path}:`) || error.includes(path))

/* 1. Defaults */
for (const mode of ['dark', 'light']) {
  const theme = themeDefaults(mode)
  const result = validateTheme(theme)
  check(result.ok, `defaults for ${mode} validate${result.ok ? '' : `: ${result.errors.join('; ')}`}`)
  check(theme.v === THEME_VERSION && theme.mode === mode, `${mode} defaults carry v${THEME_VERSION}`)
}
check(themeDefaults('dark').color.bg !== themeDefaults('light').color.bg, 'light and dark defaults are distinct documents')
check(themeDefaults('dark').color.state.hover === 0.08, 'state alphas come from the Material spec, not a theme')

/* 2. Validator rejects drift */
const bad = themeDefaults('dark')
bad.type.scale = 2
bad.geometry.border = 9
bad.geometry.corner = 'blob'
bad.color.accent = 'red'
bad.motion.spring = 'wobbly'
bad.wallpaper.dim = 200
bad.type.tracking = -1
bad.principles.contrast = 'no'
bad.color.state.hover = 2
const rejected = validateTheme(bad)
check(!rejected.ok && rejected.errors.length >= 9, `validator rejects every out-of-range value (${rejected.errors.length} errors)`)
check(expectPath(rejected, 'type.scale'), 'scale error names its path')
check(expectPath(rejected, 'geometry.border'), 'border error names its path')
check(expectPath(rejected, 'color.accent'), 'colour error names its path')
check(expectPath(rejected, 'principles.contrast'), 'enum error names its path')
check(!validateTheme(null).ok && !validateTheme([]).ok, 'non-object documents are rejected')
const badLayout = {
  ...themeDefaults('dark'),
  layout: { iconSize: 'huge', iconShape: 'blob', appLabelScale: 2, appLabels: 'yes' },
}
const rejectedLayout = validateTheme(badLayout)
check(!rejectedLayout.ok && rejectedLayout.errors.length >= 4, 'the validator rejects an invalid Home layout')
check(expectPath(rejectedLayout, 'layout.iconSize'), 'a layout error names its token path')
check(validateTheme(themeDefaults('dark')).ok, 'a document can omit layout for preset inheritance')
check(themeDefaults('dark').layout === undefined, 'presets and defaults stay Home-layout neutral')
check(themeDefaults('dark').scene === undefined && themeDefaults('dark').lock === undefined, 'defaults stay scene- and lock-neutral')

/* Reference compositions are real ThemeDocs, not a parallel preview format. */
check(REFERENCE_SCENES.length >= 7, `reference scenes ship for every board row: ${REFERENCE_SCENES.length}`)
for (const entry of REFERENCE_SCENES) {
  const result = validateTheme(entry.doc)
  check(result.ok, `reference scene ${entry.id} validates${result.ok ? '' : `: ${result.errors[0]}`}`)
  if (entry.target === 'home') check(entry.doc.scene?.layers?.length > 0, `reference scene ${entry.id} carries Home layers`)
  else check(entry.doc.lock !== undefined, `reference scene ${entry.id} carries a lock composition`)
}
const signal = REFERENCE_SCENES.find((entry) => entry.id === 'signal-board')?.doc
check(signal?.scene?.layers?.some((layer) => layer.kind === 'media'), 'the signal reference includes a media-player composition')
const floating = REFERENCE_SCENES.find((entry) => entry.id === 'floating-cards')?.doc
check(floating?.scene?.layers?.filter((layer) => layer.kind === 'card' || layer.kind === 'metric').length === 4, 'the floating reference has four authored cards')
const ambient = REFERENCE_SCENES.find((entry) => entry.id === 'ambient-forms')?.doc
check(ambient?.scene?.layers?.filter((layer) => layer.kind === 'orb').length === 3, 'the ambient reference has orb and sphere layers')
const ticket = REFERENCE_SCENES.find((entry) => entry.id === 'ticket-pass')?.doc
check(ticket?.scene?.layers?.some((layer) => layer.kind === 'illustration') && ticket?.scene?.layers?.some((layer) => layer.kind === 'instrument'), 'the ticket reference has line art and a dense panel')
const instrument = REFERENCE_SCENES.find((entry) => entry.id === 'instrument-panel')?.doc
check(instrument?.scene?.layers?.some((layer) => layer.kind === 'timer') && instrument?.scene?.layers?.some((layer) => layer.kind === 'waveform'), 'the instrument reference has a timer and waveform')
check(REFERENCE_SCENES.some((entry) => entry.doc.lock?.layout === 'alarm'), 'an alarm lock composition is available')
check(REFERENCE_SCENES.some((entry) => entry.doc.lock?.layout === 'editorial'), 'an editorial lock composition is available')

const badScene = {
  ...themeDefaults('dark'),
  scene: { v: 1, dock: true, layers: [{ id: 'bad', kind: 'shape', x: -1, y: 0, w: 0, h: 0 }] },
  lock: { layout: 'grid', clockScale: 4 },
}
const rejectedScene = validateTheme(badScene)
check(!rejectedScene.ok && rejectedScene.errors.length >= 4, 'the validator rejects an invalid scene and lock')
check(expectPath(rejectedScene, 'scene.layers[0].kind'), 'a scene layer error names its path')
check(expectPath(rejectedScene, 'lock.layout'), 'a lock error names its path')

/* Limits stay monotonic so the validator and the Studio sliders agree. */
const ascending = Object.entries(THEME_LIMITS).every(([, limit]) => limit.min < limit.max)
check(ascending, 'every limit declares min < max')

/* 3. Migration */
const settings = {
  theme: 'dark',
  accent: '#22D3EE',
  accent2: '#FF7BC4',
  font: 'display',
  fontScale: 1.15,
  corner: 'square',
  gridCols: 3,
  gridGap: 8,
  iconSize: 'large',
  iconShape: 'rounded',
  appLabelScale: 1.2,
  appLabels: true,
  motion: false,
  iconStyle: 'pixel',
  wallpaper: 'bloom',
  customWallpaper: 'data:image/png;base64,AAAA',
  wallDim: 24,
  contrast: 'standard',
}
const derived = themeFromSettings(settings)
const derivedCheck = validateTheme(derived)
check(derivedCheck.ok, `derived document validates${derivedCheck.ok ? '' : `: ${derivedCheck.errors.join('; ')}`}`)
check(derived.color.accent === '#22D3EE' && derived.color.accentAlt === '#FF7BC4', 'migration preserves both accents verbatim')
check(derived.type.families.sans === 'display' && derived.type.scale === 1.15, 'migration preserves font family and scale')
check(derived.geometry.corner === 'square' && derived.geometry.radii.tile === 14, 'migration maps corner to its radii')
check(derived.density === 'compact' && derived.spacing.gutter === 8, 'migration maps a tight grid gap to compact density and gutter')
check(derived.principles.grid.cols === 3, 'migration binds the home grid columns into the document')
check(
  derived.layout?.iconSize === 'large' &&
    derived.layout?.iconShape === 'rounded' &&
    derived.layout?.appLabelScale === 1.2 &&
    derived.layout?.appLabels === true,
  'migration binds the Home layout tokens into the document',
)
check(derived.motion.speed === 0 && derived.motion.reduced === true, 'migration turns animations off into reduced motion')
check(derived.icons === 'pixel' && derived.wallpaper.id === 'bloom', 'migration preserves icons and wallpaper id')
check(derived.wallpaper.custom === settings.customWallpaper && derived.wallpaper.dim === 24, 'migration preserves the custom wallpaper and dim')
check(derived.principles.contrast === 'standard', 'migration copies the contrast principle')

const airy = themeFromSettings({ ...settings, gridGap: 18 })
check(airy.density === 'airy' && airy.spacing.gutter === 18, 'a roomy grid gap migrates to airy density')

const high = themeFromSettings({ ...settings, contrast: 'high' })
check(high.color.line.includes('0.28') && high.color.inkMuted === '#C9CED8', 'high contrast raises the rule alpha and muted ink')
check(high.geometry.ruleOpacity > derived.geometry.ruleOpacity, 'high contrast also raises the rule opacity token')

const clamped = themeFromSettings({ ...settings, fontScale: 4, gridGap: 99 })
check(clamped.type.scale === 1.3 && clamped.spacing.gutter === 32, 'migration clamps values outside the schema limits')

const cover = themeFromSettings({ ...settings, accent: '#111111' })
check(cover.color.accent !== derived.color.accent, 'two settings objects migrate independently (per-surface documents)')

const validStored = { ...themeDefaults('light'), futureField: { kept: true } }
const fromStored = migrateTheme(validStored, settings)
check(fromStored.source === 'stored' && fromStored.migrated === false, 'a valid stored document is used as-is')
check(fromStored.theme.futureField !== undefined, 'unknown fields on a stored document survive untouched')

const derivedFromGarbage = migrateTheme({ v: 2, mode: 'dark' }, settings)
check(derivedFromGarbage.source === 'derived' && derivedFromGarbage.migrated === true, 'an invalid stored document falls back to migration')
check(Boolean(derivedFromGarbage.error), 'the fallback reports why the stored document was rejected')
check(derivedFromGarbage.theme.color.accent === '#22D3EE', 'the fallback keeps the legacy appearance')

const absent = migrateTheme(undefined, settings)
check(absent.source === 'derived' && absent.theme.color.accent === '#22D3EE', 'a missing document migrates without an error')

/* 4. Resolver */
const vars = themeVariables(themeDefaults('dark'))
check(vars['--radius-tile'] === '30px' && vars['--radius-card'] === '38px', 'radii resolve to px variables')
check(vars['--space-unit'] === '4px' && vars['--baseline'] === '8px', 'spacing resolves to px variables')
check(vars['--ui-font'] === 'var(--font-sans)', 'the family id resolves to the existing font variable')
check(vars['--type-scale'] === '1' && vars['--display-weight'] === '600', 'numeric tokens resolve exactly')
check(vars['--motion-scale'] === '1' && vars['--state-hover'] === '0.08', 'motion and state tokens resolve')

/* P8: the art the display steps wear is an attribute on the shell, so one stylesheet rule paints it. */
const artDefaults = themeDefaults('dark')
const outlinedTheme = { ...artDefaults, type: { ...artDefaults.type, art: 'outline' } }
check(
  themeAttributes(artDefaults)['data-type-art'] === 'fill' &&
    themeAttributes(outlinedTheme)['data-type-art'] === 'outline',
  'the shell says which art the display type wears, Fill when the document never named one',
)
check(
  validateTheme(outlinedTheme).ok &&
    !validateTheme({ ...artDefaults, type: { ...artDefaults.type, art: 'plaid' } }).ok,
  'the theme validator carries the three arts and refuses a fourth',
)
/* P9: the tap-target floor the shell audits itself against is a theme field, held to the range a control offers
   and optional, because an absent floor is the 44 this build ships. */
check(
  validateTheme({ ...artDefaults, a11y: { targets: 52 } }).ok &&
    !validateTheme({ ...artDefaults, a11y: { targets: 20 } }).ok &&
    !validateTheme({ ...artDefaults, a11y: { targets: 44.5 } }).ok &&
    validateTheme(artDefaults).ok,
  'the theme holds the tap floor to the range the editors offer, and an absent floor is still a valid document',
)
/* P9: the frame budget the shell measures its own drawing against, held the same way. */
check(
  validateTheme({ ...artDefaults, performance: { frameBudget: 24 } }).ok &&
    !validateTheme({ ...artDefaults, performance: { frameBudget: 2 } }).ok &&
    !validateTheme({ ...artDefaults, performance: { frameBudget: 20.5 } }).ok &&
    validateTheme(artDefaults).ok,
  'the theme holds the frame budget to the range the editors offer, in whole ms, and an absent budget is valid',
)
/* P9: the cap on effects the shell runs at once, held the same way — and a document stored before the row
   existed still validates. */
check(
  validateTheme({ ...artDefaults, performance: { frameBudget: 16, effects: 4 } }).ok &&
    validateTheme({ ...artDefaults, performance: { frameBudget: 16 } }).ok &&
    !validateTheme({ ...artDefaults, performance: { frameBudget: 16, effects: 13 } }).ok &&
    !validateTheme({ ...artDefaults, performance: { frameBudget: 16, effects: 2.5 } }).ok,
  'the theme holds the effects cap to the range the editors offer, in whole animations',
)
/* Either limit alone is a valid document: a save that moves one must not be refused for the other. */
check(
  validateTheme({ ...artDefaults, performance: { effects: 6 } }).ok &&
    validateTheme({ ...artDefaults, performance: { frameBudget: 24 } }).ok,
  'either limit alone is a valid theme document, so one control can be moved without the other',
)

const attrs = themeAttributes(themeDefaults('light'))
check(attrs['data-theme'] === 'light' && attrs['data-contrast'] === 'standard', 'attributes carry mode and contrast')
check(attrs['data-corner'] === 'soft' && attrs.dir === 'ltr', 'attributes carry corner and direction')

const themedVars = themeVariables(themeFromSettings(settings))
check(themedVars['--accent'] === '#22D3EE' && themedVars['--radius-tile'] === '14px', 'migration flows through the resolver')
check(themedVars['--motion-scale'] === '0', 'reduced motion reaches the motion scale variable')

/* 5. Store: persistence, cascade, reset and legacy write-through */
const storage = memoryThemeStorage()
const loaded = loadThemeState(storage, settings)
check(loaded.problems.length === 0, 'a fresh store derives without problems')
check(loaded.global.color.accent === '#22D3EE', 'the fresh global document is derived from settings')
check(storage.getItem(THEME_KEYS.global) !== null, 'the derived global document is persisted under its own key')
check(resolveTheme(loaded, 'cover').color.accent === '#22D3EE', 'a surface with no override resolves the global document')
check(resolveTheme(loaded, 'main').color.accent === '#22D3EE', 'the inner surface resolves the same global document')

const themed = writeThemeDoc(
  loaded,
  'cover',
  { color: { accent: '#22D3EE' }, geometry: { corner: 'round', radii: { tile: 44 } } },
  storage,
)
const recolourStorage = memoryThemeStorage()
const recoloured = writeThemeDoc(
  loadThemeState(recolourStorage, settings),
  'cover',
  { color: { accent: '#00E5FF' } },
  recolourStorage,
)
check(resolveTheme(recoloured, 'cover').color.accent === '#00E5FF', 'setTheme merges a nested colour patch')
check(resolveTheme(recoloured, 'cover').color.accentAlt === '#FF7BC4', 'a nested colour patch keeps its sibling colours')
check(settingsFromTheme(resolveTheme(recoloured, 'cover')).accent === '#00E5FF', 'a merged colour patch mirrors into settings')
const coverDoc = resolveTheme(themed, 'cover')
check(coverDoc.color.accent === '#22D3EE' && coverDoc.geometry.radii.tile === 44, 'setTheme applies a partial document onto the resolved one')
check(coverDoc.geometry.radii.card === resolveTheme(loaded, 'global').geometry.radii.card, 'a partial patch keeps untouched tokens')
check(coverDoc.geometry.corner === 'round', 'setTheme updates the requested token')
check(resolveTheme(themed, 'global').geometry.radii.tile === 14, 'a surface write leaves the global document alone')
const storedCover = JSON.parse(storage.getItem(THEME_KEYS.cover))
check(storedCover.color.accent === '#22D3EE' && storedCover.geometry.radii.tile === 44, 'the surface document is persisted under its own key')
check(THEME_KEYS.cover !== THEME_KEYS.global && THEME_KEYS.main !== THEME_KEYS.cover, 'each scope owns a distinct persistence key')

const globalSet = writeThemeDoc(themed, 'global', { color: { accent: '#7A5CFF' } }, storage)
check(resolveTheme(globalSet, 'main').color.accent === '#7A5CFF', 'the inner surface cascades the global document')
check(resolveTheme(globalSet, 'cover').color.accent === '#22D3EE', 'the cover override wins over the global document')
const mainSet = writeThemeDoc(globalSet, 'main', { color: { accent: '#FF0066' } }, storage)
check(resolveTheme(mainSet, 'main').color.accent === '#FF0066', 'a main override wins on its own surface')
check(resolveTheme(mainSet, 'cover').color.accent === '#22D3EE', 'a main override does not leak into the cover')
check(resolveTheme(mainSet, 'main').geometry.radii.tile === 14, 'a fresh main override inherits the global tokens it did not set')

const resetCover = resetThemeState(mainSet, 'cover', storage, settings.theme)
check(storage.getItem(THEME_KEYS.cover) === null, 'resetTheme removes the surface key')
check(resolveTheme(resetCover, 'cover').color.accent === '#7A5CFF', 'a reset surface inherits the global document again')
check(resolveTheme(resetCover, 'cover').geometry.corner === 'square', 'the inherited surface uses the global tokens')

const defaults = themeDefaults(settings.theme)
const resetGlobal = resetThemeState(resetCover, 'global', storage, settings.theme)
check(resolveTheme(resetGlobal, 'global').color.accent === defaults.color.accent, 'resetting the global scope restores defaults')
check(JSON.parse(storage.getItem(THEME_KEYS.global)).color.accent === defaults.color.accent, 'the restored defaults are persisted')

const mirrored = settingsFromTheme(coverDoc)
check(mirrored.accent === '#22D3EE' && mirrored.corner === 'round', 'theme -> settings mirrors accents and corner')
check(mirrored.font === 'display' && mirrored.fontScale === 1.15, 'theme -> settings mirrors type')
check(mirrored.gridGap === 8 && mirrored.motion === false, 'theme -> settings mirrors density and reduced motion')
check(mirrored.gridCols === 3, 'theme -> settings mirrors the home grid columns')
check(
  mirrored.iconSize === 'large' && mirrored.iconShape === 'rounded' && mirrored.appLabelScale === 1.2 && mirrored.appLabels === true,
  'theme -> settings mirrors the Home layout tokens',
)
check(mirrored.themePreset === 'custom', 'a hand-written document is marked custom for the legacy preset picker')
const highDoc = themeFromSettings({ ...settings, contrast: 'high' })
check(settingsFromTheme(highDoc).contrast === 'high', 'theme -> settings mirrors high contrast')

const roundTripped = themeFromSettings({ ...settings, accent: '#22D3EE', corner: 'round' })
check(settingsFromTheme(roundTripped).accent === '#22D3EE', 'settings -> theme -> settings is stable for accents')
check(themeMatchesSettings(roundTripped, { ...settings, accent: '#22D3EE', corner: 'round' }), 'a derived document matches its settings')
check(!themeMatchesSettings(roundTripped, { ...settings, accent: '#FF0066' }), 'a legacy settings edit is detected as a mismatch')
check(!themeMatchesSettings(roundTripped, { ...settings, gridCols: 4 }), 'a grid-column edit is detected as a mismatch')
check(!themeMatchesSettings(roundTripped, { ...settings, iconSize: 'small' }), 'an icon-size edit is detected as a mismatch')
check(!themeMatchesSettings(roundTripped, { ...settings, appLabels: false }), 'a label-visibility edit is detected as a mismatch')

/* Layout tokens are one Settings source: the preview must use this exact merge. */
const gridPatch = themeDiff(themeFromSettings({ ...settings, gridCols: 2 }), themeFromSettings({ ...settings, gridCols: 4 }))
check(gridPatch.principles?.grid?.cols === 4, 'a Settings grid edit produces a grid-only patch')
check(Object.keys(gridPatch).length === 1 && Object.keys(gridPatch.principles).length === 1, 'the grid patch does not carry unrelated tokens')
const layoutPatch = themeDiff(themeFromSettings({ ...settings, iconSize: 'small' }), themeFromSettings({ ...settings, iconSize: 'large' }))
check(layoutPatch.layout?.iconSize === 'large' && layoutPatch.principles === undefined, 'a Settings icon-size edit produces a layout-only patch')
const authoredRadius = { ...themeFromSettings(settings), geometry: { ...derived.geometry, radii: { ...derived.geometry.radii, tile: 48 } } }
check(mergeTheme(authoredRadius, gridPatch).geometry.radii.tile === 48, 'a grid-only Settings patch preserves an authored radius')
const accentPatch = themeDiff(themeFromSettings(settings), themeFromSettings({ ...settings, accent: '#FF0066' }))
check(accentPatch.color?.accent === '#FF0066' && accentPatch.principles === undefined, 'an accent edit does not rewrite layout tokens')
const cornerPatch = themeDiff(themeFromSettings({ ...settings, corner: 'square' }), themeFromSettings({ ...settings, corner: 'round' }))
check(cornerPatch.geometry?.corner === 'round' && cornerPatch.geometry?.radii === undefined, 'a corner edit does not overwrite an authored radius')

const effective = effectiveSettings(settings, derived)
check(effective.gridCols === 3 && effective.gridGap === 8, 'effective settings carry the document grid and density')
check(
  effective.iconSize === 'large' && effective.iconShape === 'rounded' && effective.appLabelScale === 1.2 && effective.appLabels,
  'effective settings carry the authored Home layout',
)
check(
  effectiveSettings(settings, themeDefaults('dark')).iconSize === 'large' &&
    effectiveSettings(settings, themeDefaults('dark')).appLabelScale === 1.2,
  'a document without layout inherits the surface Home layout',
)
const withoutLayout = themeFromSettings(settings)
delete withoutLayout.layout
check(themeMatchesSettings(withoutLayout, settings), 'a document without layout matches the surface settings it inherits')
check(
  effectiveSettings({ ...settings, customWallpaper: 'data:image/png;base64,AAAA' }, themeDefaults('dark')).customWallpaper === undefined,
  'effective settings clear a wallpaper the document no longer carries',
)

const readStorage = memoryThemeStorage()
readStorage.setItem(SETTINGS_KEYS.main, JSON.stringify({ gridCols: 2, appLabelScale: 1.7 }))
const readMain = readSurfaceSettings(readStorage, 'main')
check(readMain?.gridCols === 2 && readMain?.appLabelScale === 1.7, 'a preview can read the other surface\'s persisted layout')
check(readSurfaceSettings(readStorage, 'cover') === null, 'a missing surface settings key reads as absent')

/* A pre-fix document kept its untouched default; adoption preserves Home. */
const adoptionStorage = memoryThemeStorage()
const adoptionBase = loadThemeState(adoptionStorage, settings)
adoptionStorage.setItem(
  THEME_KEYS.global,
  JSON.stringify({
    ...adoptionBase.global,
    principles: { ...adoptionBase.global.principles, grid: { ...adoptionBase.global.principles.grid, cols: 4 } },
  }),
)
const stale = loadThemeState(adoptionStorage, settings)
const adopted = adoptLegacyLayout(stale, adoptionStorage, settings, 'cover')
check(resolveTheme(adopted, 'cover').principles.grid.cols === 3, 'legacy layout adoption keeps the live Home columns')
check(JSON.parse(adoptionStorage.getItem(THEME_KEYS.global)).principles.grid.cols === 3, 'the adopted column count is persisted')
check(adoptionStorage.getItem(THEME_LAYOUT_BINDING) === '1', 'layout adoption records that it has run')
const adoptedAgain = adoptLegacyLayout(adopted, adoptionStorage, { ...settings, gridCols: 2 }, 'cover')
check(resolveTheme(adoptedAgain, 'cover').principles.grid.cols === 3, 'later loads do not override an authored document')
const fromSettings = writeThemeDoc(resetGlobal, 'cover', themeFromSettings({ ...settings, accent: '#22D3EE', corner: 'round' }), storage)
check(resolveTheme(fromSettings, 'cover').color.accent === '#22D3EE', 'settings -> theme writes the derived document through the store')
check(themeMatchesSettings(resolveTheme(fromSettings, 'cover'), { ...settings, accent: '#22D3EE', corner: 'round' }), 'the stored document and the settings agree after the write')

/* 6. Stored documents: valid survives untouched, invalid is derived and left alone */
const preserve = memoryThemeStorage()
const future = { ...themeDefaults('dark'), futureField: { kept: true } }
preserve.setItem(THEME_KEYS.global, JSON.stringify(future))
const preserved = loadThemeState(preserve, settings)
check(preserved.global.futureField !== undefined, 'a valid stored document with unknown fields is preserved')
check(preserve.getItem(THEME_KEYS.global) === JSON.stringify(future), 'the preserved document is not rewritten')
const badStore = memoryThemeStorage()
badStore.setItem(THEME_KEYS.global, JSON.stringify({ v: 2, mode: 'dark' }))
const recovered = loadThemeState(badStore, settings)
check(recovered.problems.length === 1 && recovered.global.color.accent === '#22D3EE', 'an invalid document derives in memory and reports the problem')
check(badStore.getItem(THEME_KEYS.global) === JSON.stringify({ v: 2, mode: 'dark' }), 'an invalid document is left untouched in storage')

/* 7. Resolver output after a non-default store write */
const afterWrite = themeVariables(resolveTheme(mainSet, 'main'))
check(afterWrite['--accent'] === '#FF0066', 'resolver output follows a non-default store write')
check(afterWrite['--font-scale'] === '1.15' && afterWrite['--ui-font'] === 'var(--font-display)', 'resolver maps type tokens after migration')
const radiusVars = themeVariables(derived)
check(
  radiusVars['--radius-tile'] === '14px' && radiusVars['--tile-radius'] === '14px',
  'resolver emits the stylesheet tile-radius alias alongside the v2 name',
)
check(radiusVars['--card-radius'] === '18px', 'resolver emits the card-radius alias')
check(radiusVars['--sheet-radius'] === '26px', 'resolver emits the sheet-radius alias')
check(radiusVars['--stroke-soft'] === 'rgba(255, 255, 255, 0.100)', 'the default rule opacity resolves to the shipped hairline alpha')
check(radiusVars['--border-width'] === '1px' && radiusVars['--space-margin'] === '24px', 'border width and screen margin reach CSS')
check(mergeTheme(themeDefaults('dark'), { futureField: 1 }).futureField === 1, 'merge keeps unknown top-level fields')

/* 8. Presets as full documents, applied through the same write path */
check(THEME_PRESET_DOCS.length === 11, `eleven presets ship as documents: ${THEME_PRESET_DOCS.length}`)
check(new Set(THEME_PRESET_DOCS.map((entry) => entry.id)).size === THEME_PRESET_DOCS.length, 'preset ids are unique')
for (const entry of THEME_PRESET_DOCS) {
  const result = validateTheme(entry.doc)
  check(result.ok, `preset ${entry.id} is a complete valid document${result.ok ? '' : `: ${result.errors[0]}`}`)
  check(entry.doc.v === THEME_VERSION, `preset ${entry.id} is v${THEME_VERSION}`)
}
check(THEME_PRESET_DOCS.filter((entry) => entry.doc.mode === 'light').length >= 3, 'presets cover light art directions, not only dark')
check(presetDoc('archive')?.mode === 'light' && presetDoc('archive')?.icons === 'soft', 'Archive is a light paper document')
check(presetDoc('signal')?.density === 'compact' && presetDoc('signal')?.color.accent === '#B6FF3B', 'Signal carries its own density and accent')
check(
  presetDoc('marble')?.wallpaper.id === 'wall-blue-marble' && presetDoc('marble')?.type.families.display === 'instrument-serif',
  'Blue Marble pairs its photographic wallpaper with a serif display face',
)
check(
  presetDoc('terracotta')?.mode === 'light' &&
    presetDoc('terracotta')?.wallpaper.id === 'pattern-concentric' &&
    presetDoc('terracotta')?.type.families.display === 'fraunces',
  'Terracotta is a warm light pattern with Fraunces headings',
)

const presetStorage = memoryThemeStorage()
const presetBase = loadThemeState(presetStorage, settings)
const presetState = writeThemeDoc(presetBase, 'cover', presetDoc('terminal'), presetStorage)
const presetDocResolved = resolveTheme(presetState, 'cover')
check(presetDocResolved.color.accent === '#62F3C3' && presetDocResolved.geometry.corner === 'square', 'a preset applied through the store replaces the look')
check(presetDocResolved.icons === 'pixel' && presetDocResolved.density === 'airy', 'a preset carries icons and density too')
check(settingsFromTheme(presetDocResolved).accent === '#62F3C3', 'a preset write mirrors the legacy settings')
check(resolveTheme(presetState, 'global').color.accent === settings.accent, 'a preset applied to a surface leaves global alone')
const presetReset = resetThemeState(presetState, 'cover', presetStorage, settings.theme)
check(presetStorage.getItem(THEME_KEYS.cover) === null, 'reset after a preset removes the override')
check(resolveTheme(presetReset, 'cover').color.accent === resolveTheme(presetReset, 'global').color.accent, 'reset after a preset inherits the global look')

/* 9. The Studio write path: a multi-token patch on a surface scope */
const studioStorage = memoryThemeStorage()
const studioState = writeThemeDoc(
  loadThemeState(studioStorage, settings),
  'cover',
  {
    color: { accent: '#4BE0A8', state: { hover: 0.12 } },
    geometry: { radii: { tile: 52 } },
    type: { families: { sans: 'display' }, scale: 1.2 },
    density: 'compact',
    motion: { reduced: true },
    principles: { contrast: 'high' },
    icons: 'pixel',
    mode: 'light',
    direction: 'rtl',
    wallpaper: { id: 'rings', dim: 30 },
  },
  studioStorage,
)
const studioDoc = resolveTheme(studioState, 'cover')
check(studioDoc.mode === 'light' && studioDoc.direction === 'rtl', 'the Studio write path persists appearance mode and direction in the scope document')
const studioReloaded = resolveTheme(loadThemeState(studioStorage, settings), 'cover')
check(studioReloaded.mode === 'light' && studioReloaded.direction === 'rtl', 'appearance mode and direction survive a reload from the scope document')
const studioVars = themeVariables(studioDoc)
check(studioVars['--accent'] === '#4BE0A8' && studioVars['--radius-tile'] === '52px', 'a Studio-shaped patch reaches the resolver')
check(studioVars['--state-hover'] === '0.12' && studioVars['--font-scale'] === '1.2', 'Studio state and type tokens reach the resolver')
check(studioVars['--wallpaper-dim'] === '30' && studioVars['--ui-font'] === 'var(--font-display)', 'Studio wallpaper and family tokens reach the resolver')
const studioAttrs = themeAttributes(studioDoc)
check(studioAttrs['data-contrast'] === 'high' && studioAttrs['data-font'] === 'display', 'Studio writes contrast and family attributes')
const studioMirror = settingsFromTheme(studioDoc)
check(studioMirror.gridGap === 8 && studioMirror.gridCols === 3 && studioMirror.motion === false && studioMirror.iconStyle === 'pixel', 'Studio density, grid, motion and icons mirror into settings')
check(
  studioMirror.iconSize === 'large' && studioMirror.iconShape === 'rounded' && studioMirror.appLabelScale === 1.2 && studioMirror.appLabels === true,
  'Studio Home layout tokens mirror into settings',
)
check(studioMirror.contrast === 'high' && studioMirror.wallDim === 30 && studioMirror.wallpaper === 'rings', 'Studio contrast and wallpaper mirror into settings')
check(
  themeMatchesSettings(studioDoc, { ...settings, theme: 'light', accent: '#4BE0A8', fontScale: 1.2, wallpaper: 'rings', wallDim: 30, contrast: 'high' }),
  'the Studio document and its mirrored settings agree',
)
const studioReset = resetThemeState(studioState, 'cover', studioStorage, settings.theme)
check(resolveTheme(studioReset, 'cover').color.accent === resolveTheme(studioReset, 'global').color.accent, 'resetting a Studio scope falls back to the global document')

/* 10. Editing the other screen's scope mirrors into its own settings key */
const mirrorStorage = memoryThemeStorage()
mirrorStorage.setItem(SETTINGS_KEYS.main, JSON.stringify({ theme: 'dark', accent: '#111111', clockFace: 'orbit' }))
mirrorSurfaceSettings(mirrorStorage, 'main', { accent: '#7A5CFF', contrast: 'high' })
const mirroredMain = JSON.parse(mirrorStorage.getItem(SETTINGS_KEYS.main))
check(mirroredMain.accent === '#7A5CFF' && mirroredMain.contrast === 'high', 'a cross-surface Studio write mirrors into that surface\'s settings')
check(mirroredMain.clockFace === 'orbit', 'the cross-surface mirror keeps unrelated settings')
check(mirrorStorage.getItem(SETTINGS_KEYS.cover) === null, 'mirroring the inner surface never writes the cover settings')


/* 11. Theme packs round-trip and reject invalid documents before writing */
const packRaw = exportThemePack(studioDoc)
const packed = parseThemePack(packRaw)
check(packed.ok && packed.doc.color.accent === studioDoc.color.accent, 'a theme pack round-trips its document')
check(packed.ok && exportThemePack(packed.doc) === packRaw, 'a parsed pack exports byte-identically')
check(
  packed.ok && packed.doc.layout?.iconSize === 'large' && packed.doc.layout?.appLabelScale === 1.2,
  'a theme pack round-trips the Home layout tokens',
)
check(!parseThemePack('not json').ok, 'a non-JSON pack is rejected')
check(!parseThemePack(JSON.stringify({ kind: 'other', v: 1, document: studioDoc })).ok, 'a file that is not a Lumen pack is rejected')
check(!parseThemePack(JSON.stringify({ kind: 'lumen.theme-pack', v: 99, document: studioDoc })).ok, 'an unsupported pack version is rejected')
const scenePackRaw = exportThemePack(signal)
const scenePacked = parseThemePack(scenePackRaw)
check(
  scenePacked.ok && scenePacked.doc.scene?.layers?.length === signal.scene.layers.length,
  'a theme pack round-trips the scene layer list',
)
check(scenePacked.ok && scenePacked.doc.scene?.layers?.some((layer) => layer.kind === 'media'), 'the packed scene keeps its media layer')

const sceneStorage = memoryThemeStorage()
const sceneState = writeThemeDoc(loadThemeState(sceneStorage, settings), 'cover', signal, sceneStorage)
const resolvedScene = resolveTheme(sceneState, 'cover')
check(resolvedScene.scene?.name === 'Signal board', 'a scene write resolves through the surface cascade')
check(resolvedScene.scene?.layers?.length === signal.scene.layers.length, 'a scene write keeps every authored layer')
check(resolvedScene.lock === undefined, 'a Home scene write does not invent a lock composition')
const badPack = { ...studioDoc, type: { ...studioDoc.type, scale: 4 } }
const badPackResult = parseThemePack(JSON.stringify({ kind: 'lumen.theme-pack', v: 1, document: badPack }))
check(!badPackResult.ok && badPackResult.error.includes('type.scale'), 'an out-of-range pack names the failing token')
check(!parseThemePack('x'.repeat(PACK_LIMITS.maxChars + 1)).ok, 'a pack larger than the character limit is rejected before parsing')
let deep = {}
for (let index = 0; index < PACK_LIMITS.maxDepth + 2; index += 1) deep = { next: deep }
check(!parseThemePack(JSON.stringify({ kind: 'lumen.theme-pack', v: 1, document: { ...studioDoc, futureField: deep } })).ok, 'a deeply nested pack is rejected')
const protoPack = '{"kind":"lumen.theme-pack","v":1,"document":{"__proto__":{"polluted":true}}}'
check(!parseThemePack(protoPack).ok && parseThemePack(protoPack).error.includes('__proto__'), 'a prototype key is rejected by name')
check({}.polluted === undefined, 'a rejected prototype key does not pollute Object.prototype')

const badFamily = themeDefaults('dark')
badFamily.type.families.sans = 'not-a-bundled-font'
check(!validateTheme(badFamily).ok, 'a font outside the bundled shelf is rejected')
const badWallpaper = themeDefaults('dark')
badWallpaper.wallpaper.id = 'file:///etc/passwd'
check(!validateTheme(badWallpaper).ok, 'a wallpaper outside the bundled shelf is rejected')
const svgWallpaper = themeDefaults('dark')
svgWallpaper.wallpaper = { id: 'custom', dim: 12, custom: 'data:image/svg+xml;base64,PHN2Zy8+' }
check(!validateTheme(svgWallpaper).ok, 'an SVG custom wallpaper is rejected')
check(validateTheme({ ...themeDefaults('dark'), wallpaper: { id: 'custom', dim: 12, custom: 'data:image/png;base64,AAAA' } }).ok, 'a PNG custom wallpaper remains valid')

/* 12. Design lint covers the token-level mistakes */
check(lintTheme(themeDefaults('dark')).length === 0 && lintTheme(themeDefaults('light')).length === 0, 'the default documents have no lint warnings')
const lintBase = themeDefaults('dark')
const contrastLint = lintTheme({ ...lintBase, color: { ...lintBase.color, accent: '#101010' } })
check(contrastLint.some((warning) => warning.id === 'contrast'), 'a dark accent on the dark canvas raises the contrast warning')
const denseLint = lintTheme({
  ...lintBase,
  density: 'compact',
  spacing: { ...lintBase.spacing, unit: 2, margin: 4 },
  geometry: { ...lintBase.geometry, ruleOpacity: 0.02 },
  color: { ...lintBase.color, state: { ...lintBase.color.state, hover: 0 } },
})
check(
  ['targets', 'margin', 'hairlines', 'state'].every((id) => denseLint.some((warning) => warning.id === id)),
  `dense spacing raises targets, margin, hairlines and state warnings: ${denseLint.map((warning) => warning.id).join(',')}`,
)
check(
  lintTheme({ ...lintBase, motion: { ...lintBase.motion, speed: 0 } }).some((warning) => warning.id === 'motion' && warning.severity === 'info'),
  'zero speed without reduced motion is reported as info',
)

/* 13. OS -> user -> app cascade, app clear-to-inherit and reload persistence */
const layeredStorage = memoryThemeStorage()
const osState = writeThemeDoc(
  loadThemeState(layeredStorage, settings),
  'global',
  { color: { accent: '#3366FF' }, wallpaper: { id: 'mono', dim: 12 } },
  layeredStorage,
)
const userState = writeThemeDoc(
  osState,
  'cover',
  { color: { accent: '#22AA44' }, wallpaper: { id: 'rings', dim: 22 } },
  layeredStorage,
)
const appState = writeThemeDoc(
  userState,
  appScope('notes'),
  { color: { accent: '#FF3366' }, wallpaper: { id: 'grid', dim: 44 } },
  layeredStorage,
  'cover',
)
check(isAppScope(appScope('notes')), 'an app scope carries its app id')
check(resolveTheme(appState, 'global').color.accent.toLowerCase() === '#3366ff', 'the OS layer resolves alone')
check(resolveTheme(appState, 'cover').color.accent.toLowerCase() === '#22aa44', 'the user layer wins over OS')
check(
  resolveTheme(appState, appScope('notes'), 'cover').color.accent.toLowerCase() === '#ff3366',
  'the app layer wins over user and OS',
)
check(resolveTheme(appState, appScope('notes'), 'cover').wallpaper.id === 'grid', 'the app layer wins the wallpaper choice too')
check(resolveTheme(appState, appScope('notes'), 'cover').wallpaper.dim === 44, 'the app document keeps its own dim')
check(
  resolveTheme(appState, appScope('notes'), 'main').color.accent.toLowerCase() === '#ff3366',
  'a stored app override wins on either surface',
)
check(
  resolveTheme(appState, appScope('missing'), 'cover').color.accent.toLowerCase() === '#22aa44',
  'an app without an override inherits the user layer',
)
check(
  resolveTheme(appState, appScope('missing'), 'main').color.accent.toLowerCase() === '#3366ff',
  'an app without an override on a user-less surface falls back to OS',
)
const layers = appearanceLayers(appState, 'cover', 'notes')
check(
  layers.os.color.accent.toLowerCase() === '#3366ff' &&
    layers.user?.color.accent.toLowerCase() === '#22aa44' &&
    layers.app?.color.accent.toLowerCase() === '#ff3366',
  'appearanceLayers exposes the OS, user and app documents',
)
check(
  cascadeAppearance({ os: layers.os, user: layers.user }).color.accent.toLowerCase() === '#22aa44',
  'cascadeAppearance applies OS then user',
)
check(JSON.parse(layeredStorage.getItem(APP_THEME_INDEX)).includes('notes'), 'the app index records the override key')
check(layeredStorage.getItem(appThemeKey('notes')) !== null, 'the app document is stored under its own key')
check(
  JSON.parse(layeredStorage.getItem(THEME_KEYS.cover)).color.accent.toLowerCase() === '#22aa44',
  'an app write leaves the user document alone',
)
const reloadedLayers = loadThemeState(layeredStorage, settings)
check(reloadedLayers.apps.notes?.color.accent.toLowerCase() === '#ff3366', 'an app override survives a reload')
check(resolveTheme(reloadedLayers, appScope('notes'), 'cover').wallpaper.id === 'grid', 'the reloaded app override still wins')
const clearedApp = resetThemeState(reloadedLayers, appScope('notes'), layeredStorage, settings.theme)
check(layeredStorage.getItem(appThemeKey('notes')) === null, 'clearing the app override removes its key')
check(!JSON.parse(layeredStorage.getItem(APP_THEME_INDEX)).includes('notes'), 'clearing the app override drops it from the index')
check(
  resolveTheme(clearedApp, appScope('notes'), 'cover').color.accent.toLowerCase() === '#22aa44',
  'a cleared app override returns the user value',
)
const clearedUser = resetThemeState(clearedApp, 'cover', layeredStorage, settings.theme)
check(
  resolveTheme(clearedUser, appScope('notes'), 'cover').color.accent.toLowerCase() === '#3366ff',
  'clearing user as well falls back to OS',
)

if (errors.length) {
  console.error(`FAIL ${errors.length} theme contract problem(s):`)
  for (const error of errors) console.error(`  ✗ ${error}`)
  process.exit(1)
}
console.log(`OK: ${passes.length} theme contract checks passed (defaults, validator, migration, store, cascade, presets, Studio write path, write-through, resolver)`)
