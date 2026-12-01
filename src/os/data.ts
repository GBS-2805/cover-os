import type { CalendarEvent } from './types'
import { dateKey } from './lib/format'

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

export const CITIES: CityWeather[] = [
  {
    id: 'lisbon',
    name: 'Lisbon',
    country: 'Portugal',
    temp: 22,
    feels: 24,
    condition: 'clear',
    label: 'Clear skies',
    hi: 25,
    lo: 16,
    humidity: 48,
    wind: 11,
    uv: 5,
    sunrise: '7:12',
    sunset: '17:38',
    hourly: [
      { at: 'Now', temp: 22, condition: 'clear', rain: 0 },
      { at: '11', temp: 23, condition: 'clear', rain: 0 },
      { at: '12', temp: 24, condition: 'clear', rain: 0 },
      { at: '13', temp: 25, condition: 'partly', rain: 0 },
      { at: '14', temp: 25, condition: 'partly', rain: 5 },
      { at: '15', temp: 24, condition: 'partly', rain: 5 },
      { at: '16', temp: 23, condition: 'clear', rain: 0 },
      { at: '17', temp: 21, condition: 'clear', rain: 0 },
      { at: '18', temp: 19, condition: 'night', rain: 0 },
    ],
    daily: [
      { day: 'Today', hi: 25, lo: 16, condition: 'clear' },
      { day: 'Mon', hi: 24, lo: 15, condition: 'partly' },
      { day: 'Tue', hi: 21, lo: 14, condition: 'rain' },
      { day: 'Wed', hi: 20, lo: 13, condition: 'rain' },
      { day: 'Thu', hi: 23, lo: 15, condition: 'partly' },
      { day: 'Fri', hi: 25, lo: 16, condition: 'clear' },
    ],
  },
  {
    id: 'london',
    name: 'London',
    country: 'United Kingdom',
    temp: 11,
    feels: 9,
    condition: 'cloudy',
    label: 'Overcast',
    hi: 13,
    lo: 7,
    humidity: 74,
    wind: 18,
    uv: 2,
    sunrise: '7:26',
    sunset: '16:21',
    hourly: [
      { at: 'Now', temp: 11, condition: 'cloudy', rain: 20 },
      { at: '11', temp: 12, condition: 'cloudy', rain: 20 },
      { at: '12', temp: 12, condition: 'rain', rain: 55 },
      { at: '13', temp: 13, condition: 'rain', rain: 65 },
      { at: '14', temp: 12, condition: 'rain', rain: 50 },
      { at: '15', temp: 12, condition: 'cloudy', rain: 25 },
      { at: '16', temp: 11, condition: 'cloudy', rain: 20 },
      { at: '17', temp: 10, condition: 'cloudy', rain: 15 },
      { at: '18', temp: 9, condition: 'night', rain: 10 },
    ],
    daily: [
      { day: 'Today', hi: 13, lo: 7, condition: 'rain' },
      { day: 'Mon', hi: 12, lo: 6, condition: 'cloudy' },
      { day: 'Tue', hi: 14, lo: 8, condition: 'partly' },
      { day: 'Wed', hi: 15, lo: 9, condition: 'clear' },
      { day: 'Thu', hi: 13, lo: 8, condition: 'rain' },
      { day: 'Fri', hi: 11, lo: 6, condition: 'cloudy' },
    ],
  },
  {
    id: 'nyc',
    name: 'New York',
    country: 'United States',
    temp: 17,
    feels: 16,
    condition: 'partly',
    label: 'Partly cloudy',
    hi: 19,
    lo: 10,
    humidity: 56,
    wind: 14,
    uv: 4,
    sunrise: '6:42',
    sunset: '16:44',
    hourly: [
      { at: 'Now', temp: 17, condition: 'partly', rain: 0 },
      { at: '11', temp: 18, condition: 'partly', rain: 0 },
      { at: '12', temp: 19, condition: 'clear', rain: 0 },
      { at: '13', temp: 19, condition: 'clear', rain: 0 },
      { at: '14', temp: 18, condition: 'partly', rain: 10 },
      { at: '15', temp: 17, condition: 'partly', rain: 10 },
      { at: '16', temp: 16, condition: 'cloudy', rain: 15 },
      { at: '17', temp: 14, condition: 'cloudy', rain: 10 },
      { at: '18', temp: 13, condition: 'night', rain: 0 },
    ],
    daily: [
      { day: 'Today', hi: 19, lo: 10, condition: 'partly' },
      { day: 'Mon', hi: 16, lo: 9, condition: 'rain' },
      { day: 'Tue', hi: 15, lo: 8, condition: 'cloudy' },
      { day: 'Wed', hi: 18, lo: 10, condition: 'clear' },
      { day: 'Thu', hi: 20, lo: 12, condition: 'clear' },
      { day: 'Fri', hi: 17, lo: 11, condition: 'partly' },
    ],
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    temp: 24,
    feels: 26,
    condition: 'rain',
    label: 'Light rain',
    hi: 26,
    lo: 19,
    humidity: 81,
    wind: 8,
    uv: 3,
    sunrise: '6:02',
    sunset: '16:52',
    hourly: [
      { at: 'Now', temp: 24, condition: 'rain', rain: 60 },
      { at: '11', temp: 25, condition: 'rain', rain: 55 },
      { at: '12', temp: 26, condition: 'cloudy', rain: 35 },
      { at: '13', temp: 26, condition: 'cloudy', rain: 30 },
      { at: '14', temp: 25, condition: 'rain', rain: 50 },
      { at: '15', temp: 25, condition: 'rain', rain: 65 },
      { at: '16', temp: 24, condition: 'storm', rain: 80 },
      { at: '17', temp: 22, condition: 'rain', rain: 60 },
      { at: '18', temp: 21, condition: 'night', rain: 40 },
    ],
    daily: [
      { day: 'Today', hi: 26, lo: 19, condition: 'rain' },
      { day: 'Mon', hi: 25, lo: 19, condition: 'storm' },
      { day: 'Tue', hi: 27, lo: 20, condition: 'partly' },
      { day: 'Wed', hi: 28, lo: 21, condition: 'clear' },
      { day: 'Thu', hi: 27, lo: 20, condition: 'partly' },
      { day: 'Fri', hi: 24, lo: 18, condition: 'rain' },
    ],
  },
]

const today = new Date()
const offset = (days: number) => {
  const d = new Date(today)
  d.setDate(d.getDate() + days)
  return dateKey(d)
}

export const seedEvents = (): CalendarEvent[] => [
  { id: 'e1', title: 'Design review', date: offset(0), time: '10:30', place: 'Studio 2', tone: '#8B7BFF' },
  { id: 'e2', title: 'Dinner with Maya', date: offset(0), time: '20:00', place: 'A Taberna', tone: '#FF7BC4' },
  { id: 'e3', title: 'Flight to Lisbon', date: offset(1), time: '07:15', place: 'Gate B12', tone: '#54AEFF' },
  { id: 'e4', title: 'Deep work block', date: offset(2), time: '09:00', place: 'No meetings', tone: '#4BE0A8' },
  { id: 'e5', title: 'Photo walk', date: offset(4), time: '16:00', place: 'Alfama', tone: '#FFC24A' },
]

export const seededNotifications = (now: number) => [
  { id: 'n0', appId: 'messages', title: 'Maya', body: 'See you at eight — I booked the corner table.', at: now - 1000 * 60 * 3 },
  { id: 'n1', appId: 'messages', title: 'Maya', body: 'Perfect. Bringing the prints to show you 🖤', at: now - 1000 * 60 * 12 },
  { id: 'n2', appId: 'calendar', title: 'Design review in 20 min', body: 'Studio 2 · bring the cover screen flows', at: now - 1000 * 60 * 26 },
  { id: 'n3', appId: 'weather', title: 'Clear through the evening', body: 'Lisbon · 25° high, dropping to 16° after sunset', at: now - 1000 * 60 * 48 },
  { id: 'n4', appId: 'health', title: '1,158 steps to your goal', body: 'A ten minute walk would close your ring', at: now - 1000 * 60 * 74 },
  { id: 'n5', appId: 'music', title: 'New from Nocturne', body: 'Night Bloom is out now · 6 tracks', at: now - 1000 * 60 * 180 },
]

export const WORLD_CLOCKS = [
  { city: 'Lisbon', zone: 'Europe/Lisbon' },
  { city: 'London', zone: 'Europe/London' },
  { city: 'New York', zone: 'America/New_York' },
  { city: 'Tokyo', zone: 'Asia/Tokyo' },
]

export const CARDS = [
  { id: 'c1', name: 'Everyday', digits: '•••• 4821', tone: ['#8B7BFF', '#4B3FBF'], balance: '€ 2,418.60' },
  { id: 'c2', name: 'Studio', digits: '•••• 1180', tone: ['#4BE0A8', '#1E7C74'], balance: '€ 9,120.00' },
]
