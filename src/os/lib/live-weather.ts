/**
 * One live weather reading for the home sheet.
 *
 * The editorial Home used to print a fixture city, so a page that looked finished
 * still read "Lisbon / 22°" on every device in every season. This reads the current
 * conditions for the device's own time zone — no account, no permission prompt, no
 * position tracking — and keeps the answer for twenty minutes.
 *
 * Everything here is allowed to fail. A device with no network, an unknown zone or
 * an unreadable payload reports `unavailable`, and the sheet says so rather than
 * inventing a temperature. The endpoint is Open-Meteo, which needs no key; the
 * request carries only the zone's city coordinates, never a fix from the device.
 */
import { useEffect, useState } from 'react'

export interface WeatherReading {
  place: string
  temp: number
  hi: number
  lo: number
  label: string
  /** Epoch ms of the observation, for "updated" copy. */
  at: number
}

export type WeatherStatus = 'loading' | 'ready' | 'unavailable'

export interface WeatherView {
  status: WeatherStatus
  reading: WeatherReading | null
}

const ENDPOINT = 'https://api.open-meteo.com/v1/forecast'
const CACHE_KEY = 'lumen.weather.reading.v1'
const FRESH_MS = 20 * 60 * 1000
const TIMEOUT_MS = 7000

interface Zone {
  place: string
  lat: number
  lon: number
}

/** The zones a phone is likely to be set to, with the city the reading is for. */
const ZONES: Record<string, Zone> = {
  'Europe/Lisbon': { place: 'Lisbon', lat: 38.72, lon: -9.14 },
  'Europe/London': { place: 'London', lat: 51.51, lon: -0.13 },
  'Europe/Dublin': { place: 'Dublin', lat: 53.35, lon: -6.26 },
  'Europe/Paris': { place: 'Paris', lat: 48.86, lon: 2.35 },
  'Europe/Madrid': { place: 'Madrid', lat: 40.42, lon: -3.7 },
  'Europe/Barcelona': { place: 'Barcelona', lat: 41.39, lon: 2.17 },
  'Europe/Berlin': { place: 'Berlin', lat: 52.52, lon: 13.4 },
  'Europe/Munich': { place: 'Munich', lat: 48.14, lon: 11.58 },
  'Europe/Amsterdam': { place: 'Amsterdam', lat: 52.37, lon: 4.9 },
  'Europe/Brussels': { place: 'Brussels', lat: 50.85, lon: 4.35 },
  'Europe/Rome': { place: 'Rome', lat: 41.9, lon: 12.5 },
  'Europe/Milan': { place: 'Milan', lat: 45.46, lon: 9.19 },
  'Europe/Vienna': { place: 'Vienna', lat: 48.21, lon: 16.37 },
  'Europe/Zurich': { place: 'Zurich', lat: 47.38, lon: 8.54 },
  'Europe/Stockholm': { place: 'Stockholm', lat: 59.33, lon: 18.07 },
  'Europe/Oslo': { place: 'Oslo', lat: 59.91, lon: 10.75 },
  'Europe/Copenhagen': { place: 'Copenhagen', lat: 55.68, lon: 12.57 },
  'Europe/Helsinki': { place: 'Helsinki', lat: 60.17, lon: 24.94 },
  'Europe/Warsaw': { place: 'Warsaw', lat: 52.23, lon: 21.01 },
  'Europe/Prague': { place: 'Prague', lat: 50.08, lon: 14.44 },
  'Europe/Budapest': { place: 'Budapest', lat: 47.5, lon: 19.04 },
  'Europe/Athens': { place: 'Athens', lat: 37.98, lon: 23.73 },
  'Europe/Istanbul': { place: 'Istanbul', lat: 41.01, lon: 28.98 },
  'Europe/Kyiv': { place: 'Kyiv', lat: 50.45, lon: 30.52 },
  'Europe/Moscow': { place: 'Moscow', lat: 55.76, lon: 37.62 },
  'America/New_York': { place: 'New York', lat: 40.71, lon: -74.01 },
  'America/Chicago': { place: 'Chicago', lat: 41.88, lon: -87.63 },
  'America/Denver': { place: 'Denver', lat: 39.74, lon: -104.99 },
  'America/Phoenix': { place: 'Phoenix', lat: 33.45, lon: -112.07 },
  'America/Los_Angeles': { place: 'Los Angeles', lat: 34.05, lon: -118.24 },
  'America/Toronto': { place: 'Toronto', lat: 43.65, lon: -79.38 },
  'America/Vancouver': { place: 'Vancouver', lat: 49.28, lon: -123.12 },
  'America/Mexico_City': { place: 'Mexico City', lat: 19.43, lon: -99.13 },
  'America/Bogota': { place: 'Bogotá', lat: 4.71, lon: -74.07 },
  'America/Lima': { place: 'Lima', lat: -12.05, lon: -77.04 },
  'America/Santiago': { place: 'Santiago', lat: -33.45, lon: -70.67 },
  'America/Sao_Paulo': { place: 'São Paulo', lat: -23.55, lon: -46.63 },
  'America/Argentina/Buenos_Aires': { place: 'Buenos Aires', lat: -34.6, lon: -58.38 },
  'Africa/Cairo': { place: 'Cairo', lat: 30.04, lon: 31.24 },
  'Africa/Lagos': { place: 'Lagos', lat: 6.52, lon: 3.38 },
  'Africa/Nairobi': { place: 'Nairobi', lat: -1.29, lon: 36.82 },
  'Africa/Johannesburg': { place: 'Johannesburg', lat: -26.2, lon: 28.05 },
  'Africa/Casablanca': { place: 'Casablanca', lat: 33.57, lon: -7.59 },
  'Asia/Jerusalem': { place: 'Jerusalem', lat: 31.77, lon: 35.21 },
  'Asia/Dubai': { place: 'Dubai', lat: 25.2, lon: 55.27 },
  'Asia/Karachi': { place: 'Karachi', lat: 24.86, lon: 67.01 },
  'Asia/Kolkata': { place: 'Delhi', lat: 28.61, lon: 77.21 },
  'Asia/Dhaka': { place: 'Dhaka', lat: 23.81, lon: 90.41 },
  'Asia/Bangkok': { place: 'Bangkok', lat: 13.76, lon: 100.5 },
  'Asia/Jakarta': { place: 'Jakarta', lat: -6.21, lon: 106.85 },
  'Asia/Singapore': { place: 'Singapore', lat: 1.35, lon: 103.82 },
  'Asia/Hong_Kong': { place: 'Hong Kong', lat: 22.32, lon: 114.17 },
  'Asia/Shanghai': { place: 'Shanghai', lat: 31.23, lon: 121.47 },
  'Asia/Taipei': { place: 'Taipei', lat: 25.03, lon: 121.57 },
  'Asia/Seoul': { place: 'Seoul', lat: 37.57, lon: 126.98 },
  'Asia/Tokyo': { place: 'Tokyo', lat: 35.68, lon: 139.69 },
  'Australia/Sydney': { place: 'Sydney', lat: -33.87, lon: 151.21 },
  'Australia/Melbourne': { place: 'Melbourne', lat: -37.81, lon: 144.96 },
  'Australia/Brisbane': { place: 'Brisbane', lat: -27.47, lon: 153.03 },
  'Australia/Perth': { place: 'Perth', lat: -31.95, lon: 115.86 },
  'Pacific/Auckland': { place: 'Auckland', lat: -36.85, lon: 174.76 },
}

export function resolvedZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

/** The city the reading is for, or null when the zone has no coordinates here. */
export function zoneFor(zone = resolvedZone()): Zone | null {
  return ZONES[zone] ?? null
}

/** WMO weather code to the sheet's own wording. An unlisted code is reported, not guessed. */
export function conditionLabel(code: number): string {
  if (code === 0) return 'Clear sky'
  if (code === 1) return 'Mainly clear'
  if (code === 2) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code === 45 || code === 48) return 'Fog'
  if (code >= 51 && code <= 57) return 'Drizzle'
  if (code >= 61 && code <= 67) return 'Rain'
  if (code >= 71 && code <= 77) return 'Snow'
  if (code >= 80 && code <= 82) return 'Showers'
  if (code === 85 || code === 86) return 'Snow showers'
  if (code >= 95) return 'Thunderstorm'
  return 'Not reported'
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** A stored reading, only when it is still fresh; anything malformed is no reading. */
export function readCachedReading(now = Date.now()): WeatherReading | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WeatherReading>
    if (typeof parsed.place !== 'string' || !parsed.place) return null
    const temp = finite(parsed.temp)
    const hi = finite(parsed.hi)
    const lo = finite(parsed.lo)
    const at = finite(parsed.at)
    if (temp == null || hi == null || lo == null || at == null) return null
    if (now - at > FRESH_MS) return null
    return { place: parsed.place, temp, hi, lo, at, label: typeof parsed.label === 'string' ? parsed.label : 'Not reported' }
  } catch {
    return null
  }
}

function storeReading(reading: WeatherReading): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(reading))
  } catch {
    // A refused write only costs the next read a request.
  }
}

async function fetchReading(zone: Zone): Promise<WeatherReading> {
  const url =
    `${ENDPOINT}?latitude=${zone.lat}&longitude=${zone.lon}` +
    '&current=temperature_2m,weather_code' +
    '&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto'
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
    if (!response.ok) throw new Error(`weather ${response.status}`)
    const payload: unknown = await response.json()
    const body = payload as {
      current?: { temperature_2m?: unknown; weather_code?: unknown; time?: unknown }
      daily?: { temperature_2m_max?: unknown[]; temperature_2m_min?: unknown[] }
      utc_offset_seconds?: unknown
    }
    const temp = finite(body.current?.temperature_2m)
    const hi = finite(body.daily?.temperature_2m_max?.[0])
    const lo = finite(body.daily?.temperature_2m_min?.[0])
    if (temp == null || hi == null || lo == null) throw new Error('weather payload incomplete')
    const code = finite(body.current?.weather_code)
    const offset = finite(body.utc_offset_seconds)
    const observed = typeof body.current?.time === 'string' ? Date.parse(`${body.current.time}Z`) : Number.NaN
    const at = Number.isFinite(observed) && offset != null ? observed - offset * 1000 : Date.now()
    return {
      place: zone.place,
      temp,
      hi,
      lo,
      label: conditionLabel(code ?? -1),
      at,
    }
  } finally {
    window.clearTimeout(timer)
  }
}

/** The reading view the sheet renders: a fresh cache first, then one request. */
export function useLiveWeather(): WeatherView {
  const [view, setView] = useState<WeatherView>(() => {
    const cached = readCachedReading()
    return cached ? { status: 'ready', reading: cached } : { status: 'loading', reading: null }
  })

  useEffect(() => {
    if (view.status === 'ready') return
    let live = true
    const zone = zoneFor()
    if (!zone) {
      setView({ status: 'unavailable', reading: null })
      return
    }
    fetchReading(zone)
      .then((reading) => {
        if (!live) return
        storeReading(reading)
        setView({ status: 'ready', reading })
      })
      .catch(() => {
        if (live) setView({ status: 'unavailable', reading: null })
      })
    return () => {
      live = false
    }
  }, [view.status])

  return view
}

/** "Updated 11:30" in the device's own clock; used by the sheet's foot rail. */
export function updatedLabel(reading: WeatherReading, time24: boolean): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: !time24 }).format(reading.at)
}
