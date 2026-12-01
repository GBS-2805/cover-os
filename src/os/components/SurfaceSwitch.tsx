import type { CSSProperties } from 'react'

import type { EditableSurface } from '../surfaceSwitch'

/** Each editor skins the switch in its own language; the behaviour and the attributes are this file's. */
export interface SurfaceSwitchSkin {
  box: CSSProperties
  boxClassName?: string
  buttonClassName?: string
  onClassName?: string
  on: CSSProperties
  /** A screen that is not current but is reachable. */
  offLive: CSSProperties
  /** A screen with nowhere to go: no handler was given, so the side stays inert rather than pretending. */
  off: CSSProperties
}

const SIDES: EditableSurface[] = ['cover', 'main']
const LABEL: Record<EditableSurface, string> = { cover: 'Cover', main: 'Main' }

/**
 * Which screen is being edited. Both editors render this one control, so "Cover / Main" means the same thing on
 * either side, and a side with no destination stays disabled instead of silently doing nothing.
 */
export function SurfaceSwitch({
  surface,
  onSwitch,
  skin,
}: {
  surface: EditableSurface
  onSwitch?: (next: EditableSurface) => void
  skin: SurfaceSwitchSkin
}) {
  return (
    <div
      data-surface-switch=""
      role="group"
      aria-label="Which screen is being edited"
      className={skin.boxClassName}
      style={skin.box}
    >
      {SIDES.map((side) => {
        const current = side === surface
        const live = current || Boolean(onSwitch)
        const className = [skin.buttonClassName, current ? skin.onClassName : ''].filter(Boolean).join(' ')
        return (
          <button
            key={side}
            type="button"
            data-cover-switch={side}
            aria-pressed={current}
            {...(live
              ? {
                  onClick: () => {
                    if (!current) onSwitch?.(side)
                  },
                }
              : { disabled: true, 'aria-disabled': true as const, title: `${LABEL[side]} has no editor here` })}
            {...(className ? { className } : {})}
            style={current ? skin.on : live ? skin.offLive : skin.off}
          >
            {LABEL[side]}
          </button>
        )
      })}
    </div>
  )
}
