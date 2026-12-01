import { Delete } from 'lucide-react'
import { useEffect, useState } from 'react'

import '../pin.css'
import { useOS } from '../store'

/** A focused gate, not a fake system lock: the PIN protects launches from
 * Lumen, while Android keeps ownership of the device lock and encryption. */
export function PinGate() {
  const { pendingLock, apps, submitPin, cancelUnlock, pinError, tap } = useOS()
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setPin('')
    setBusy(false)
  }, [pendingLock])

  if (!pendingLock) return null
  const app = apps.find((candidate) => candidate.id === pendingLock)

  const submit = async () => {
    if (busy) return
    setBusy(true)
    await submitPin(pin)
    setBusy(false)
  }

  return (
    <div className="pin-gate" role="dialog" aria-modal="true" aria-labelledby="pin-gate-title">
      <div className="pin-gate-card">
        <p className="pin-gate-kicker">Locked app</p>
        <h2 id="pin-gate-title">{app?.name ?? 'This app'} is locked</h2>
        <p className="pin-gate-copy">Enter your Lumen PIN to open it.</p>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <input
            className="pin-gate-input"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={8}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 8))}
            aria-label="PIN"
            placeholder="••••"
            autoFocus
          />

          <div className="pin-pad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                className="pin-key"
                onClick={() => {
                  tap()
                  setPin((current) => (current.length < 8 ? `${current}${digit}` : current))
                }}
              >
                {digit}
              </button>
            ))}
            <button type="button" className="pin-key pin-key-quiet" onClick={cancelUnlock}>
              Cancel
            </button>
            <button
              type="button"
              className="pin-key"
              onClick={() => {
                tap()
                setPin((current) => (current.length < 8 ? `${current}0` : current))
              }}
            >
              0
            </button>
            <button
              type="button"
              className="pin-key pin-key-quiet"
              aria-label="Delete last digit"
              onClick={() => {
                tap()
                setPin((current) => current.slice(0, -1))
              }}
            >
              <Delete size={22} />
            </button>
          </div>

          {pinError && <p className="pin-error" role="alert">{pinError}</p>}

          <button type="submit" className="primary-button pin-submit" disabled={busy || pin.length < 4}>
            {busy ? 'Checking…' : 'Unlock'}
          </button>
        </form>
      </div>
    </div>
  )
}
