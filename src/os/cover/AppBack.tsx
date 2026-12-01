/**
 * The way back from an app opened on the cover.
 *
 * An app the cover launches covers the face, and the cover has no Esc key to lean on: without a visible
 * control, a phone on the hinge is stuck in whatever opened. This is that control — a 44 px pill in the
 * app's top-left corner, in the same mono voice as the face's own controls.
 *
 * It sits in the app's 112 px status strip, centred: every app screen paints that strip with its own
 * stacking context, so a control under it looks present but never receives the tap, and the strip's
 * left gutter belongs to the camera cutout while its right end holds the status icons.
 */
import type { CSSProperties } from 'react'

import { coverRadius } from './tokens'

export interface CoverAppBackProps {
  onBack: () => void
  /** What the control says and announces; the cover's own default. */
  label?: string
}

export function CoverAppBack({ onBack, label = 'Back to cover' }: CoverAppBackProps) {
  return (
    <button type="button" data-cover-app-back="" aria-label={label} onClick={onBack} style={pill}>
      <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>
        ‹
      </span>
      {label}
    </button>
  )
}

const pill: CSSProperties = {
  position: 'absolute',
  top: 34,
  left: '50%',
  transform: 'translateX(-50%)',
  height: 44,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '0 16px 0 12px',
  border: '1px solid rgba(255, 255, 255, 0.28)',
  borderRadius: coverRadius('pill'),
  /* Ink on a dark pill, so it reads over a light app screen and a dark one alike. */
  background: 'rgba(18, 18, 18, 0.82)',
  color: '#ECEAE2',
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  letterSpacing: '.08em',
  textTransform: 'uppercase',
  cursor: 'pointer',
  pointerEvents: 'auto',
  /* Above the app's own status strip and content, so nothing paints over the way out. */
  zIndex: 40,
  backdropFilter: 'blur(6px)',
}
