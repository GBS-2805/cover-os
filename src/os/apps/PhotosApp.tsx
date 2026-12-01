import { ChevronLeft, ImageIcon, Trash2, Wallpaper as WallpaperIcon } from 'lucide-react'
import { useState } from 'react'

import { Wallpaper } from '../components/Wallpaper'
import { AppHeader, EmptyState } from '../components/ui'
import { shortDate } from '../lib/format'
import { useData, useOS } from '../store'
import type { AppProps } from '../types'

export function PhotosApp({ close }: AppProps) {
  const { photos, deletePhoto } = useData()
  const { set, toast, openApp } = useOS()
  const [viewing, setViewing] = useState<string | null>(null)
  const photo = photos.find((item) => item.id === viewing)

  if (photo) {
    return (
      <div className="app photos-app">
        <header className="app-head">
          <button type="button" className="round-button" onClick={() => setViewing(null)} aria-label="Back to gallery">
            <ChevronLeft size={24} />
          </button>
          <div className="app-head-text">
            <h1>Photo</h1>
            <p>{shortDate(new Date(photo.created))}</p>
          </div>
        </header>
        <div className="photo-view">
          {photo.kind === 'image' && photo.src ? (
            <img src={photo.src} alt="Captured on the cover screen" />
          ) : (
            <div className="photo-view-art">
              <Wallpaper id={photo.art ?? 'bloom'} dim={0} />
            </div>
          )}
        </div>
        <div className="photo-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              set('wallpaper', photo.kind === 'image' ? `photo:${photo.id}` : photo.art ?? 'bloom')
              toast('Set as cover wallpaper')
            }}
          >
            <WallpaperIcon size={22} /> Set as wallpaper
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              deletePhoto(photo.id)
              setViewing(null)
              toast('Photo deleted')
            }}
          >
            <Trash2 size={22} /> Delete
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <AppHeader
        title="Photos"
        subtitle={`${photos.length} on this cover`}
        onBack={close}
        right={
          <button type="button" className="round-button" onClick={() => openApp('camera')} aria-label="Open camera">
            <ImageIcon size={23} />
          </button>
        }
      />
      <div className="app-scroll">
        {photos.length === 0 ? (
          <EmptyState icon={<ImageIcon size={38} />} title="No photos yet" detail="Open the camera and take a square frame — it lands here." />
        ) : (
          <div className="photo-grid">
            {photos.map((item) => (
              <button key={item.id} type="button" className="photo-cell" onClick={() => setViewing(item.id)} aria-label="Open photo">
                {item.kind === 'image' && item.src ? (
                  <img src={item.src} alt="" />
                ) : (
                  <Wallpaper id={item.art ?? 'bloom'} dim={0} />
                )}
                <span className="photo-cell-date">{shortDate(new Date(item.created)).split(',')[0]}</span>
              </button>
            ))}
          </div>
        )}
        <p className="app-footnote">Photos are stored only on this device, in this browser.</p>
      </div>
    </div>
  )
}
