/**
 * L2 style: size class, tone and frame resolve from the widget document.
 *
 * The size class is what later stages key art direction on, so it is part of
 * the rendered markup (`data-size`), not a CSS guess. The tone resolves `auto`
 * against the surface it is drawn on.
 */
import type { CSSProperties } from 'react'

import type { WidgetDoc } from '../contracts/documents'

export type ResolvedTone = 'light' | 'dark'

export function widgetTone(doc: WidgetDoc, surfaceTone: ResolvedTone): ResolvedTone {
  if (doc.tone === 'auto') return surfaceTone
  if (doc.tone === 'tinted') return surfaceTone
  return doc.tone
}

export function widgetSizeClass(doc: WidgetDoc): string {
  const degrees: Record<WidgetDoc['size'], { columns: number; rows: number }> = {
    small: { columns: 2, rows: 2 },
    medium: { columns: 4, rows: 2 },
    large: { columns: 4, rows: 4 },
    lock: { columns: 4, rows: 1 },
  }
  const size = degrees[doc.size]
  return `w-${doc.size} w-cols-${size.columns} w-rows-${size.rows}`
}

export function widgetFrameStyle(doc: WidgetDoc): CSSProperties {
  const { frame } = doc
  const radius = frame.mask === 'circle' ? '50%' : `${frame.radius}px`
  const style: CSSProperties = {
    borderRadius: radius,
    padding: frame.padding,
    borderWidth: frame.border,
    borderStyle: frame.border > 0 ? 'solid' : 'none',
    borderColor: 'color-mix(in srgb, currentColor 18%, transparent)',
    overflow: 'hidden',
  }
  if (frame.background === 'solid') style.background = frame.fill ?? 'color-mix(in srgb, currentColor 8%, transparent)'
  if (frame.background === 'image' && frame.image) style.backgroundImage = `url(${frame.image})`
  if (frame.background === 'glass') style.backdropFilter = 'blur(18px)'
  if (frame.material === 'grain') style.backgroundBlendMode = 'overlay'
  if (frame.shadow === 'soft') style.boxShadow = '0 12px 32px rgb(0 0 0 / 22%)'
  if (frame.shadow === 'hard') style.boxShadow = '4px 4px 0 currentColor'
  return style
}

export function widgetDensity(doc: WidgetDoc): 'airy' | 'balanced' | 'dense' {
  return doc.artDirection.density
}
