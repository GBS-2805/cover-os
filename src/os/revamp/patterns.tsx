/**
 * Lumen pattern recipes.
 *
 * Every recipe is original, deterministic and generated from a seed. The
 * pattern is a static SVG composition: no scripts, no external references, no
 * user-supplied path data. One Evolve dial moves the composition through a
 * curated calm -> characteristic -> extreme path rather than changing opacity.
 */
import { useMemo, type ReactNode } from 'react'

export type PatternId =
  | 'field'
  | 'drift'
  | 'loom'
  | 'interference'
  | 'mycelium'
  | 'ripple'
  | 'quadrant'
  | 'orbit'
  | 'strata'
  | 'coil'
  | 'current'
  | 'flora'

export interface PatternSpec {
  id: PatternId
  name: string
  family: 'grid' | 'flow' | 'distortion' | 'radial' | 'isometric' | 'organic' | 'physics'
  note: string
}

export interface PatternPalette {
  ink: string
  accent: string
  muted: string
}

export const PATTERN_SPECS: readonly PatternSpec[] = [
  { id: 'field', name: 'Field', family: 'grid', note: 'A measured grid that opens into a focus.' },
  { id: 'drift', name: 'Drift', family: 'flow', note: 'Short rows turning through a flow field.' },
  { id: 'loom', name: 'Loom', family: 'distortion', note: 'A grid pulled like cloth on a frame.' },
  { id: 'interference', name: 'Interference', family: 'physics', note: 'Two wave sources meeting in a mesh.' },
  { id: 'mycelium', name: 'Mycelium', family: 'organic', note: 'A seeded network of near neighbours.' },
  { id: 'ripple', name: 'Ripple', family: 'radial', note: 'Hand-drawn rings around a quiet centre.' },
  { id: 'quadrant', name: 'Quadrant', family: 'grid', note: 'Swiss arcs turning inside a module.' },
  { id: 'orbit', name: 'Orbit', family: 'isometric', note: 'A cube field carved into a sphere.' },
  { id: 'strata', name: 'Strata', family: 'isometric', note: 'Folded bands stacked into a wall.' },
  { id: 'coil', name: 'Coil', family: 'radial', note: 'A stack of arcs twisting into a knot.' },
  { id: 'current', name: 'Current', family: 'flow', note: 'Parallel lines crossing a moving field.' },
  { id: 'flora', name: 'Flora', family: 'organic', note: 'Phyllotaxis seeds opening into a bloom.' },
]

const TAU = Math.PI * 2
const round = (value: number) => Math.round(value * 100) / 100
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

/** A tiny deterministic PRNG. No Math.random is used at render time. */
function seeded(seed: number) {
  let state = (seed | 0) || 1
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function alongPath(points: { x: number; y: number }[]) {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${round(point.x)} ${round(point.y)}`).join(' ')
}

function field(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 11)
  const cols = 22
  const rows = 30
  const cx = 50 + (random() - 0.5) * 10 * t
  const cy = 49 + (random() - 0.5) * 10 * t
  const radius = 20 + t * 44
  const out: ReactNode[] = []
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = 3 + (col / (cols - 1)) * 94
      const y = 3 + (row / (rows - 1)) * 94
      const distance = Math.hypot(x - cx, y - cy)
      const presence = clamp(1 - distance / radius)
      if (presence <= 0.02 && t > 0.72) continue
      const stepped = 0.55 + Math.floor((1 - presence) * (3 + t * 5)) / (3 + t * 5) * 0.45
      const size = (0.55 + presence * 1.4) * (0.85 + t * 0.55)
      const active = t > 0.66 ? presence < 0.68 : presence > 0.16
      if (!active) continue
      const warm = (row + col + Math.round(t * 7)) % 9 === 0
      const fill = warm ? palette.accent : palette.ink
      const common = {
        fill,
        opacity: round((0.16 + presence * 0.6) * (0.8 + stepped * 0.2)),
      }
      const key = `f-${row}-${col}`
      if (t > 0.52) {
        out.push(<rect key={key} {...common} x={round(x - size)} y={round(y - size)} width={round(size * 2)} height={round(size * 2)} transform={`rotate(${round((row + col) * 9 + t * 40)} ${round(x)} ${round(y)})`} />)
      } else {
        out.push(<circle key={key} {...common} cx={round(x)} cy={round(y)} r={round(size)} />)
      }
    }
  }
  return out
}

function drift(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 23)
  const out: ReactNode[] = []
  const rows = 18
  const cols = 16
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = 4 + (col / (cols - 1)) * 92
      const y = 5 + (row / (rows - 1)) * 90
      const angle =
        Math.sin(x * 0.12 + y * 0.08 + t * 5.2) * 0.9 +
        Math.cos(y * 0.17 - x * 0.06 - t * 3.1) * 0.6
      const length = 2.2 + t * 7 + random() * 1.8
      const dx = Math.cos(angle) * length * 0.5
      const dy = Math.sin(angle) * length * 0.5
      out.push(
        <path
          key={`d-${row}-${col}`}
          d={`M${round(x - dx)} ${round(y - dy)} L${round(x + dx)} ${round(y + dy)}`}
          stroke={(row + col) % 7 === 0 ? palette.accent : palette.ink}
          strokeWidth={round(0.46 + t * 0.24)}
          strokeLinecap="round"
          opacity={round(0.22 + t * 0.42)}
        />,
      )
    }
  }
  return out
}

function loom(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 31)
  const out: ReactNode[] = []
  const count = 18
  const amplitude = 1.2 + t * 8
  const points = 28
  for (let i = 0; i < count; i += 1) {
    const base = 4 + (i / (count - 1)) * 92
    const phase = random() * TAU
    const vertical = Array.from({ length: points }, (_, p) => ({
      x: base + Math.sin((p / (points - 1)) * 9 + phase + t * 4) * amplitude,
      y: 4 + (p / (points - 1)) * 92,
    }))
    const horizontal = Array.from({ length: points }, (_, p) => ({
      x: 4 + (p / (points - 1)) * 92,
      y: base + Math.cos((p / (points - 1)) * 8 + phase - t * 3) * amplitude,
    }))
    out.push(
      <path key={`lv-${i}`} d={alongPath(vertical)} fill="none" stroke={palette.ink} strokeWidth={0.55} opacity={0.3} />,
      <path key={`lh-${i}`} d={alongPath(horizontal)} fill="none" stroke={i % 5 === 0 ? palette.accent : palette.muted} strokeWidth={0.55} opacity={0.25} />,
    )
  }
  return out
}

function interference(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 43)
  const out: ReactNode[] = []
  const lines = 44
  const amplitude = 1 + t * 6
  for (let line = 0; line < lines; line += 1) {
    const base = 2 + (line / (lines - 1)) * 96
    const phase = random() * TAU
    const points = Array.from({ length: 26 }, (_, p) => {
      const y = 3 + (p / 25) * 94
      const x =
        base +
        Math.sin(y * 0.1 + phase + t * 7) * amplitude +
        Math.cos(y * 0.23 - phase + t * 4) * amplitude * 0.42
      return { x, y }
    })
    out.push(
      <path
        key={`i-${line}`}
        d={alongPath(points)}
        fill="none"
        stroke={line % 9 === 0 ? palette.accent : palette.ink}
        strokeWidth={0.48}
        opacity={0.22 + t * 0.26}
      />,
    )
  }
  return out
}

function mycelium(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 59)
  const out: ReactNode[] = []
  const count = 38
  const nodes = Array.from({ length: count }, (_, id) => ({
    id,
    x: 5 + random() * 90,
    y: 5 + random() * 90,
    r: 0.5 + random() * 1.5,
  }))
  const reach = 12 + t * 22
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const distance = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y)
      if (distance > reach) continue
      out.push(
        <path
          key={`m-${i}-${j}`}
          d={`M${round(nodes[i].x)} ${round(nodes[i].y)} L${round(nodes[j].x)} ${round(nodes[j].y)}`}
          stroke={distance < reach * 0.38 ? palette.accent : palette.ink}
          strokeWidth={0.38}
          opacity={round(0.12 + (1 - distance / reach) * 0.4)}
        />,
      )
    }
  }
  for (const node of nodes) {
    out.push(<circle key={`n-${node.id}`} cx={round(node.x)} cy={round(node.y)} r={round(node.r + t * 0.65)} fill={palette.ink} opacity={0.52} />)
  }
  return out
}

function ripple(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 67)
  const out: ReactNode[] = []
  const rings = 16 + Math.round(t * 8)
  const amp = 0.8 + t * 4.8
  const phase = random() * TAU
  for (let ring = 0; ring < rings; ring += 1) {
    const radius = 7 + (ring / rings) * 39
    const points = Array.from({ length: 64 }, (_, p) => {
      const angle = (p / 64) * TAU
      const wobble =
        Math.sin(angle * 5 + phase + ring * 0.42 + t * 3) * amp +
        Math.cos(angle * 9 - phase + ring * 0.24) * amp * 0.28
      return {
        x: 50 + Math.cos(angle) * (radius + wobble),
        y: 50 + Math.sin(angle) * (radius + wobble),
      }
    })
    out.push(
      <path
        key={`r-${ring}`}
        d={`${alongPath(points)} Z`}
        fill="none"
        stroke={ring % 5 === 0 ? palette.accent : palette.ink}
        strokeWidth={0.48}
        opacity={round(0.18 + (ring / rings) * 0.32)}
      />,
    )
  }
  return out
}

function quadrant(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 73)
  const out: ReactNode[] = []
  const cols = 12
  const rows = 16
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cell = 5 + (col / cols) * 90
      const top = 3 + (row / rows) * 94
      const size = 3.4 + t * 2.6
      const presence = random()
      if (presence > 0.38 + t * 0.52) continue
      const turn = random() > 0.5 ? 1 : 0
      const flip = random() > 0.5 ? 1 : 0
      const x = cell + (flip ? size : 0)
      const y = top + (turn ? size : 0)
      out.push(
        <path
          key={`q-${row}-${col}`}
          d={`M${round(x)} ${round(y)} A${round(size)} ${round(size)} 0 0 ${turn ? 0 : 1} ${round(x + (flip ? -size : size))} ${round(y + (turn ? -size : size))}`}
          fill="none"
          stroke={(row + col) % 11 === 0 ? palette.accent : palette.ink}
          strokeWidth={0.62}
          opacity={0.24 + t * 0.3}
        />,
      )
    }
  }
  return out
}

function orbit(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 83)
  const out: ReactNode[] = []
  const latCount = 10
  const lonCount = 18
  const radius = 31 + t * 5
  for (let lat = 0; lat <= latCount; lat += 1) {
    const phi = -Math.PI / 2 + (lat / latCount) * Math.PI
    for (let lon = 0; lon < lonCount; lon += 1) {
      const theta = (lon / lonCount) * TAU + t * 0.7
      const x = 50 + Math.cos(phi) * Math.cos(theta) * radius
      const z = Math.cos(phi) * Math.sin(theta) * radius
      const y = 50 + Math.sin(phi) * radius
      const depth = clamp((z + radius) / (radius * 2))
      const jitter = random() * 0.5
      out.push(
        <circle
          key={`o-${lat}-${lon}`}
          cx={round(x)}
          cy={round(y + z * 0.08)}
          r={round(0.35 + depth * 1.1 + t * 0.4 + jitter * 0.2)}
          fill={lat === latCount / 2 || lon % 7 === 0 ? palette.accent : palette.ink}
          opacity={round(0.16 + depth * 0.42)}
        />,
      )
    }
  }
  return out
}

function strata(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 97)
  const out: ReactNode[] = []
  const rows = 15
  const cols = 11
  const width = 8.6
  const height = 5.1 + t * 1.2
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = 2 + col * width + (row % 2 ? width / 2 : 0)
      const y = 3 + row * 6
      const fold = random() < 0.3 + t * 0.46
      const tone = fold ? palette.accent : palette.ink
      const points = fold
        ? `${x},${y} ${x + width / 2},${y - height / 2} ${x + width},${y} ${x + width / 2},${y + height / 2}`
        : `${x},${y} ${x + width},${y} ${x + width},${y + height} ${x},${y + height}`
      out.push(
        <polygon
          key={`s-${row}-${col}`}
          points={points}
          fill="none"
          stroke={tone}
          strokeWidth={0.48}
          opacity={round(0.16 + (fold ? 0.28 : 0.1) + t * 0.14)}
        />,
      )
    }
  }
  return out
}

function coil(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 101)
  const out: ReactNode[] = []
  const count = 22
  for (let i = 0; i < count; i += 1) {
    const rx = 4 + i * 2.9 + t * 4
    const ry = 2.2 + i * 1.2 + t * 2.4
    const rotation = (i / count) * 210 + t * 80
    out.push(
      <ellipse
        key={`c-${i}`}
        cx={50 + Math.cos(i * 0.7 + t * 2.4) * (t * 4)}
        cy={50 + Math.sin(i * 0.7 + t * 2.4) * (t * 4)}
        rx={round(rx)}
        ry={round(ry)}
        fill="none"
        stroke={i % 6 === 0 ? palette.accent : palette.ink}
        strokeWidth={0.62}
        opacity={round(0.12 + (1 - i / count) * 0.3 + t * 0.1)}
        transform={`rotate(${round(rotation)} 50 50)`}
      />,
    )
    if (random() > 0.72) {
      out.push(
        <circle
          key={`cd-${i}`}
          cx={round(50 + Math.cos(i * 0.7) * rx)}
          cy={round(50 + Math.sin(i * 0.7) * ry)}
          r={0.7}
          fill={palette.accent}
          opacity={0.6}
        />,
      )
    }
  }
  return out
}

function current(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 107)
  const out: ReactNode[] = []
  const lines = 26
  for (let line = 0; line < lines; line += 1) {
    const base = 4 + (line / (lines - 1)) * 92
    const phase = random() * TAU
    const amplitude = 1.1 + t * 6.8
    const points = Array.from({ length: 30 }, (_, p) => {
      const x = 3 + (p / 29) * 94
      return {
        x,
        y:
          base +
          Math.sin(x * 0.08 + phase + t * 4) * amplitude +
          Math.sin(x * 0.21 - phase + t * 2.2) * amplitude * 0.36,
      }
    })
    out.push(
      <path
        key={`w-${line}`}
        d={alongPath(points)}
        fill="none"
        stroke={line % 7 === 0 ? palette.accent : palette.ink}
        strokeWidth={0.54}
        opacity={round(0.16 + t * 0.3)}
      />,
    )
  }
  return out
}

function flora(t: number, seed: number, palette: PatternPalette): ReactNode[] {
  const random = seeded(seed + 113)
  const out: ReactNode[] = []
  const count = 180
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i += 1) {
    const ratio = i / count
    const angle = i * golden + t * 1.8
    const radius = Math.sqrt(ratio) * (34 + t * 9)
    const x = 50 + Math.cos(angle) * radius
    const y = 50 + Math.sin(angle) * radius * (0.84 + t * 0.16)
    const size = (0.38 + (1 - ratio) * 1.8) * (0.8 + t * 0.5)
    out.push(
      <circle
        key={`fl-${i}`}
        cx={round(x)}
        cy={round(y)}
        r={round(size)}
        fill={i % 17 === 0 ? palette.accent : i % 3 === 0 ? palette.muted : palette.ink}
        opacity={round(0.18 + (1 - ratio) * 0.4)}
      />,
    )
    if (random() > 0.97) {
      out.push(<circle key={`flx-${i}`} cx={round(x)} cy={round(y)} r={round(size + 1.8)} fill="none" stroke={palette.accent} strokeWidth={0.35} opacity={0.26} />)
    }
  }
  return out
}

const BUILDERS: Record<PatternId, (t: number, seed: number, palette: PatternPalette) => ReactNode[]> = {
  field,
  drift,
  loom,
  interference,
  mycelium,
  ripple,
  quadrant,
  orbit,
  strata,
  coil,
  current,
  flora,
}

export function PatternArt({
  id,
  evolve,
  seed = 17,
  palette,
  className = '',
}: {
  id: PatternId
  evolve: number
  seed?: number
  palette: PatternPalette
  className?: string
}) {
  const t = clamp(evolve / 100)
  const nodes = useMemo(
    () => BUILDERS[id](t, seed, palette),
    [id, t, seed, palette.ink, palette.accent, palette.muted],
  )

  return (
    <svg
      className={`rv-pattern ${className}`.trim()}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      data-pattern={id}
      data-evolve={Math.round(evolve)}
      data-seed={seed}
    >
      <g strokeLinecap="round" strokeLinejoin="round">{nodes}</g>
    </svg>
  )
}

export function patternName(id: PatternId): string {
  return PATTERN_SPECS.find((spec) => spec.id === id)?.name ?? id
}
