import { BatteryCharging, Bluetooth, Footprints, HeartPulse, MapPin, Moon, Music2, Pause, Play, SkipBack, SkipForward, StickyNote, Wifi } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

import { WORLD_CLOCKS } from '../data'
import { REAL_WIDGETS } from '../defaults'
import { nextEventFor, useData, useOS, usePlayer } from '../store'
import { duration, formatClock, formatDate, formatTime, relativeTime, shortDate, zoneOffset } from '../lib/format'
import { useNow } from '../lib/hooks'
import { useLiveWeather } from '../lib/live-weather'
import { NativeWidgetSlot } from './NativeWidget'
import { Ring } from './ui'

const REAL_IDS = new Set(REAL_WIDGETS.map((widget) => widget.id))

/** A day counts as met at the same ratio the ring treats as complete. */
const goalMet = (value: number) => value >= 0.95

function Frame({
  id,
  onOpen,
  children,
  className = '',
}: {
  id: string
  onOpen?: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`wg wg-${id} ${className}`}
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (onOpen && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          onOpen()
        }
      }}
    >
      {children}
    </div>
  )
}

export function Widget({ id }: { id: string }) {
  const { nativeMode } = useOS()
  if (id.startsWith('native:')) {
    const nativeId = Number(id.slice('native:'.length))
    return Number.isFinite(nativeId) ? <NativeWidgetSlot id={nativeId} /> : null
  }
  if (nativeMode && !REAL_IDS.has(id)) return null
  switch (id) {
    case 'today':
      return <TodayWidget />
    case 'music':
      return <MusicWidget />
    case 'battery':
      return <BatteryWidget />
    case 'quick':
      return <QuickWidget />
    case 'world':
      return <WorldWidget />
    case 'weather':
      return <WeatherWidget />
    case 'calendar':
      return <CalendarWidget />
    case 'fitness':
      return <FitnessWidget />
    case 'note':
      return <NoteWidget />
    default:
      return null
  }
}

function TodayWidget() {
  const { s, sys, openApp } = useOS()
  const now = useNow(1000)
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now)
  const monthDay = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(now)
  const battery = sys.battery
  const batteryState = battery == null ? 'Battery unavailable' : `${battery}%${sys.charging === true ? ' · charging' : ''}`
  return (
    <Frame id="today" onOpen={() => openApp('clock')}>
      <div className="wg-top">
        <span className="wg-label">Today</span>
        <span className="wg-note">{formatTime(now, s.time24)}</span>
      </div>
      <div className="wg-today-main">
        <p className="wg-today-day">{weekday}</p>
        <p className="wg-today-date">{monthDay}</p>
      </div>
      <div className="wg-today-foot">
        <span>{batteryState}</span>
        <span>Tap for clock</span>
      </div>
    </Frame>
  )
}

function MusicWidget() {
  const { openApp } = useOS()
  const { track, playing, hasMedia, native, access, canPlay, canNext, canPrev, togglePlay, next, prev, progress } = usePlayer()

  if (!hasMedia) {
    return (
      <Frame id="music">
        <div className="wg-top">
          <span className="wg-label">Now playing</span>
          <span className="wg-note">{access ? 'No active session' : 'Access needed'}</span>
        </div>
        <p className="wg-track">Nothing playing</p>
        <p className="wg-artist">
          {access
            ? 'Start audio in any app — its real MediaSession appears here with artwork and transport controls.'
            : 'Grant notification access so the cover can read and control media sessions.'}
        </p>
      </Frame>
    )
  }

  return (
    <Frame id="music" onOpen={() => openApp('music')}>
      <div
        className={`wg-art ${track.artUrl ? 'has-image' : ''}`}
        style={track.artUrl ? undefined : { background: `linear-gradient(150deg, ${track.art[0]}, ${track.art[1]})` }}
        aria-hidden
      >
        {track.artUrl ? <img className="wg-art-img" src={track.artUrl} alt="" /> : <Music2 size={44} strokeWidth={1.4} />}
        <span className="wg-art-ring" />
      </div>
      <div className="wg-music-body">
        <div className="wg-top">
          <span className="wg-label">Now playing</span>
          <span className="wg-note">{Math.round(progress * 100)}%</span>
        </div>
        <p className="wg-track">{track.title}</p>
        <p className="wg-artist">{track.artist || 'Artist not reported'}</p>
        <div className="wg-progress" aria-hidden>
          <span style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="wg-controls">
          <button type="button" className="round-ghost" onClick={(e) => { e.stopPropagation(); prev() }} disabled={!canPrev} aria-label="Previous track">
            <SkipBack size={24} />
          </button>
          <button
            type="button"
            className="round-play"
            onClick={(e) => {
              e.stopPropagation()
              togglePlay()
            }}
            disabled={!canPlay}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
          </button>
          <button type="button" className="round-ghost" onClick={(e) => { e.stopPropagation(); next() }} disabled={!canNext} aria-label="Next track">
            <SkipForward size={24} />
          </button>
          <span className="wg-time">
            {track.length > 0 ? `${duration(progress * track.length)} / ${duration(track.length)}` : 'Duration not reported'}
          </span>
        </div>
        {native && <p className="wg-note wg-source-note">Controlled through the active media session</p>}
      </div>
    </Frame>
  )
}

function BatteryWidget() {
  const { sys, openApp } = useOS()
  const battery = sys.battery
  const state = sys.charging == null ? 'State unavailable' : sys.charging ? 'Charging' : 'On battery'
  return (
    <Frame id="battery" onOpen={() => openApp('settings')}>
      <div className="wg-top">
        <span className="wg-label">Battery</span>
        <span className="wg-note">{state}</span>
      </div>
      <div className="wg-battery-main">
        <Ring
          value={(battery ?? 0) / 100}
          size={150}
          stroke={12}
          color={battery != null && battery < 20 ? 'var(--chart-status-danger)' : 'var(--chart-series-1)'}
        >
          <span className="wg-fit-value">{battery == null ? '—' : `${battery}%`}</span>
        </Ring>
        <div className="wg-battery-copy">
          <p className="wg-battery-title">
            {sys.charging === true ? <BatteryCharging size={26} /> : null}
            {battery == null
              ? 'No battery reading'
              : sys.charging === true
                ? 'Power connected'
                : sys.charging === false
                  ? 'Discharging'
                  : 'Charge state unavailable'}
          </p>
          <p className="wg-note">
            {battery == null
              ? 'Android has not returned a battery value, so the cover shows none instead of guessing.'
              : 'Read from the Android battery service and refreshed by system broadcasts.'}
          </p>
        </div>
      </div>
    </Frame>
  )
}

function QuickWidget() {
  const { sys, nativeMode, toggle } = useOS()
  const tiles = [
    { id: 'wifi' as const, name: 'Wi-Fi', icon: Wifi, on: sys.wifi === true && !sys.airplane },
    { id: 'bluetooth' as const, name: 'Bluetooth', icon: Bluetooth, on: sys.bluetooth === true && !sys.airplane },
    { id: 'dnd' as const, name: 'Silence', icon: Moon, on: sys.dnd === true },
  ]

  return (
    <Frame id="quick">
      <div className="wg-top">
        <span className="wg-label">Controls</span>
        <span className="wg-note">{nativeMode ? 'Opens system settings' : 'Tap to toggle'}</span>
      </div>
      <div className="wg-quick-grid">
        {tiles.map((tile) => {
          const Icon = tile.icon
          return (
            <button
              key={tile.id}
              type="button"
              className={`wg-quick-tile ${tile.on ? 'is-on' : ''}`}
              onClick={(event) => {
                event.stopPropagation()
                toggle(tile.id)
              }}
              aria-pressed={tile.on}
            >
              <Icon size={30} strokeWidth={1.8} />
              <span>{tile.name}</span>
            </button>
          )
        })}
      </div>
    </Frame>
  )
}

function WorldWidget() {
  const { openApp } = useOS()
  const now = useNow(1000)
  return (
    <Frame id="world" onOpen={() => openApp('clock')}>
      <div className="wg-top">
        <span className="wg-label">World clock</span>
        <span className="wg-note">Real local times</span>
      </div>
      <ul className="wg-world-list">
        {WORLD_CLOCKS.slice(0, 3).map((zone) => {
          const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zone.zone }).format(now)
          const offset = zoneOffset(zone.zone, now)
          return (
            <li key={zone.zone}>
              <span className="wg-world-city">{zone.city}</span>
              <span className="wg-world-offset">{offset}</span>
              <span className="wg-world-time">{time.replace(':', '\u2009:\u2009')}</span>
            </li>
          )
        })}
      </ul>
    </Frame>
  )
}

/* The cards below only render in the browser demo; the native Widget switch
 * never reaches them and their widget ids are stripped from stored stacks. */

function WeatherWidget() {
  const { openApp } = useOS()
  const { reading, status } = useLiveWeather()
  return (
    <Frame id="weather" onOpen={() => openApp('weather')}>
      <div className="wg-top">
        <span className="wg-label"><MapPin size={17} /> {reading ? reading.place : 'Weather'}</span>
        <span className="wg-note">
          {reading
            ? `${reading.label} · H ${Math.round(reading.hi)}° · L ${Math.round(reading.lo)}°`
            : status === 'loading'
              ? 'Reading the sky'
              : 'No reading on this device'}
        </span>
      </div>
      <div className="wg-weather-main">
        <div className="wg-temp-block">
          <p className="wg-temp">{reading ? `${Math.round(reading.temp)}°` : '—'}</p>
          <p className="wg-cond">{reading ? `${reading.label} · live` : 'Tap for the weather app'}</p>
        </div>
      </div>
    </Frame>
  )
}

function CalendarWidget() {
  const { events } = useData()
  const { openApp } = useOS()
  const next = nextEventFor(events)
  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const todayEvents = events.filter((e) => e.date === todayKey).sort((a, b) => a.time.localeCompare(b.time))

  return (
    <Frame id="calendar" onOpen={() => openApp('calendar')}>
      <div className="wg-cal-main">
        <span className="wg-label">Next up</span>
        {next ? (
          <>
            <p className="wg-event-title">{next.title}</p>
            <p className="wg-event-meta">{formatClock(next.time, false)} · {next.place}</p>
            <p className="wg-event-day">{shortDate(new Date(`${next.date}T12:00:00`))}</p>
          </>
        ) : (
          <p className="wg-event-title">Nothing scheduled</p>
        )}
        <div className="wg-cal-strip" aria-hidden>
          {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
            const day = new Date()
            day.setDate(day.getDate() + offset)
            const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
            const busy = events.some((e) => e.date === key)
            return (
              <span key={offset} className={`wg-cal-day ${offset === 0 ? 'is-today' : ''} ${busy ? 'is-busy' : ''}`}>
                <span>{new Intl.DateTimeFormat('en-US', { weekday: 'narrow' }).format(day)}</span>
                <span>{day.getDate()}</span>
              </span>
            )
          })}
        </div>
      </div>
      <div className="wg-cal-side">
        <p className="wg-note">{formatDate(today)}</p>
        <ul>
          {todayEvents.length === 0 && <li className="wg-cal-empty">Open day</li>}
          {todayEvents.slice(0, 3).map((event) => (
            <li key={event.id}>
              <span className="wg-cal-dot" style={{ background: event.tone }} />
              <span className="wg-cal-time">{formatClock(event.time, false)}</span>
              <span className="wg-cal-name">{event.title}</span>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  )
}

function FitnessWidget() {
  const { openApp } = useOS()
  const now = useNow(60_000)
  const day = now.getHours() * 60 + now.getMinutes()
  const goal = 8000
  const steps = Math.min(goal + 900, Math.round((goal * day) / 1140))
  const ratio = steps / goal
  const week = [0.52, 0.74, 0.4, 0.96, 0.68, 0.85, ratio]

  return (
    <Frame id="fitness" onOpen={() => openApp('health')}>
      <div className="wg-top">
        <span className="wg-label">Activity</span>
        <span className="wg-note">Demo data</span>
      </div>
      <div className="wg-fit-main">
        <Ring value={ratio} size={168} stroke={14} color="var(--chart-series-1)">
          <span className="wg-fit-value">{steps.toLocaleString()}</span>
          <span className="wg-fit-goal">of {goal.toLocaleString()}</span>
        </Ring>
        <div className="wg-fit-stats">
          <span><Footprints size={20} /> {steps.toLocaleString()} steps</span>
          <span><HeartPulse size={20} /> sample</span>
        </div>
      </div>
      <div className="wg-week" aria-hidden>
        {week.map((value, i) => (
          <span key={i} className="wg-week-bar">
            <i
              style={
                {
                  height: `${Math.max(8, value * 52)}px`,
                  '--bar-color': goalMet(value) ? 'var(--chart-status-good)' : 'var(--chart-series-1)',
                } as CSSProperties
              }
            />
            <em>{new Intl.DateTimeFormat('en-US', { weekday: 'narrow' }).format(new Date(Date.now() - (6 - i) * 86_400_000))}</em>
          </span>
        ))}
      </div>
    </Frame>
  )
}

function NoteWidget() {
  const { notes } = useData()
  const { openApp } = useOS()
  const note = notes.find((n) => n.pinned) ?? notes[0]

  return (
    <Frame id="note" onOpen={() => openApp('notes')}>
      <div className="wg-top">
        <span className="wg-label"><StickyNote size={17} /> Pinned note</span>
        <span className="wg-note">{note ? relativeTime(note.updated) : ''}</span>
      </div>
      {note ? (
        <div className="wg-note-body">
          <p className="wg-note-title">{note.title || 'Untitled'}</p>
          <p className="wg-note-text">{note.body}</p>
        </div>
      ) : (
        <p className="wg-note-empty">Nothing pinned yet.</p>
      )}
    </Frame>
  )
}

