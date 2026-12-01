import type { Note, OSNotification, Photo, Thread } from './types'

export { seedEvents, seededNotifications } from './data'

/** Sample library content for the browser demo. The native build aliases this
 * module to seed.native.ts, whose providers start empty. */
export const demoNotes = (): Note[] => [
  {
    id: 'note-1',
    title: 'Cover screen',
    body: 'Edge to edge, 4.1 inches of glass.\nMake the glance count.',
    pinned: true,
    updated: Date.now() - 1000 * 60 * 60 * 20,
  },
  {
    id: 'note-2',
    title: 'Groceries',
    body: 'Olive oil\nSourdough\nFigs\nCoffee beans\nSea salt',
    pinned: false,
    updated: Date.now() - 1000 * 60 * 60 * 40,
  },
]

export const demoPhotos = (): Photo[] => [
  { id: 'p1', kind: 'art', art: 'dusk', created: Date.now() - 1000 * 60 * 60 * 30 },
  { id: 'p2', kind: 'art', art: 'petal', created: Date.now() - 1000 * 60 * 60 * 26 },
  { id: 'p3', kind: 'art', art: 'grain', created: Date.now() - 1000 * 60 * 60 * 8 },
  { id: 'p4', kind: 'art', art: 'rings', created: Date.now() - 1000 * 60 * 60 * 3 },
]

export const seedThreads = (now: number): Thread[] => [
  {
    id: 'maya',
    name: 'Maya',
    initials: 'M',
    tone: '#FF7BC4',
    messages: [
      { id: 'm1', from: 'them', text: 'Are we still on for 8 tonight?', at: now - 1000 * 60 * 24 },
      { id: 'm2', from: 'me', text: 'Yes — booking the corner table.', at: now - 1000 * 60 * 18 },
      { id: 'm3', from: 'them', text: 'Perfect. Bringing the prints to show you 🖤', at: now - 1000 * 60 * 12 },
    ],
  },
  {
    id: 'alex',
    name: 'Alex Rivera',
    initials: 'AR',
    tone: '#54AEFF',
    messages: [
      { id: 'a1', from: 'them', text: 'Sent you the photos from yesterday.', at: now - 1000 * 60 * 60 * 3 },
      { id: 'a2', from: 'them', text: 'The light on the last set is unreal.', at: now - 1000 * 60 * 60 * 3 + 40000 },
    ],
  },
  {
    id: 'studio',
    name: 'Studio',
    initials: 'ST',
    tone: '#4BE0A8',
    messages: [
      { id: 's1', from: 'them', text: 'Design review moved to 10:30, same room.', at: now - 1000 * 60 * 60 * 5 },
      { id: 's2', from: 'them', text: 'Bring the cover screen flows.', at: now - 1000 * 60 * 60 * 4 },
    ],
  },
  {
    id: 'sam',
    name: 'Sam Okafor',
    initials: 'SO',
    tone: '#FFC24A',
    messages: [{ id: 'o1', from: 'them', text: 'That flip phone OS is ridiculous. In a good way.', at: now - 1000 * 60 * 60 * 30 }],
  },
]

export type { OSNotification }
