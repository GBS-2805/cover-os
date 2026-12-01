import { Pause, Play, RotateCcw, Wind } from 'lucide-react'
import { useEffect, useState } from 'react'

import { AppHeader, Segmented } from '../components/ui'
import { useOS } from '../store'
import type { AppProps } from '../types'

const PHASES = [
  { name: 'Breathe in', seconds: 4, scale: 1 },
  { name: 'Hold', seconds: 4, scale: 1 },
  { name: 'Breathe out', seconds: 6, scale: 0.62 },
  { name: 'Rest', seconds: 2, scale: 0.62 },
]

export function BreatheApp({ close }: AppProps) {
  const { toast } = useOS()
  const [session, setSession] = useState<'open' | 3 | 5>('open')
  const [running, setRunning] = useState(false)
  const [phase, setPhase] = useState(0)
  const [remaining, setRemaining] = useState(PHASES[0].seconds)
  const [cycles, setCycles] = useState(0)
  const [sessionLeft, setSessionLeft] = useState(3 * 60)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setRemaining((value) => value - 1), 1000)
    return () => window.clearInterval(id)
  }, [running])

  useEffect(() => {
    if (!running || remaining > 0) return
    const next = (phase + 1) % PHASES.length
    setPhase(next)
    setRemaining(PHASES[next].seconds)
    if (next === 0) setCycles((count) => count + 1)
  }, [remaining, running, phase])

  useEffect(() => {
    if (!running || session === 'open') return
    const id = window.setInterval(() => setSessionLeft((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(id)
  }, [running, session])

  useEffect(() => {
    if (!running || session === 'open' || sessionLeft > 0) return
    setRunning(false)
    toast('Breathing session complete')
  }, [running, session, sessionLeft, toast])

  const reset = () => {
    setRunning(false)
    setPhase(0)
    setRemaining(PHASES[0].seconds)
    setCycles(0)
    setSessionLeft(typeof session === 'number' ? session * 60 : 0)
  }

  const current = PHASES[phase]

  return (
    <div className="app breathe-app">
      <AppHeader title="Breathe" subtitle="4 · 4 · 6 · 2 — settle the nervous system" onBack={close} />
      <div className="app-scroll breathe-scroll">
        <Segmented<'open' | 3 | 5>
          label="Session length"
          value={session}
          onChange={(value) => {
            setSession(value)
            setSessionLeft(typeof value === 'number' ? value * 60 : 0)
            setRunning(false)
          }}
          options={[
            { value: 'open', label: 'Open' },
            { value: 3, label: '3 min' },
            { value: 5, label: '5 min' },
          ]}
        />

        <div className="breathe-stage">
          <span className="breathe-halo" style={{ transform: `scale(${running ? current.scale * 1.16 : 0.9})` }} aria-hidden />
          <div
            className={`breathe-orb ${running ? 'is-running' : ''}`}
            style={{ transform: `scale(${running ? current.scale : 0.78})`, transitionDuration: `${current.seconds}s` }}
          >
            <span className="breathe-phase">{running ? current.name : 'Ready'}</span>
            <span className="breathe-count">{running ? remaining : '—'}</span>
            <span className="breathe-sub">{running ? `${current.seconds}s` : 'Tap begin'}</span>
          </div>
          <span className="breathe-ring b1" aria-hidden />
          <span className="breathe-ring b2" aria-hidden />
        </div>

        <div className="breathe-stats">
          <div>
            <span>{cycles}</span>
            <p>cycles</p>
          </div>
          <div>
            <span>{session === 'open' ? '∞' : `${Math.floor(sessionLeft / 60)}:${String(sessionLeft % 60).padStart(2, '0')}`}</span>
            <p>{session === 'open' ? 'open session' : 'remaining'}</p>
          </div>
          <div>
            <span>{cycles * 16}s</span>
            <p>mindful time</p>
          </div>
        </div>

        <div className="breathe-actions">
          <button type="button" className="primary-button" onClick={() => setRunning((value) => !value)}>
            {running ? <Pause size={24} /> : <Play size={24} />}
            {running ? 'Pause' : 'Begin'}
          </button>
          <button type="button" className="secondary-button" onClick={reset}>
            <RotateCcw size={22} /> Reset
          </button>
        </div>

        <p className="breathe-note">
          <Wind size={20} /> Sit however you like. Follow the circle, not the clock.
        </p>
      </div>
    </div>
  )
}
