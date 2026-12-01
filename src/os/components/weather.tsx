import { Cloud, CloudLightning, CloudRain, CloudSun, Moon, Sun, type LucideIcon } from 'lucide-react'

import type { Condition } from '../data'

export const CONDITION_ICON: Record<Condition, LucideIcon> = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  rain: CloudRain,
  storm: CloudLightning,
  night: Moon,
}

export const CONDITION_LABEL: Record<Condition, string> = {
  clear: 'Clear',
  partly: 'Partly cloudy',
  cloudy: 'Overcast',
  rain: 'Rain',
  storm: 'Storms',
  night: 'Clear night',
}

export function WeatherGlyph({ condition, size = 28, className = '' }: { condition: Condition; size?: number; className?: string }) {
  const Icon = CONDITION_ICON[condition]
  return (
    <span className={`weather-glyph condition-${condition} ${className}`}>
      <Icon size={size} strokeWidth={1.7} />
    </span>
  )
}

export const HOURLY_BAR = (temp: number, low: number, high: number) => {
  const ratio = Math.max(0.12, Math.min(1, (temp - low) / Math.max(1, high - low)))
  return 14 + ratio * 44
}
