import { Droplets, MapPin, Sun, Sunrise, Sunset, Wind } from 'lucide-react'
import { useState } from 'react'

import { CITIES } from '../data'
import { AppHeader, Ring } from '../components/ui'
import { HOURLY_BAR, WeatherGlyph } from '../components/weather'
import type { AppProps } from '../types'
import type { CSSProperties } from 'react'

export function WeatherApp({ close }: AppProps) {
  const [cityId, setCityId] = useState(CITIES[0].id)
  const city = CITIES.find((c) => c.id === cityId) ?? CITIES[0]
  const low = Math.min(...city.hourly.map((h) => h.temp))
  const high = Math.max(...city.hourly.map((h) => h.temp))

  return (
    <div className="app">
      <AppHeader title="Weather" subtitle={`${city.name}, ${city.country}`} onBack={close} />
      <div className="app-scroll">
        <div className="city-chips">
          {CITIES.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`chip ${option.id === city.id ? 'is-on' : ''}`}
              onClick={() => setCityId(option.id)}
            >
              {option.name}
            </button>
          ))}
        </div>

        <section className="weather-hero">
          <div className="weather-hero-top">
            <span className="weather-place">
              <MapPin size={18} /> {city.name}
            </span>
            <span className="weather-updated">Now · {city.label}</span>
          </div>
          <div className="weather-hero-main">
            <p className="weather-temp">
              {city.temp}
              <span>°</span>
            </p>
            <WeatherGlyph condition={city.condition} size={128} />
          </div>
          <p className="weather-sub">
            Feels like {city.feels}° · H {city.hi}° L {city.lo}°
          </p>
          <div className="weather-rain">
            <Droplets size={18} /> {city.hourly[0].rain}% chance of rain in the next hour
          </div>
        </section>

        <section className="weather-section">
          <h2>Hourly</h2>
          <div className="hourly-strip">
            {city.hourly.map((hour, index) => (
              <div className={`hour-cell ${index === 0 ? 'is-now' : ''}`} key={hour.at}>
                <span className="hour-at">{hour.at}</span>
                <WeatherGlyph condition={hour.condition} size={30} />
                <span className="hour-temp">{hour.temp}°</span>
                <span className="hour-bar" style={{ height: `${HOURLY_BAR(hour.temp, low, high)}px` }} />
              </div>
            ))}
          </div>
        </section>

        <section className="weather-section">
          <h2>6 day forecast</h2>
          <ul className="daily-list">
            {city.daily.map((day) => (
              <li key={day.day}>
                <span className="daily-day">{day.day}</span>
                <WeatherGlyph condition={day.condition} size={30} />
                <span className="daily-lo">{day.lo}°</span>
                <span className="daily-track">
                  <span style={{ '--start': `${((day.lo - 5) / 30) * 100}%`, '--end': `${((day.hi - 5) / 30) * 100}%` } as CSSProperties} />
                </span>
                <span className="daily-hi">{day.hi}°</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="weather-metrics">
          <div className="metric-card">
            <span className="metric-label"><Wind size={18} /> Wind</span>
            <span className="metric-value">{city.wind} km/h</span>
            <span className="metric-note">Northwest</span>
          </div>
          <div className="metric-card">
            <span className="metric-label"><Droplets size={18} /> Humidity</span>
            <span className="metric-value">{city.humidity}%</span>
            <span className="metric-note">Dew point {city.temp - 8}°</span>
          </div>
          <div className="metric-card">
            <span className="metric-label"><Sun size={18} /> UV index</span>
            <span className="metric-value">{city.uv}</span>
            <span className="metric-note">{city.uv >= 5 ? 'Use sunscreen' : 'Low risk today'}</span>
          </div>
          <div className="metric-card metric-sun">
            <Ring value={sunProgress(city.sunrise, city.sunset)} size={94} stroke={7} color="var(--accent)">
              <Sun size={26} />
            </Ring>
            <div>
              <span className="metric-label">Daylight</span>
              <span className="sun-times">
                <span><Sunrise size={17} /> {city.sunrise}</span>
                <span><Sunset size={17} /> {city.sunset}</span>
              </span>
            </div>
          </div>
        </section>

        <p className="app-footnote">Sample forecast for the cover screen preview. Your device would read live data.</p>
      </div>
    </div>
  )
}

function sunProgress(sunrise: string, sunset: string) {
  const [riseH, riseM] = sunrise.split(':').map(Number)
  const [setH, setM] = sunset.split(':').map(Number)
  const now = new Date()
  const minutes = now.getHours() * 60 + now.getMinutes()
  const start = riseH * 60 + riseM
  const end = setH * 60 + setM
  return Math.max(0, Math.min(1, (minutes - start) / (end - start)))
}
