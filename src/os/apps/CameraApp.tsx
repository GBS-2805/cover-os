import { Camera, ChevronLeft, RefreshCw, ShieldAlert, SwitchCamera, Zap, ZapOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { isNative } from '../native'
import { useOS, useData } from '../store'
import type { AppProps } from '../types'

type Status = 'starting' | 'live' | 'denied' | 'demo'

export function CameraApp({ close }: AppProps) {
  const { toast, openSettings } = useOS()
  const { addPhoto, photos } = useData()
  const native = isNative()
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [status, setStatus] = useState<Status>('starting')
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [flash, setFlash] = useState(false)
  const [lit, setLit] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [zoomOpen, setZoomOpen] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (status === 'demo') return
    let cancelled = false

    const start = async () => {
      setStatus('starting')
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('denied')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1440 }, height: { ideal: 1440 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        setStatus('live')
      } catch {
        if (!cancelled) setStatus('denied')
      }
    }

    void start()

    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [facing, attempt])

  // The <video> stays mounted while the stream connects. Assigning srcObject
  // in the start callback used to run before the element existed (it was only
  // rendered once status was 'live'), so the camera mounted black. Attaching
  // here guarantees the stream lands on a node that is in the DOM.
  useEffect(() => {
    if (status !== 'live') return
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return
    if (video.srcObject !== stream) video.srcObject = stream
    void video.play().catch(() => undefined)
  }, [status])

  const shut = () => {
    setFlash(true)
    window.setTimeout(() => setFlash(false), 240)

    if (status === 'live' && videoRef.current) {
      const video = videoRef.current
      const canvas = document.createElement('canvas')
      const size = 760
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const vw = video.videoWidth || 1280
      const vh = video.videoHeight || 720
      const side = Math.min(vw, vh)
      const sx = (vw - side) / 2
      const sy = (vh - side) / 2
      if (facing === 'user') {
        ctx.translate(size, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size)
      addPhoto({ kind: 'image', src: canvas.toDataURL('image/jpeg', 0.78) })
      toast('Saved to Photos')
      return
    }

    if (status === 'demo') {
      const art = ['dusk', 'petal', 'rings', 'grain', 'flux'][Math.floor(Math.random() * 5)]
      addPhoto({ kind: 'art', art })
      toast('Demo frame saved to Photos')
    }
  }

  return (
    <div className="app camera-app">
      <div className="camera-stage">
        <video
          ref={videoRef}
          className={`camera-video ${status === 'live' ? 'is-live' : ''}`}
          playsInline
          muted
          autoPlay
          style={{ transform: `scale(${facing === 'user' ? -zoom : zoom}, ${zoom})` }}
        />
        {status === 'demo' ? (
          <div className="camera-demo">
            <span className="camera-demo-sun" />
            <span className="camera-demo-hill a" />
            <span className="camera-demo-hill b" />
            <div className="camera-demo-meta">
              <Camera size={30} />
              <span>Demo viewfinder · no camera feed</span>
            </div>
          </div>
        ) : status !== 'live' ? (
          <div className="camera-wait">
            {status === 'starting' ? (
              <p>Opening camera…</p>
            ) : (
              <>
                <ShieldAlert size={46} />
                <p>Camera access is blocked</p>
                <span>
                  {native
                    ? 'Allow the camera permission for Lumen Cover in Android Settings, then retry.'
                    : 'Allow camera access in the browser, or try the demo viewfinder.'}
                </span>
                <div className="camera-wait-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setStatus('starting')
                      setAttempt((value) => value + 1)
                    }}
                  >
                    <RefreshCw size={20} /> Retry
                  </button>
                  {native && (
                    <button type="button" className="primary-button" onClick={() => openSettings('app')}>
                      <ShieldAlert size={20} /> App permissions
                    </button>
                  )}
                  {!native && (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => {
                        streamRef.current?.getTracks().forEach((track) => track.stop())
                        streamRef.current = null
                        setStatus('demo')
                      }}
                    >
                      <Camera size={20} /> Demo viewfinder
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ) : null}

        <div className="camera-ui">
          <header className="camera-head">
            <button type="button" className="camera-round" onClick={close} aria-label="Close camera">
              <ChevronLeft size={26} />
            </button>
            <span className="camera-mode">PHOTO · {status === 'live' ? 'LIVE' : status === 'demo' ? 'DEMO' : 'STANDBY'}</span>
            <button
              type="button"
              className={`camera-round ${lit ? 'is-on' : ''}`}
              onClick={() => setLit((value) => !value)}
              aria-label="Toggle fill light"
              aria-pressed={lit}
            >
              {lit ? <Zap size={24} /> : <ZapOff size={24} />}
            </button>
          </header>

          <div className="camera-guides" aria-hidden>
            <span className="guide tl" />
            <span className="guide tr" />
            <span className="guide bl" />
            <span className="guide br" />
          </div>
        </div>

        <footer className="camera-foot">
          <div className="camera-zoom">
            {[1, 2, 4].map((value) => (
              <button key={value} type="button" className={`zoom-chip ${zoom === value ? 'is-on' : ''}`} onClick={() => { setZoom(value); setZoomOpen(true); window.setTimeout(() => setZoomOpen(false), 900) }}>
                {value}×
              </button>
            ))}
          </div>
          <div className="camera-shutter-row">
            <button type="button" className="camera-gallery" onClick={() => toast(`${photos.length} photos in gallery`)} aria-label="Gallery">
              <span className="camera-gallery-art" />
              <span>{photos.length}</span>
            </button>
            <button
              type="button"
              className={`shutter ${status === 'starting' ? 'is-busy' : ''}`}
              onClick={shut}
              disabled={status === 'starting'}
              aria-label="Take photo"
            >
              <span />
            </button>
            <button type="button" className="camera-flip" onClick={() => setFacing((value) => (value === 'user' ? 'environment' : 'user'))} aria-label="Switch camera">
              <SwitchCamera size={26} />
            </button>
          </div>
          <p className="camera-hint">
            {status === 'live' ? 'Tap the shutter to save a square frame in Photos.' : status === 'demo' ? 'Demo viewfinder · the shutter saves a generated frame.' : 'Waiting for the camera.'}
          </p>
        </footer>

        {flash && <div className="camera-flash" aria-hidden />}
        {lit && <div className="camera-fill" aria-hidden />}
        {zoomOpen && <div className="camera-zoom-badge">{zoom}×</div>}
      </div>
    </div>
  )
}
