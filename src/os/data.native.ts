import type { CalendarEvent, OSNotification } from './types'

export type Condition = 'clear' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'night'

export interface CityWeather {
  id: string
  name: string
  country: string
  temp: number
  feels: number
  condition: Condition
  label: string
  hi: number
  lo: number
  humidity: number
  wind: number
  uv: number
  sunrise: string
  sunset: string
  hourly: { at: string; temp: number; condition: Condition; rain: number }[]
  daily: { day: string; hi: number; lo: number; condition: Condition }[]
}

/**
 * Native build stub. Sample weather and wallet cards do not exist on the
 * device, so the modules that would render them receive empty collections.
 * World-clock zones are real time zone ids and stay available.
 */
export const CITIES: CityWeather[] = []

export const seedEvents = (): CalendarEvent[] => []
export const seededNotifications = (_now: number): OSNotification[] => []

export const WORLD_CLOCKS = [
  { city: 'Lisbon', zone: 'Europe/Lisbon' },
  { city: 'London', zone: 'Europe/London' },
  { city: 'New York', zone: 'America/New_York' },
  { city: 'Tokyo', zone: 'Asia/Tokyo' },
]

export const CARDS: { id: string; name: string; digits: string; tone: [string, string]; balance: string }[] = []
