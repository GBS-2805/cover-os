export const pad = (n: number) => String(n).padStart(2, '0')

export function timeParts(date: Date, h24: boolean) {
  let h = date.getHours()
  const suffix = h >= 12 ? 'PM' : 'AM'
  if (!h24) {
    h = h % 12 || 12
  }
  return { hours: h24 ? pad(h) : String(h), minutes: pad(date.getMinutes()), seconds: pad(date.getSeconds()), suffix }
}

export function formatTime(date: Date, h24: boolean, seconds = false) {
  const t = timeParts(date, h24)
  return seconds ? `${t.hours}:${t.minutes}:${t.seconds}` : `${t.hours}:${t.minutes}`
}

export function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(date)
}

export function shortDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(date)
}

export const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function parseClock(value: string) {
  const [h, m] = value.split(':').map(Number)
  return { h: h || 0, m: m || 0 }
}

export function formatClock(value: string, h24: boolean) {
  const { h, m } = parseClock(value)
  if (h24) return `${pad(h)}:${pad(m)}`
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 || 12}:${pad(m)} ${suffix}`
}

export function relativeTime(at: number, now = Date.now()) {
  const diff = Math.max(0, Math.round((now - at) / 1000))
  if (diff < 60) return 'now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m`
  if (diff < 86_400) return `${Math.floor(diff / 3600)}h`
  return `${Math.floor(diff / 86_400)}d`
}

export function duration(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}

export function zoneOffset(zone: string, date: Date) {
  const read = (name: 'shortOffset' | 'short') => {
    try {
      return new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: name })
        .formatToParts(date)
        .find((part) => part.type === 'timeZoneName')?.value
    } catch {
      // WebView 83 rejects shortOffset; short is its documented fallback.
      return undefined
    }
  }
  return read('shortOffset') ?? read('short') ?? ''
}

export function monthLabel(date: Date) {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date)
}

export function monthGrid(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1)
  const start = new Date(first)
  start.setDate(1 - first.getDay())
  return Array.from({ length: 42 }, (_, i) => {
    const day = new Date(start)
    day.setDate(start.getDate() + i)
    return day
  })
}

export const shortWeekday = (date: Date) => new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date).slice(0, 1)
export const weekday = (date: Date) => new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date)
