/**
 * Widget-atlas lookup for composition.
 *
 * A layer names a widget id and may name a size class. If the id exists in the
 * atlas corpus the layer renders that reference at the requested class (or the
 * reference's own class); an id the atlas does not know still renders —
 * `widgetDefaults` is the fallback, reported as such so diagnostics can say a
 * layer is unresolved.
 */
import type { WidgetDoc, WidgetSize } from '../contracts/documents'
import atlasCorpus from '../fixtures/documents/widget-atlas.json'
import { widgetDefaults, type WidgetReference } from '../schema/widget'

export interface ResolvedWidget {
  doc: WidgetDoc
  source: 'atlas' | 'defaults'
}

export const ATLAS_SIZE_CLASSES = ['small', 'medium', 'large', 'lock'] as const satisfies readonly WidgetSize[]

/** Only the atlas corpus ships with the shell; the rest of the fixture set is gate-only. */
const WIDGET_ATLAS = atlasCorpus.widgets as readonly WidgetReference[]

const ATLAS = new Map<string, WidgetReference>(WIDGET_ATLAS.map((entry) => [entry.id, entry]))

export function resolveWidgetRef(id: string, size?: WidgetSize): ResolvedWidget {
  const reference = ATLAS.get(id)
  if (reference) return { doc: widgetDefaults(size ? { ...reference, size } : reference), source: 'atlas' }
  return { doc: widgetDefaults({ id, name: id, ...(size ? { size } : {}) }), source: 'defaults' }
}

export function isAtlasWidget(id: string): boolean {
  return ATLAS.has(id)
}

/** Every atlas reference painted at every size class, in a stable order. */
export function atlasVariants(): { id: string; size: WidgetSize }[] {
  return ATLAS_SIZE_CLASSES.flatMap((size) => WIDGET_ATLAS.map((entry) => ({ id: entry.id, size })))
}
