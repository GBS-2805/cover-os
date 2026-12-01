import { Heart, ListMusic, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward } from 'lucide-react'
import type { CSSProperties } from 'react'

import { AppHeader } from '../components/ui'
import { WireCircle } from '../components/wire'
import { duration } from '../lib/format'
import { useOS, usePlayer } from '../store'
import type { AppProps } from '../types'

export function MusicApp({ close }: AppProps) {
  const { toast, openSettings } = useOS()
  const { track, tracks, playing, position, progress, liked, shuffle, hasMedia, native, access, canPlay, canNext, canPrev, canSeek, appLabel, togglePlay, next, prev, seek, like, toggleShuffle, play } = usePlayer()
  const isLiked = liked.includes(track.id)

  return (
    <div className="app music-app">
      <AppHeader
        title={native ? 'Media session' : 'Now playing'}
        subtitle={hasMedia ? (track.album || appLabel) : native ? 'Nothing playing' : track.album}
        onBack={close}
        right={
          !native ? (
            <button type="button" className="round-ghost" onClick={() => toast('Queue: 6 tracks')} aria-label="Queue">
              <ListMusic size={24} />
            </button>
          ) : undefined
        }
      />
      <div className="app-scroll">
        <div
          className={`music-art ${track.artUrl ? 'has-image' : ''}`}
          style={track.artUrl ? undefined : { background: `linear-gradient(150deg, ${track.art[0]}, ${track.art[1]})` }}
        >
          {track.artUrl ? <img className="music-art-img" src={track.artUrl} alt="" /> : <WireCircle />}
          <span className="music-art-label">{hasMedia ? (track.album || appLabel) : 'No active session'}</span>
        </div>

        <div className="music-title-row">
          <div>
            <h2>{hasMedia ? track.title : 'Nothing playing'}</h2>
            <p>{hasMedia ? (track.artist || 'Artist not reported') : native ? 'Start audio in any app to control it here.' : 'Press play to start the demo.'}</p>
          </div>
          {!native && (
            <button
              type="button"
              className={`round-ghost ${isLiked ? 'is-liked' : ''}`}
              onClick={() => like(track.id)}
              aria-label={isLiked ? 'Remove from favourites' : 'Add to favourites'}
              aria-pressed={isLiked}
            >
              <Heart size={24} fill={isLiked ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        {native && !access && (
          <button type="button" className="settings-row is-button music-access" onClick={() => openSettings('notifications')}>
            <span className="settings-row-text">
              <span className="settings-row-title">Notification access needed</span>
              <span className="settings-row-detail">Android only reveals media sessions to granted listeners</span>
            </span>
            <span className="settings-tag">Open</span>
          </button>
        )}

        <label className="seek">
          <input
            type="range"
            min={0}
            max={Math.max(1, track.length)}
            step={1}
            value={position}
            aria-label="Seek"
            disabled={!hasMedia || track.length <= 0 || (native && (!access || !canSeek))}
            onChange={(event) => seek(Number(event.target.value))}
            style={{ '--progress': `${progress * 100}%` } as CSSProperties}
          />
          <span className="seek-times">
            <span>{duration(position)}</span>
            <span>{track.length > 0 ? `-${duration(track.length - position)}` : '—'}</span>
          </span>
        </label>
        {native && hasMedia && !canSeek && (
          <p className="app-footnote">This app’s media session does not expose seek control.</p>
        )}
        {native && hasMedia && track.length <= 0 && (
          <p className="app-footnote">Android has not reported a duration for this session, so the cover does not show one.</p>
        )}

        <div className="music-controls">
          {!native ? (
            <button type="button" className={`round-ghost ${shuffle ? 'is-on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle">
              <Shuffle size={24} />
            </button>
          ) : (
            <span className="music-control-spacer" />
          )}
          <button type="button" className="round-ghost" onClick={prev} disabled={!canPrev} aria-label="Previous">
            <SkipBack size={34} fill="currentColor" />
          </button>
          <button type="button" className="music-play" onClick={togglePlay} disabled={!canPlay} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause size={44} fill="currentColor" /> : <Play size={44} fill="currentColor" />}
          </button>
          <button type="button" className="round-ghost" onClick={next} disabled={!canNext} aria-label="Next">
            <SkipForward size={34} fill="currentColor" />
          </button>
          {!native ? (
            <button type="button" className="round-ghost" onClick={() => toast('Repeat: album')} aria-label="Repeat">
              <Repeat size={24} />
            </button>
          ) : (
            <span className="music-control-spacer" />
          )}
        </div>

        {!native && (
          <section className="music-queue">
            <h2>Up next</h2>
            <ul>
              {tracks.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`queue-row ${item.id === track.id ? 'is-current' : ''}`}
                    onClick={() => play(item.id)}
                  >
                    <span className="queue-art" style={{ background: `linear-gradient(140deg, ${item.art[0]}, ${item.art[1]})` }} />
                    <span className="queue-copy">
                      <span className="queue-title">{item.title}</span>
                      <span className="queue-artist">{item.artist}</span>
                    </span>
                    <span className="queue-length">{item.id === track.id && playing ? 'Playing' : duration(item.length)}</span>
                    {item.id === track.id && playing ? <span className="queue-bars" aria-hidden><i /><i /><i /></span> : <span className="queue-index">{String(index + 1).padStart(2, '0')}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {native && hasMedia && (
          <section className="music-queue">
            <h2>Source</h2>
            <div className="settings-row">
              <span className="settings-row-text">
                <span className="settings-row-title">{appLabel || 'Android media session'}</span>
                <span className="settings-row-detail">Transport commands are sent to the real session, so playback continues in that app.</span>
              </span>
            </div>
          </section>
        )}

        <p className="app-footnote">
          {native
            ? 'This screen mirrors the phone’s active MediaSession. Pause, skip and seek act on the real playback session; there is no audio rendered inside the cover.'
            : 'Playback is simulated on the cover preview; audio is handled by your phone app.'}
        </p>
      </div>
    </div>
  )
}
