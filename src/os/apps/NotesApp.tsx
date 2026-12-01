import { ChevronLeft, Pin, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'

import { AppHeader, EmptyState } from '../components/ui'
import { relativeTime } from '../lib/format'
import { useData } from '../store'
import type { AppProps } from '../types'

export function NotesApp({ close }: AppProps) {
  const { notes, addNote, updateNote, deleteNote } = useData()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const sorted = useMemo(
    () =>
      [...notes].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
        return b.updated - a.updated
      }),
    [notes],
  )
  const filtered = query.trim()
    ? sorted.filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(query.trim().toLowerCase()))
    : sorted
  const note = notes.find((n) => n.id === editingId)

  if (note) {
    return (
      <div className="app">
        <header className="app-head">
          <button type="button" className="round-button" onClick={() => setEditingId(null)} aria-label="Back to notes">
            <ChevronLeft size={24} />
          </button>
          <div className="app-head-text">
            <h1>{note.title || 'Untitled note'}</h1>
            <p>Edited {relativeTime(note.updated)}</p>
          </div>
          <button
            type="button"
            className={`round-ghost ${note.pinned ? 'is-on' : ''}`}
            onClick={() => updateNote(note.id, { pinned: !note.pinned })}
            aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
            aria-pressed={note.pinned}
          >
            <Pin size={22} fill={note.pinned ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            className="round-ghost"
            onClick={() => {
              deleteNote(note.id)
              setEditingId(null)
            }}
            aria-label="Delete note"
          >
            <Trash2 size={22} />
          </button>
        </header>
        <div className="note-editor">
          <input
            className="note-title-input"
            value={note.title}
            placeholder="Title"
            onChange={(event) => updateNote(note.id, { title: event.target.value })}
          />
          <textarea
            className="note-body-input"
            value={note.body}
            placeholder="Start writing…"
            onChange={(event) => updateNote(note.id, { body: event.target.value })}
          />
          <p className="note-saved">Saved to this cover automatically.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <AppHeader
        title="Notes"
        subtitle={`${notes.length} notes · pinned first`}
        onBack={close}
        right={
          <button type="button" className="round-button" onClick={() => setEditingId(addNote())} aria-label="New note">
            <Plus size={24} />
          </button>
        }
      />
      <div className="app-scroll">
        <label className="drawer-search note-search">
          <Search size={21} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search notes" aria-label="Search notes" />
        </label>

        {filtered.length === 0 ? (
          <EmptyState icon={<Search size={34} />} title="No notes match" detail="Try another word, or write a new note." />
        ) : (
          <ul className="note-list">
            {filtered.map((item) => (
              <li key={item.id}>
                <button type="button" className="note-card" onClick={() => setEditingId(item.id)}>
                  <span className="note-card-head">
                    <span className="note-card-title">{item.title || 'Untitled'}</span>
                    {item.pinned && <Pin size={16} fill="currentColor" />}
                  </span>
                  <span className="note-card-body">{item.body.split('\n')[0] || 'Empty note'}</span>
                  <span className="note-card-date">{relativeTime(item.updated)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
