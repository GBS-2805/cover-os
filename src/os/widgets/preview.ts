/**
 * Preview snapshots for composition: the values a document card shows when no
 * live source is connected yet. Every id without a snapshot renders the empty
 * state rather than inventing data.
 */
import type { WidgetSnapshot } from './sources'

const PREVIEW: Readonly<Record<string, WidgetSnapshot>> = {
  weather: {
    state: 'ready',
    values: { tempC: 18, summary: 'Clear · feels like 17°' },
    rows: [
      { hour: 'Now', value: 18 },
      { hour: '14:00', value: 19 },
      { hour: '15:00', value: 18 },
    ],
  },
  music: {
    state: 'ready',
    values: { title: 'Soft Focus', artist: 'Nocturne', elapsed: 72, duration: 192 },
  },
  calendar: {
    state: 'ready',
    values: { next: 'Design review · 14:30' },
    rows: [
      { title: 'Design review · 14:30' },
      { title: 'Prints pickup · 17:00' },
      { title: 'Dinner · 19:30' },
    ],
  },
  fitness: { state: 'ready', values: { steps: 6240 } },
}

export function previewSnapshotFor(id: string): WidgetSnapshot {
  return PREVIEW[id] ?? { state: 'empty', values: {} }
}
