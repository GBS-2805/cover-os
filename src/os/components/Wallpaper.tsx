import type { CSSProperties } from 'react'

import { shelfImage } from '../assets/registry'
import { useData } from '../store'

/**
 * Ten procedural wallpapers, built from layered gradients so the OS can tint
 * them with the chosen accent instead of shipping bitmaps. Gallery shots can
 * also be used: a photo id in the form `photo:<id>`.
 */
export function Wallpaper({
  id,
  dim = 24,
  custom,
  className = '',
  variant = 'cover',
}: {
  id: string
  dim?: number
  custom?: string
  className?: string
  variant?: 'cover' | 'inner'
}) {
  const { photos } = useData()
  const photoId = id.startsWith('photo:') ? id.slice(6) : null
  const photo = photoId ? photos.find((p) => p.id === photoId) : null
  const art = photo?.kind === 'art' ? photo.art : null
  const shelf = shelfImage(id)
  const image =
    id === 'custom'
      ? custom ?? null
      : photo?.kind === 'image'
        ? photo.src
        : shelf
          ? shelf.kind === 'wallpaper'
            ? shelf[variant]
            : shelf.src
          : null

  if (image) {
    return (
      <div className={`wallpaper ${className}`} aria-hidden data-wallpaper-asset={shelf?.id}>
        <img className="wallpaper-photo" src={image} alt="" />
        <div className="wallpaper-scrim" style={{ '--dim': `${dim}%` } as CSSProperties} />
      </div>
    )
  }

  const showAstronaut = (art ?? id) === 'abyss' && !className.includes('theme-preset') // preset thumbnails stay lightweight

  return (
    <div className={`wallpaper wall-${art ?? id} ${className}`} aria-hidden>
      <div className="wallpaper-layer a" />
      <div className="wallpaper-layer b" />
      <div className="wallpaper-layer c" />
      <div className="wallpaper-grain" />
      {showAstronaut && (
        <div className="abyss-art">
          <span className="abyss-beam" />
          <span className="abyss-planet" />
          <svg className="abyss-astronaut" viewBox="0 0 120 170" shapeRendering="crispEdges">
            <g fill="#b8c7c4">
              <rect x="43" y="30" width="34" height="31" />
              <rect x="47" y="24" width="26" height="8" />
              <rect x="38" y="66" width="44" height="48" />
              <rect x="30" y="70" width="10" height="37" />
              <rect x="80" y="66" width="12" height="43" />
              <rect x="46" y="112" width="13" height="38" />
              <rect x="63" y="110" width="13" height="36" />
              <rect x="30" y="148" width="16" height="9" />
              <rect x="70" y="145" width="16" height="9" />
            </g>
            <g fill="#82928f">
              <rect x="29" y="58" width="13" height="14" />
              <rect x="80" y="54" width="10" height="14" />
              <rect x="46" y="66" width="5" height="43" />
              <rect x="70" y="66" width="4" height="43" />
              <rect x="46" y="112" width="5" height="33" />
              <rect x="72" y="110" width="4" height="31" />
            </g>
            <g fill="#0b4f59">
              <rect x="50" y="37" width="22" height="16" />
              <rect x="52" y="39" width="18" height="10" fill="#1c7d83" />
            </g>
            <g fill="#eef4ef">
              <rect x="50" y="74" width="17" height="9" />
              <rect x="48" y="97" width="26" height="5" />
            </g>
            <g fill="#17343a">
              <rect x="54" y="80" width="12" height="5" />
              <rect x="51" y="86" width="17" height="3" />
              <rect x="52" y="119" width="20" height="4" />
            </g>
          </svg>
        </div>
      )}
      <div className="wallpaper-scrim" style={{ '--dim': `${dim}%` } as CSSProperties} />
    </div>
  )
}

export function WallThumb({ id, className = '' }: { id: string; className?: string }) {
  return (
    <span className={`wall-thumb ${className}`}>
      <Wallpaper id={id} dim={8} />
    </span>
  )
}
