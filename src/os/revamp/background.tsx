/**
 * P6: the ambient field behind the page.
 *
 * CSS only — gradient layers, blurred orbs and a dot grain — because the shell
 * takes no canvas without a renderer decision. A canvas or WebGL version
 * (metaballs that merge, a peel) is the other half of the probe's question.
 */
import type { CSSProperties } from 'react'

import type { BackgroundDoc } from '../contracts/documents'
import './background.css'

/** Speed 0–100 becomes a 60 s–10 s loop; faster is shorter. */
const duration = (speed: number) => `${Math.max(10, 60 - speed * 0.5)}s`

export function BackgroundField({ doc }: { doc: BackgroundDoc }) {
  if (doc.mode === 'none') return null
  const [a, b = a, c = b] = doc.stops
  const style = {
    '--field-a': a,
    '--field-b': b,
    '--field-c': c,
    '--field-speed': duration(doc.speed),
    '--field-grain': String(Math.min(1, doc.grain / 100)),
  } as CSSProperties
  return (
    <div
      className={`ed-field is-${doc.mode}`}
      data-background-field
      data-background-mode={doc.mode}
      style={style}
      aria-hidden
    >
      <span className="ed-field-orb a" />
      <span className="ed-field-orb b" />
      <span className="ed-field-orb c" />
      <span className="ed-field-grain" />
    </div>
  )
}
