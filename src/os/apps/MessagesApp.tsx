import { ChevronLeft, Search, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { AppHeader, EmptyState } from '../components/ui'
import { relativeTime } from '../lib/format'
import { useData } from '../store'
import type { AppProps } from '../types'

export function MessagesApp({ close }: AppProps) {
  const { threads, sendMessage } = useData()
  const [threadId, setThreadId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const thread = threads.find((item) => item.id === threadId)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [thread?.messages.length, threadId])

  if (thread) {
    const send = () => {
      if (!draft.trim()) return
      sendMessage(thread.id, draft)
      setDraft('')
    }

    return (
      <div className="app messages-app">
        <header className="app-head">
          <button type="button" className="round-button" onClick={() => setThreadId(null)} aria-label="Back to messages">
            <ChevronLeft size={24} />
          </button>
          <span className="thread-avatar" style={{ background: thread.tone }}>
            {thread.initials}
          </span>
          <div className="app-head-text">
            <h1>{thread.name}</h1>
            <p>On the cover · replies are simulated</p>
          </div>
        </header>

        <div className="thread-scroll" ref={scrollRef}>
          <p className="thread-day">Today</p>
          {thread.messages.map((message) => (
            <div key={message.id} className={`bubble-row ${message.from === 'me' ? 'is-me' : ''}`}>
              <div className="bubble">
                <p>{message.text}</p>
                <span>{relativeTime(message.at)}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="composer">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') send()
            }}
            placeholder={`Message ${thread.name.split(' ')[0]}`}
            aria-label="Message"
          />
          <button type="button" className="composer-send" onClick={send} aria-label="Send message" disabled={!draft.trim()}>
            <Send size={22} />
          </button>
        </div>
      </div>
    )
  }

  const filtered = query.trim()
    ? threads.filter((item) => `${item.name} ${item.messages.at(-1)?.text ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
    : threads

  return (
    <div className="app">
      <AppHeader title="Messages" subtitle="Quick replies on the cover" onBack={close} />
      <div className="app-scroll">
        <label className="drawer-search note-search">
          <Search size={21} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" aria-label="Search messages" />
        </label>

        {filtered.length === 0 ? (
          <EmptyState icon={<Search size={34} />} title="No threads" detail="Start a new conversation from your phone." />
        ) : (
          <ul className="thread-list">
            {filtered.map((item) => {
              const last = item.messages.at(-1)
              return (
                <li key={item.id}>
                  <button type="button" className="thread-row" onClick={() => setThreadId(item.id)}>
                    <span className="thread-avatar" style={{ background: item.tone }}>
                      {item.initials}
                    </span>
                    <span className="thread-copy">
                      <span className="thread-name">{item.name}</span>
                      <span className="thread-preview">{last?.from === 'me' ? 'You: ' : ''}{last?.text}</span>
                    </span>
                    <span className="thread-time">{last ? relativeTime(last.at) : ''}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <p className="app-footnote">Messages stay on this cover. Replies are generated locally for the preview.</p>
      </div>
    </div>
  )
}
