/**
 * The L0 fixture corpus: documents that every lane tests against before any
 * composition UI exists. Gates consume this module; nothing in the shell does,
 * so the corpus never ships in the app bundle.
 */
import type { LayoutDoc, PackManifest } from '../../contracts/documents'
import type { WidgetReference } from '../../schema/widget'
import asymmetric from './layout-asymmetric.json'
import stress from './layout-stress-16x32.json'
import atlas from './widget-atlas.json'
import packArchive from './pack-archive.json'
import packSignal from './pack-signal.json'
import packCatalogue from './pack-catalogue.json'
import packMotionStudy from './pack-motion-study.json'

export const LAYOUT_FIXTURES: Record<string, LayoutDoc> = {
  asymmetric: asymmetric as unknown as LayoutDoc,
  'stress-16x32': stress as unknown as LayoutDoc,
}

export const WIDGET_ATLAS: readonly WidgetReference[] = atlas.widgets as readonly WidgetReference[]

export const PACK_FIXTURES: readonly PackManifest[] = [
  packArchive,
  packSignal,
  packCatalogue,
  packMotionStudy,
] as unknown as readonly PackManifest[]

export const FIXTURE_SUMMARY = {
  layouts: Object.keys(LAYOUT_FIXTURES).length,
  widgets: WIDGET_ATLAS.length,
  packs: PACK_FIXTURES.length,
} as const
