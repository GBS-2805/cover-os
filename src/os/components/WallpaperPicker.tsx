/**
 * One wallpaper picker for every surface.
 *
 * The OS Appearance page and Studio's app-scope editor both render this
 * component: selection, the adopted image, the photo gallery and image upload
 * exist here once, so the two surfaces cannot drift apart.
 */
import { useRef, useState } from 'react'

import { SHELF_WALLPAPER_LIST, shelfImage } from '../assets/registry'
import { WALLPAPERS } from '../defaults'
import { fileToWallpaper } from '../lib/wallpaper'
import type { Photo } from '../types'
import { WallThumb } from './Wallpaper'

export interface WallpaperChoice {
  id: string
  custom?: string
}

export interface WallpaperPatch {
  id?: string
  custom?: string
}

export function wallpaperName(value: WallpaperChoice): string {
  if (value.id === 'custom' && value.custom) return 'Phone photo'
  return WALLPAPERS.find((wall) => wall.id === value.id)?.name ?? shelfImage(value.id)?.name ?? 'Photo'
}

export function WallpaperPicker({
  value,
  onChange,
  photos = [],
  onAdopt,
  adoptDetail,
  notice = '',
  label = 'Wallpaper',
  className = '',
}: {
  value: WallpaperChoice
  onChange: (patch: WallpaperPatch) => void
  /** Photos already captured in Lumen; rendered as extra wallpaper choices. */
  photos?: Photo[]
  /** Native only: adopt Android's current wallpaper. */
  onAdopt?: () => void
  adoptDetail?: string
  /** A caller-owned status line, e.g. an Android permission result. */
  notice?: string
  label?: string
  className?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')

  const choose = async (file: File | undefined) => {
    if (!file) return
    try {
      const custom = await fileToWallpaper(file)
      setError('')
      onChange({ id: 'custom', custom })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'That image could not be applied.')
    }
  }

  return (
    <div
      className={`wallpaper-picker ${className}`.trim()}
      data-wallpaper-picker
      data-wallpaper-selected={value.id}
      role="group"
      aria-label={label}
    >
      <div className="wall-picker">
        {value.custom && (
          <button
            type="button"
            className={`wall-option ${value.id === 'custom' ? 'is-on' : ''}`}
            data-wallpaper="custom"
            onClick={() => onChange({ id: 'custom' })}
            aria-pressed={value.id === 'custom'}
          >
            <span className="wall-thumb">
              <img src={value.custom} alt="" />
            </span>
            <span>Phone</span>
          </button>
        )}
        {[...WALLPAPERS, ...SHELF_WALLPAPER_LIST].map((wall) => (
          <button
            key={wall.id}
            type="button"
            className={`wall-option ${value.id === wall.id ? 'is-on' : ''}`}
            data-wallpaper={wall.id}
            onClick={() => onChange({ id: wall.id })}
            aria-pressed={value.id === wall.id}
          >
            <WallThumb id={wall.id} />
            <span>{wall.name}</span>
          </button>
        ))}
      </div>

      {photos.length > 0 && (
        <>
          <p className="settings-sublabel">From Photos</p>
          <div className="wall-picker">
            {photos.slice(0, 4).map((photo) => {
              const id = photo.kind === 'image' ? `photo:${photo.id}` : photo.art ?? 'bloom'
              return (
                <button
                  key={photo.id}
                  type="button"
                  className={`wall-option ${value.id === id ? 'is-on' : ''}`}
                  data-wallpaper={id}
                  onClick={() => onChange({ id })}
                  aria-pressed={value.id === id}
                >
                  {photo.kind === 'image' && photo.src ? (
                    <span className="wall-thumb">
                      <img src={photo.src} alt="" />
                    </span>
                  ) : (
                    <WallThumb id={photo.art ?? 'bloom'} />
                  )}
                  <span>Photo</span>
                </button>
              )
            })}
          </div>
        </>
      )}

      <div className="wallpaper-picker-actions">
        {onAdopt && (
          <button type="button" className="wallpaper-action" data-wallpaper-adopt onClick={onAdopt}>
            Use current wallpaper
          </button>
        )}
        <button type="button" className="wallpaper-action" data-wallpaper-upload onClick={() => input.current?.click()}>
          Choose an image
        </button>
        <input
          ref={input}
          className="hidden-input"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            void choose(file)
          }}
        />
      </div>

      {(error || notice || adoptDetail) && <p className="settings-note">{error || notice || adoptDetail}</p>}
    </div>
  )
}
