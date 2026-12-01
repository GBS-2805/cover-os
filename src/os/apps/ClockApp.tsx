import { AlarmClock, Flag, Pause, Play, RotateCcw, Timer, TimerReset, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'

import { WORLD_CLOCKS } from '../data'
import { AppHeader, Segmented } from '../components/ui'
import { pad, zoneOffset } from '../lib/format'
import { beep, useNow } from '../lib/hooks'
import { useOS } from '../store'
import type { AppProps } from '../types'

type Tab = 'world' | 'timer' | 'stopwatch'

export function ClockApp({ close }: AppProps) {
  const [tab, setTab] = useState<Tab>('world')

  return (
    <div className="app">
      <AppHeader title="Clock" subtitle="World time, timers and laps" onBack={close} />
      <div className="app-scroll">
        <Segmented
          label="Clock section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'world', label: 'World clock' },
            { value: 'timer', label: 'Timer' },
            { value: 'stopwatch', label: 'Stopwatch' },
          ]}
        />
        {tab === 'world' && <WorldClock />}
        {tab === 'timer' && <TimerPanel />}
        {tab === 'stopwatch' && <Stopwatch />}
      </div>
    </div>
  )
}

function WorldClock() {
  const now = useNow(1000)
  return (
    <div className="world-list">
      {WORLD_CLOCKS.map((zone) => {
        const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: zone.zone }).format(now)
        const [h, m, s] = time.split(':')
        const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: zone.zone }).format(now)
        const offset = zoneOffset(zone.zone, now)
        return (
          <article className="world-row" key={zone.zone}>
            <div>
              <p className="world-city">{zone.city}</p>
              <span className="world-day">{day} · {offset}</span>
            </div>
            <p className="world-time">
              {h}
              <span>:</span>
              {m}
              <span className="world-sec">{s}</span>
            </p>
          </article>
        )
      })}
      <p className="app-footnote">Times follow your device clock. Four cities, no study required.</p>
    </div>
  )
}

const PRESETS = [1, 3, 5, 10, 25]

function TimerPanel() {
  const { toast, pushNotification } = useOS()
  const [minutes, setMinutes] = useState(5)
  const [remaining, setRemaining] = useState(5 * 60)
  const [running, setRunning] = useState(false)
  const doneRef = useRef(false)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(id)
  }, [running])

  useEffect(() => {
    if (remaining > 0 || doneRef.current) return
    doneRef.current = true
    setRunning(false)
    beep(3)
    toast('Timer finished')
    pushNotification({ appId: 'clock', title: 'Timer finished', body: `${minutes} minute timer is done.` })
  }, [remaining, minutes, pushNotification, toast])

  const pick = (value: number) => {
    setMinutes(value)
    setRemaining(value * 60)
    setRunning(false)
    doneRef.current = false
  }

  const pct = 1 - remaining / Math.max(1, minutes * 60)

  return (
    <div className="timer-panel">
      <div className="timer-dial" style={{ '--pct': `${pct * 360}deg` } as CSSProperties}>
        <div className="timer-dial-inner">
          <p className="timer-time">{pad(Math.floor(remaining / 60))}:{pad(remaining % 60)}</p>
          <span className="timer-label">{running ? 'Running' : remaining === 0 ? 'Finished' : 'Ready'}</span>
        </div>
      </div>
      <div className="presets">
        {PRESETS.map((preset) => (
          <button key={preset} type="button" className={`chip ${minutes === preset ? 'is-on' : ''}`} onClick={() => pick(preset)}>
            {preset} min
          </button>
        ))}
      </div>
      <div className="timer-actions">
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            if (remaining === 0) pick(minutes)
            doneRef.current = false
            setRunning((value) => !value)
          }}
        >
          {running ? <Pause size={24} /> : <Play size={24} />}
          {running ? 'Pause' : remaining === 0 ? 'Restart' : 'Start'}
        </button>
        <button type="button" className="secondary-button" onClick={() => pick(minutes)}>
          <RotateCcw size={22} /> Reset
        </button>
      </div>
      <div className="timer-note">
        <Timer size={20} /> The timer keeps running while the cover sleeps.
      </div>
    </div>
  )
}

function Stopwatch() {
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const [laps, setLaps] = useState<number[]>([])

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setElapsed((value) => value + 10), 10)
    return () => window.clearInterval(id)
  }, [running])

  const ms = elapsed
  const mins = Math.floor(ms / 60000)
  const secs = Math.floor((ms % 60000) / 1000)
  const centis = Math.floor((ms % 1000) / 10)

  return (
    <div className="stopwatch">
      <p className="stopwatch-time">
        {pad(mins)}:{pad(secs)}
        <span>.{pad(centis)}</span>
      </p>
      <div className="timer-actions">
        <button
          type="button"
          className="primary-button"
          onClick={() => setRunning((value) => !value)}
        >
          {running ? <Pause size={24} /> : <Play size={24} />}
          {running ? 'Stop' : elapsed === 0 ? 'Start' : 'Resume'}
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            if (elapsed > 0 && running) setLaps((prev) => [elapsed, ...prev])
            else {
              setElapsed(0)
              setLaps([])
              setRunning(false)
            }
          }}
        >
          {running ? <Flag size={22} /> : <TimerReset size={22} />}
          {running ? 'Lap' : 'Reset'}
        </button>
      </div>
      {laps.length > 0 && (
        <ul className="laps">
          {laps.map((lap, index) => (
            <li key={`${lap}-${index}`}>
              <span><AlarmClock size={18} /> Lap {laps.length - index}</span>
              <span>{pad(Math.floor(lap / 60000))}:{pad(Math.floor((lap % 60000) / 1000))}.{pad(Math.floor((lap % 1000) / 10))}</span>
            </li>
          ))}
          <li className="laps-clear">
            <button type="button" className="text-button" onClick={() => setLaps([])}>
              <Trash2 size={16} /> Clear laps
            </button>
          </li>
        </ul>
      )}
      <p className="app-footnote">Stopwatch precision: tenths of a second, measured in the browser.</p>
    </div>
  )
}
