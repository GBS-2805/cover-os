import { formatDate, timeParts } from '../lib/format'
import type { Track } from '../types'
import { WireCircle } from './wire'

interface FaceProps {
  now: Date
  h24: boolean
  seconds: boolean
  compact?: boolean
}

function Twelve({ now, h24 }: { now: Date; h24: boolean }) {
  const t = timeParts(now, h24)
  return (
    <span className="t12">
      <span>{t.hours}</span>
      <span className="colon">:</span>
      <span>{t.minutes}</span>
    </span>
  )
}

/**
 * Clock faces render only the system date and time. They used to show a fake
 * forecast; weather is not part of the native path, so nothing invented is
 * drawn here.
 */
export function ClockFace({ face, now, h24, seconds, compact, track }: FaceProps & { face: string; track: Track }) {
  const t = timeParts(now, h24)
  const className = `face face-${face} ${compact ? 'is-compact' : ''}`
  const hasTrack = track.id !== 'none'

  if (face === 'editorial') {
    return (
      <div className={className}>
        <p className="face-eyebrow">{formatDate(now).split(',')[0]}</p>
        <div className="editorial-time">
          <span>{t.hours}</span>
          <span className="editorial-min">{t.minutes}</span>
        </div>
        <div className="editorial-foot">
          <p>{formatDate(now).split(', ')[1]}</p>
          <p className="editorial-week">Week {isoWeek(now)}</p>
        </div>
      </div>
    )
  }

  if (face === 'ledger') {
    return (
      <div className={className}>
        <p className="ledger-top">
          {new Intl.DateTimeFormat('en-US', { weekday: 'short', day: '2-digit', month: 'short' }).format(now).toUpperCase()}
        </p>
        <div className="ledger-time">
          {t.hours}
          <span className="colon">:</span>
          {t.minutes}
          {seconds && <span className="ledger-sec">{t.seconds}</span>}
        </div>
        <div className="ledger-foot">
          <span>{formatDate(now).toUpperCase()}</span>
          <span>{t.suffix}</span>
        </div>
      </div>
    )
  }

  if (face === 'stack') {
    return (
      <div className={className}>
        <p className="face-eyebrow">{formatDate(now)}</p>
        <div className="stack-time">
          <div>
            <span>{t.hours}</span>
            <span>{t.minutes}</span>
          </div>
          <div className="stack-side">
            <span>{seconds ? t.seconds : t.suffix}</span>
            <span className="stack-side-label">{seconds ? 'SEC' : 'HRS'}</span>
          </div>
        </div>
        <p className="stack-foot">{formatDate(now)}</p>
      </div>
    )
  }

  if (face === 'analog') {
    return (
      <div className={className}>
        <div className="analog-wrap">
          <AnalogClock now={now} size={compact ? 360 : 300} />
        </div>
        <div className="analog-foot">
          <span>{formatDate(now)}</span>
          <span>{t.suffix}</span>
        </div>
      </div>
    )
  }

  if (face === 'aurora') {
    return (
      <div className={className}>
        <p className="face-eyebrow">Good {greeting(now)}</p>
        <div className="aurora-time">
          <Twelve now={now} h24={h24} />
        </div>
        {hasTrack && (
          <div className="aurora-now">
            <span className="mini-art" style={{ background: `linear-gradient(140deg, ${track.art[0]}, ${track.art[1]})` }} />
            <span>{track.title}{track.artist ? ` · ${track.artist}` : ''}</span>
          </div>
        )}
        <p className="aurora-foot">{formatDate(now)}</p>
      </div>
    )
  }

  return (
    <div className={className}>
      <p className="face-eyebrow">{formatDate(now)}</p>
      <div className="orbit-time">
        <Twelve now={now} h24={h24} />
        {seconds && <span className="orbit-sec">{t.seconds}</span>}
      </div>
      <div className="orbit-meta">
        <span>{new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now)}</span>
        <span className="orbit-dot" />
        <span>{t.suffix}</span>
      </div>
      <div className="orbit-arc" aria-hidden>
        <span style={{ width: `${(dayProgress(now) * 100).toFixed(1)}%` }} />
      </div>
    </div>
  )
}

export function greeting(now: Date) {
  const h = now.getHours()
  if (h < 5) return 'night'
  if (h < 12) return 'morning'
  if (h < 18) return 'afternoon'
  return 'evening'
}

function dayProgress(now: Date) {
  const minutes = now.getHours() * 60 + now.getMinutes()
  return minutes / 1440
}

function isoWeek(now: Date) {
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - day)
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  return Math.ceil(((date.getTime() - start.getTime()) / 86_400_000 + 1) / 7)
}

export function AnalogClock({ now, size = 300, showTicks = true }: { now: Date; size?: number; showTicks?: boolean }) {
  const hourAngle = ((now.getHours() % 12) + now.getMinutes() / 60) * 30
  const minuteAngle = (now.getMinutes() + now.getSeconds() / 60) * 6
  const secondAngle = now.getSeconds() * 6
  const center = size / 2
  const ticks = Array.from({ length: 12 }, (_, i) => i)

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="analog-clock" aria-label="Analog clock">
      <circle cx={center} cy={center} r={center - 2} className="analog-face" />
      {showTicks && ticks.map((i) => {
        const angle = (i * 30 * Math.PI) / 180
        const inner = center - (i % 3 === 0 ? 26 : 15)
        const outer = center - 8
        return (
          <line
            key={i}
            x1={center + Math.sin(angle) * inner}
            y1={center - Math.cos(angle) * inner}
            x2={center + Math.sin(angle) * outer}
            y2={center - Math.cos(angle) * outer}
            className={i % 3 === 0 ? 'tick tick-major' : 'tick'}
            strokeWidth={i % 3 === 0 ? 4 : 2}
          />
        )
      })}
      <line
        x1={center}
        y1={center}
        x2={center + Math.sin((hourAngle * Math.PI) / 180) * (center * 0.48)}
        y2={center - Math.cos((hourAngle * Math.PI) / 180) * (center * 0.48)}
        className="hand-hour"
        strokeWidth={size * 0.028}
        strokeLinecap="round"
      />
      <line
        x1={center}
        y1={center}
        x2={center + Math.sin((minuteAngle * Math.PI) / 180) * (center * 0.68)}
        y2={center - Math.cos((minuteAngle * Math.PI) / 180) * (center * 0.68)}
        className="hand-minute"
        strokeWidth={size * 0.02}
        strokeLinecap="round"
      />
      <line
        x1={center}
        y1={center}
        x2={center + Math.sin((secondAngle * Math.PI) / 180) * (center * 0.74)}
        y2={center - Math.cos((secondAngle * Math.PI) / 180) * (center * 0.74)}
        className="hand-second"
        strokeWidth={size * 0.008}
        strokeLinecap="round"
      />
      <circle cx={center} cy={center} r={size * 0.018} className="analog-pivot" />
    </svg>
  )
}

/** A small orbit drawing used on the widget and now-playing surfaces. */
export function OrbitArt({ track, size = 210 }: { track: Track; size?: number }) {
  return (
    <div className="orbit-art" style={{ width: size, height: size, background: `linear-gradient(150deg, ${track.art[0]}, ${track.art[1]})` }}>
      <WireCircle />
    </div>
  )
}
