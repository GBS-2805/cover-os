import { ChevronLeft, ChevronRight, MapPin, Plus, Trash2 } from 'lucide-react'
import { useState, type CSSProperties } from 'react'

import { AppHeader, EmptyState, Sheet } from '../components/ui'
import { dateKey, formatClock, monthGrid, monthLabel, shortWeekday } from '../lib/format'
import { useData } from '../store'
import type { AppProps } from '../types'

export function CalendarApp({ close }: AppProps) {
  const { events, addEvent, deleteEvent } = useData()
  const today = new Date()
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(dateKey(today))
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ title: '', time: '09:00', place: '' })

  const days = monthGrid(month)
  const selectedDate = new Date(`${selected}T12:00:00`)
  const dayEvents = events.filter((event) => event.date === selected).sort((a, b) => a.time.localeCompare(b.time))
  const todayKey = dateKey(today)

  const submit = () => {
    if (!form.title.trim()) return
    addEvent({ title: form.title.trim(), date: selected, time: form.time, place: form.place.trim() || 'No location', tone: 'var(--accent)' })
    setForm({ title: '', time: '09:00', place: '' })
    setAdding(false)
  }

  return (
    <div className="app">
      <AppHeader
        title="Calendar"
        subtitle={monthLabel(month)}
        onBack={close}
        right={
          <button type="button" className="round-button" onClick={() => setAdding(true)} aria-label="New event">
            <Plus size={24} />
          </button>
        }
      />
      <div className="app-scroll">
        <div className="cal-nav">
          <button type="button" className="round-ghost" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month">
            <ChevronLeft size={26} />
          </button>
          <div className="cal-nav-label">
            <strong>{monthLabel(month)}</strong>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setMonth(new Date(today.getFullYear(), today.getMonth(), 1))
                setSelected(todayKey)
              }}
            >
              Today
            </button>
          </div>
          <button type="button" className="round-ghost" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month">
            <ChevronRight size={26} />
          </button>
        </div>

        <div className="cal-weekdays" aria-hidden>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
        </div>
        <div className="cal-grid">
          {days.map((day) => {
            const key = dateKey(day)
            const inMonth = day.getMonth() === month.getMonth()
            const busy = events.some((event) => event.date === key)
            return (
              <button
                key={key}
                type="button"
                className={`cal-day ${inMonth ? '' : 'is-outside'} ${key === selected ? 'is-selected' : ''} ${key === todayKey ? 'is-today' : ''}`}
                onClick={() => setSelected(key)}
                aria-label={shortWeekday(day)}
              >
                <span>{day.getDate()}</span>
                {busy && <i className="cal-dot" />}
              </button>
            )
          })}
        </div>

        <section className="cal-agenda">
          <div className="cal-agenda-head">
            <h2>{selectedDate.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            <button type="button" className="text-button" onClick={() => setAdding(true)}>
              + Add
            </button>
          </div>
          {dayEvents.length === 0 ? (
            <EmptyState icon={<MapPin size={34} />} title="A free day" detail="Nothing on the cover for this date yet." />
          ) : (
            <ul className="agenda-list">
              {dayEvents.map((event) => (
                <li key={event.id} style={{ '--tone': event.tone } as CSSProperties}>
                  <span className="agenda-time">{formatClock(event.time, false)}</span>
                  <span className="agenda-line" />
                  <span className="agenda-copy">
                    <span className="agenda-title">{event.title}</span>
                    <span className="agenda-place"><MapPin size={15} /> {event.place}</span>
                  </span>
                  <button type="button" className="agenda-delete" onClick={() => deleteEvent(event.id)} aria-label={`Delete ${event.title}`}>
                    <Trash2 size={19} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="New event">
        <div className="form-stack">
          <label className="field">
            <span>Title</span>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Coffee with Sam" autoFocus />
          </label>
          <div className="field-pair">
            <label className="field">
              <span>Time</span>
              <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={selected} onChange={(e) => setSelected(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Place</span>
            <input value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} placeholder="Optional" />
          </label>
          <button type="button" className="primary-button" onClick={submit} disabled={!form.title.trim()}>
            Add to calendar
          </button>
        </div>
      </Sheet>
    </div>
  )
}
