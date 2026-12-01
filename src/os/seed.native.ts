import type { CalendarEvent, Note, OSNotification, Photo, Thread } from './types'

/** Native build: no sample notifications, events, notes, photos or threads. */
export const seededNotifications = (_now: number): OSNotification[] => []
export const seedEvents = (): CalendarEvent[] => []
export const demoNotes = (): Note[] => []
export const demoPhotos = (): Photo[] => []
export const seedThreads = (_now: number): Thread[] => []
