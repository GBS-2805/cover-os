import { ChevronLeft, ChevronRight, Search, Settings2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { GestureBar } from '../components/chrome'
import { StatusBar } from '../components/StatusBar'
import { EditorIcon } from '../revamp/editorial'
import { groupApps } from '../lib/categories'
import { searchApps, searchSettings, type SettingsAction } from '../lib/search'
import { buildSuggestions } from '../lib/suggest'
import { useData, useOS, usePlayer } from '../store'

type Hit =
  | { kind: 'app'; app: ReturnType<typeof useOS>['apps'][number] }
  | { kind: 'setting'; action: SettingsAction }

export function DrawerScreen() {
  const { s, apps, notifications, recentApps, openApp, openSettingsSection, back, sys } = useOS()
  const { events, threads, notes, photos } = useData()
  const { track, playing, hasMedia } = usePlayer()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const available = apps.filter((app) => !s.hidden.includes(app.id))
  const groups = groupApps(apps, s)
  const trimmed = query.trim()
  const hits: Hit[] = trimmed
    ? [
        ...searchApps(apps, s, query).map((app) => ({ kind: 'app' as const, app })),
        ...searchSettings(query).map((action) => ({ kind: 'setting' as const, action })),
      ]
    : []

  // Always on. The ranker consumes real native data, or the browser demo's
  // sample library when that is the surface being rendered.
  const suggestions = !trimmed
    ? buildSuggestions({
        events,
        threads,
        notes,
        photos,
        sys,
        playing,
        hasMedia,
        track,
        notifications,
        apps: available,
        recentApps,
        now: new Date(),
      })
    : []

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    setActive(0)
    scrollRef.current?.scrollTo({ top: 0 })
  }, [query])

  const launch = (hit: Hit) => {
    if (hit.kind === 'app') openApp(hit.app.id)
    else openSettingsSection(hit.action.section)
  }

  const jumpTo = (key: string) => {
    const target = scrollRef.current?.querySelector<HTMLElement>(`[data-category="${key}"]`)
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(hits.length - 1, index + 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(0, index - 1))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const hit = hits[active]
      if (hit) launch(hit)
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      if (query) setQuery('')
      else back()
    }
  }

  return (
    <div className="screen drawer-screen">
      <StatusBar />
      <header className="drawer-head">
        <button type="button" className="round-button" onClick={back} aria-label="Back">
          <ChevronLeft size={24} />
        </button>
        <div>
          <p className="drawer-eyebrow">
            {available.length} apps · {groups.length} categories{s.hidden.length > 0 ? ` · ${s.hidden.length} hidden` : ''}
          </p>
          <h1>All apps</h1>
        </div>
      </header>

      <label className="drawer-search">
        <Search size={22} />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search apps and settings"
          aria-label="Search apps and settings"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={Boolean(trimmed)}
          aria-controls="drawer-search-results"
        />
        {query && (
          <button
            type="button"
            className="drawer-search-clear"
            onClick={() => {
              setQuery('')
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
          >
            <X size={18} />
          </button>
        )}
      </label>

      {!trimmed && groups.length > 1 && (
        <div className="drawer-jumps" aria-label="Category shortcuts">
          {groups.map((group) => (
            <button
              key={group.key}
              type="button"
              className="drawer-jump"
              onClick={() => jumpTo(group.key)}
              aria-label={`Jump to ${group.label}, ${group.apps.length} apps`}
            >
              {group.label}
              <strong>{group.apps.length}</strong>
            </button>
          ))}
        </div>
      )}

      <div className="drawer-scroll" ref={scrollRef}>
        {trimmed ? (
          <div className="drawer-results" id="drawer-search-results" role="listbox" aria-label="Search results">
            {hits.map((hit, index) => {
              const key = hit.kind === 'app' ? `app-${hit.app.id}` : `setting-${hit.action.id}`
              return (
                <button
                  key={key}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={`drawer-result ${index === active ? 'is-active' : ''}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => launch(hit)}
                >
                  {hit.kind === 'app' ? (
                    <EditorIcon app={hit.app} />
                  ) : (
                    <span className="drawer-result-icon" aria-hidden>
                      <Settings2 size={26} strokeWidth={1.7} />
                    </span>
                  )}
                  <span className="drawer-result-copy">
                    <span className="drawer-result-name">{hit.kind === 'app' ? hit.app.name : hit.action.label}</span>
                    <span className="drawer-result-detail">
                      {hit.kind === 'app' ? `App · ${hit.app.category}` : hit.action.detail}
                    </span>
                  </span>
                  {hit.kind === 'app' ? <ChevronRight size={20} className="drawer-result-arrow" /> : <span className="drawer-result-kind">Setting</span>}
                </button>
              )
            })}
            {hits.length === 0 && (
              <div className="drawer-empty">
                <Search size={34} strokeWidth={1.4} />
                <p>No apps or settings match “{query}”</p>
                <span>Try a shorter word. Hidden apps stay out of results.</span>
              </div>
            )}
          </div>
        ) : (
          <>
            {suggestions.length > 0 && (
              <section className="drawer-suggest" aria-label="Suggested now">
                <h2>Suggested now</h2>
                <div className="suggest-list">
                  {suggestions.map((item) => {
                    const app = available.find((entry) => entry.id === item.appId)
                    if (!app) return null
                    return (
                      <button key={item.key} type="button" className="suggest-card" data-suggest-app={app.id} onClick={() => openApp(app.id)}>
                        <EditorIcon app={app} />
                        <span className="suggest-copy">
                          <span className="suggest-label">{item.label}</span>
                          <span className="suggest-detail">
                            {app.name} · {item.detail}
                          </span>
                        </span>
                        <ChevronRight size={20} className="suggest-arrow" />
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {groups.map((group) => (
              <section className="drawer-group" key={group.key} data-category={group.key}>
                <h2>
                  <span>{group.label}</span>
                  <span className="drawer-count" aria-label={`${group.apps.length} apps`}>
                    {group.apps.length}
                  </span>
                </h2>
                <div className="drawer-grid">
                  {group.apps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      className={`drawer-app ${s.appLabels ? '' : 'has-no-label'}`}
                      onClick={() => openApp(app.id)}
                      aria-label={app.name}
                    >
                      <EditorIcon app={app} />
                      {s.appLabels && <span>{app.name}</span>}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
      <GestureBar />
    </div>
  )
}
