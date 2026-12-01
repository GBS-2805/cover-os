import { dateKey, parseClock, relativeTime } from './format'
import type {
  AppDef,
  CalendarEvent,
  Note,
  OSNotification,
  Photo,
  SystemState,
  Thread,
  Track,
} from '../types'

export interface Suggestion {
  key: string
  appId: string
  label: string
  detail: string
}

/**
 * Rank a small set of next actions from whatever data this surface really has.
 * The browser demo supplies sample calendar/message/note/photo data; the native
 * build supplies installed apps, the real notification feed, the active media
 * session and whatever notes/events the user created. Nothing here invents a
 * track, notification, photo or message to fill the drawer.
 */
export function buildSuggestions({
  events,
  threads,
  notes,
  photos,
  sys,
  playing,
  hasMedia,
  track,
  notifications,
  apps,
  recentApps,
  now,
}: {
  events: CalendarEvent[]
  threads: Thread[]
  notes: Note[]
  photos: Photo[]
  sys: SystemState
  playing: boolean
  hasMedia: boolean
  track: Track | null
  notifications: OSNotification[]
  apps: AppDef[]
  recentApps: string[]
  now: Date
}): Suggestion[] {
  const out: Suggestion[] = []
  const usedApps = new Set<string>()
  const add = (item: Suggestion) => {
    if (usedApps.has(item.appId)) return
    usedApps.add(item.appId)
    out.push(item)
  }
  const today = dateKey(now)
  const minutes = now.getHours() * 60 + now.getMinutes()

  const next = events
    .filter((event) => event.date === today)
    .map((event) => {
      const clock = parseClock(event.time)
      return { event, at: clock.h * 60 + clock.m }
    })
    .filter((entry) => entry.at >= minutes - 15)
    .sort((a, b) => a.at - b.at)[0]

  if (next && next.at - minutes <= 180) {
    const diff = next.at - minutes
    add({
      key: 'event',
      appId: 'calendar',
      label: next.event.title,
      detail: diff <= 0 ? `Happening now · ${next.event.place}` : `In ${diff} min · ${next.event.place}`,
    })
  }

  const unread = threads
    .map((thread) => ({ thread, last: thread.messages[thread.messages.length - 1] }))
    .filter((entry) => entry.last?.from === 'them')
    .sort((a, b) => b.last.at - a.last.at)[0]

  if (unread && now.getTime() - unread.last.at < 6 * 3_600_000) {
    add({
      key: 'message',
      appId: 'messages',
      label: `Reply to ${unread.thread.name}`,
      detail: unread.last.text.length > 54 ? `${unread.last.text.slice(0, 54)}…` : unread.last.text,
    })
  }

  if (sys.battery != null && sys.battery <= 25) {
    add({ key: 'battery', appId: 'settings', label: `Battery at ${sys.battery}%`, detail: 'Open power settings' })
  }

  if (hasMedia && !playing && track && track.id !== 'none') {
    add({
      key: 'music',
      appId: 'music',
      label: `Resume ${track.title}`,
      detail: track.artist ? `${track.artist} · Paused` : 'Paused media session',
    })
  }

  const notification = [...notifications]
    .filter((item) => apps.some((app) => app.id === item.appId))
    .sort((a, b) => b.at - a.at)[0]
  if (notification) {
    const app = apps.find((entry) => entry.id === notification.appId)
    add({
      key: 'notification',
      appId: notification.appId,
      label: `Open ${app?.name ?? notification.appName ?? 'notification'}`,
      detail: notification.title?.trim() || 'New notification',
    })
  }

  const hour = now.getHours()
  if (hour >= 21 || hour < 6) {
    add({ key: 'winddown', appId: 'breathe', label: 'Wind down', detail: 'Four rounds of 4·4·6·2 breathing' })
  } else {
    const note = notes.find((item) => item.pinned) ?? notes[0]
    if (note) {
      const edited = relativeTime(note.updated)
      add({
        key: 'note',
        appId: 'notes',
        label: note.title || 'Pinned note',
        detail: edited === 'now' ? 'Edited just now' : `Edited ${edited} ago`,
      })
    }
  }

  if (out.length < 3 && photos.length > 0) {
    add({
      key: 'photos',
      appId: 'photos',
      label: 'Recent shots',
      detail: `${photos.length} capture${photos.length === 1 ? '' : 's'} on this device`,
    })
  }

  if (out.length < 3) {
    const recent = recentApps
      .map((id) => apps.find((app) => app.id === id))
      .find((app): app is AppDef => Boolean(app))
    const fallback = recent ?? apps.find((app) => app.id !== 'settings') ?? apps[0]
    if (fallback) {
      add({
        key: `app-${fallback.id}`,
        appId: fallback.id,
        label: recent ? `Continue with ${fallback.name}` : `Open ${fallback.name}`,
        detail: recent ? 'Recently opened on this screen' : 'From your available apps',
      })
    }
  }

  return out.slice(0, 3)
}
