import { Bluetooth, Moon, Plane, Wifi } from 'lucide-react'
import type { ReactNode } from 'react'

import { useNow } from '../lib/hooks'
import { formatTime } from '../lib/format'
import { useOS } from '../store'

export function StatusBar({ minimal = false, action }: { minimal?: boolean; action?: ReactNode }) {
  const { s, sys } = useOS()
  const now = useNow(15_000)
  const battery = sys.battery

  return (
    <div className={`statusbar ${minimal ? 'is-minimal' : ''}`}>
      <div className="status-left">
        {!minimal && <span className="status-time">{formatTime(now, s.time24)}</span>}
        {sys.dnd === true && <Moon size={19} strokeWidth={2} aria-label="Do not disturb" />}
        {sys.airplane && <Plane size={18} strokeWidth={2} aria-label="Airplane mode" />}
      </div>
      <div className="status-right">
        {sys.wifi === true && !sys.airplane && <Wifi size={20} strokeWidth={2} aria-label="Wi-Fi connected" />}
        {sys.bluetooth === true && !sys.airplane && <Bluetooth size={18} strokeWidth={2} aria-label="Bluetooth on" />}
        <span
          className={`status-battery ${sys.charging === true ? 'is-charging' : ''} ${battery == null ? 'is-unknown' : ''}`}
          aria-label={battery == null ? 'Battery level unavailable' : `Battery ${battery}%`}
        >
          <span className="battery-shell">
            {battery != null && <span className="battery-fill" style={{ width: `${battery}%` }} />}
          </span>
          {s.showBatteryPct && <span className="battery-pct">{battery ?? '—'}</span>}
        </span>
        {action}
      </div>
    </div>
  )
}
