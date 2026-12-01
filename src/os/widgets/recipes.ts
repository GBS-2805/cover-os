/**
 * L2: four real cards rebuilt as documents.
 *
 * These are the documents the composition path renders today, replacing the
 * legacy cards by id. They are authored like any other WidgetDoc — blocks and
 * bindings only, no values — so the same document can be painted with a ready,
 * empty, loading or failing snapshot.
 */
import type { WidgetDoc } from '../contracts/documents'
import { widgetDefaults } from '../schema/widget'

const weather: WidgetDoc = {
  ...widgetDefaults({ id: 'weather', name: 'Weather', recipe: 'metric', size: 'medium' }),
  tone: 'dark',
  blocks: [
    { kind: 'label', text: 'Berlin', role: 'eyebrow' },
    { kind: 'text', role: 'display', fallback: '—', binding: { source: 'weather', field: 'tempC', format: 'number', suffix: '°' } },
    { kind: 'text', role: 'caption', fallback: 'No forecast', binding: { source: 'weather', field: 'summary', format: 'text' } },
    { kind: 'shape', shape: 'rule' },
    { kind: 'list', binding: { source: 'weather', field: 'hour', format: 'text' }, rows: 3, template: 'plain' },
  ],
}

const music: WidgetDoc = {
  ...widgetDefaults({ id: 'music', name: 'Now playing', recipe: 'photo', size: 'medium' }),
  tone: 'dark',
  blocks: [
    { kind: 'image', asset: 'wall-great-wave', fit: 'cover' },
    { kind: 'label', text: 'Now playing', role: 'eyebrow' },
    { kind: 'text', role: 'title', fallback: 'Nothing playing', binding: { source: 'media', field: 'title', format: 'text' } },
    { kind: 'text', role: 'caption', fallback: '—', binding: { source: 'media', field: 'artist', format: 'text' } },
    {
      kind: 'group',
      direction: 'row',
      gap: 8,
      align: 'between',
      blocks: [
        { kind: 'text', role: 'caption', fallback: '0:00', binding: { source: 'media', field: 'elapsed', format: 'duration' } },
        { kind: 'text', role: 'caption', fallback: '—', binding: { source: 'media', field: 'duration', format: 'duration' } },
      ],
    },
  ],
}

const calendar: WidgetDoc = {
  ...widgetDefaults({ id: 'calendar', name: 'Calendar', recipe: 'feed', size: 'large' }),
  blocks: [
    { kind: 'label', text: 'Next up', role: 'eyebrow' },
    { kind: 'text', role: 'title', fallback: 'Nothing scheduled', binding: { source: 'calendar', field: 'next', format: 'text' } },
    { kind: 'list', binding: { source: 'calendar', field: 'title', format: 'text' }, rows: 3, template: 'index' },
  ],
}

const fitness: WidgetDoc = {
  ...widgetDefaults({ id: 'fitness', name: 'Activity', recipe: 'chart', size: 'small' }),
  blocks: [
    { kind: 'label', text: 'Steps', role: 'eyebrow' },
    { kind: 'chart', variant: 'ring', binding: { source: 'usage', field: 'steps', format: 'number' }, max: 10_000 },
    { kind: 'number', binding: { source: 'usage', field: 'steps', format: 'number' } },
  ],
}

export const WIDGET_RECIPE_DOCUMENTS: readonly WidgetDoc[] = [weather, music, calendar, fitness]

const BY_ID = new Map(WIDGET_RECIPE_DOCUMENTS.map((doc) => [doc.id, doc]))

/** The document for a widget id, or null when the atlas id has no document yet. */
export function recipeWidgetDocument(id: string): WidgetDoc | null {
  return BY_ID.get(id) ?? null
}
