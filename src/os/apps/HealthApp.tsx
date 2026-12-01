import { Bed, Flame, Footprints, HeartPulse, MapPin, Timer } from 'lucide-react'

import { AppHeader, Ring } from '../components/ui'
import { useNow } from '../lib/hooks'
import type { AppProps } from '../types'

export function HealthApp({ close }: AppProps) {
  const now = useNow(60_000)
  const minutes = now.getHours() * 60 + now.getMinutes()
  const dayRatio = Math.min(1, minutes / 1140)
  const steps = Math.round(8200 * dayRatio)
  const goal = 8000
  const move = Math.round(420 * dayRatio)
  const moveGoal = 500
  const stand = Math.min(12, Math.max(1, Math.round(dayRatio * 12)))
  const week = [0.62, 0.84, 0.46, 1, 0.72, 0.9, Math.min(1, steps / goal)]

  return (
    <div className="app">
      <AppHeader title="Health" subtitle="Today · sample data" onBack={close} />
      <div className="app-scroll">
        <section className="health-hero">
          <Ring value={steps / goal} size={228} stroke={18} color="var(--accent)">
            <span className="health-big">{steps.toLocaleString()}</span>
            <span className="health-small">of {goal.toLocaleString()} steps</span>
          </Ring>
          <div className="health-mini-rings">
            <div className="health-mini">
              <Ring value={move / moveGoal} size={116} stroke={10} color="#EDEDED">
                <Flame size={24} />
              </Ring>
              <p><strong>{move}</strong> kcal</p>
            </div>
            <div className="health-mini">
              <Ring value={stand / 12} size={116} stroke={10} color="#9C9C9C">
                <Timer size={24} />
              </Ring>
              <p><strong>{stand}</strong> hours</p>
            </div>
          </div>
        </section>

        <section className="health-metrics">
          <div>
            <HeartPulse size={24} />
            <span>64 bpm</span>
            <p>Resting heart rate</p>
          </div>
          <div>
            <Bed size={24} />
            <span>7h 12m</span>
            <p>Last night</p>
          </div>
          <div>
            <Footprints size={24} />
            <span>5.9 km</span>
            <p>Distance today</p>
          </div>
        </section>

        <section className="health-week">
          <div className="section-head">
            <h2>Last 7 days</h2>
            <span>Steps</span>
          </div>
          <div className="health-chart">
            {week.map((value, index) => (
              <div key={index} className={`health-bar ${index === 6 ? 'is-today' : ''}`}>
                <span className="health-bar-value">{(value * 9).toFixed(1)}k</span>
                <span className="health-bar-track">
                  <i style={{ height: `${Math.max(6, value * 100)}%` }} />
                </span>
                <em>{new Intl.DateTimeFormat('en-US', { weekday: 'narrow' }).format(new Date(Date.now() - (6 - index) * 86_400_000))}</em>
              </div>
            ))}
          </div>
        </section>

        <section className="health-workouts">
          <div className="section-head">
            <h2>Recent workouts</h2>
            <span>This week</span>
          </div>
          <ul>
            <li>
              <span className="workout-icon"><Footprints size={22} /></span>
              <span><strong>Morning walk</strong><em>42 min · 3.8 km</em></span>
              <span className="workout-when">Tue</span>
            </li>
            <li>
              <span className="workout-icon"><MapPin size={22} /></span>
              <span><strong>Hills loop</strong><em>1h 08 · 8.2 km</em></span>
              <span className="workout-when">Sun</span>
            </li>
            <li>
              <span className="workout-icon"><Flame size={22} /></span>
              <span><strong>Strength</strong><em>28 min · 210 kcal</em></span>
              <span className="workout-when">Fri</span>
            </li>
          </ul>
        </section>
        <p className="app-footnote">The cover screen would sync from Samsung Health; this preview uses sample numbers.</p>
      </div>
    </div>
  )
}
