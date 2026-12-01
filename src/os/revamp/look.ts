/**
 * A surface's customized look.
 *
 * The editorial shell is forbidden from writing the legacy theme store (see the
 * revamp contract), so customizing it edits this small document instead: the
 * edition's palette and families with the user's changes applied on top. A
 * surface without an entry follows its edition exactly, which is why existing
 * stored state needs no migration.
 *
 * P1 added `grid`: the app field's column count and gap. It lives here because
 * the look is the only per-surface document the editorial shell already owns;
 * whether that is the right home is the probe's question, not an assumption.
 */
import type { EditionFont, EditionPalette, EditionSans, RevampEdition } from './editions'

/** The app field's shape. Four columns is the edition's drawn default. */
export interface LookGrid {
  columns: number
  gap: number
}

export const LOOK_GRID: LookGrid = { columns: 4, gap: 16 }

export interface SurfaceLook {
  palette: EditionPalette
  families: { sans: EditionSans; display: EditionFont }
  scale: number
  grid: LookGrid
}

const whole = (value: unknown, min: number, max: number, fallback: number): number => {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback
  return Math.min(max, Math.max(min, number))
}

/** The document a surface starts from: exactly what the edition draws. */
export function editionLook(edition: RevampEdition): SurfaceLook {
  return {
    palette: { ...edition.palette },
    families: { sans: edition.sans, display: edition.display },
    scale: 1,
    grid: { ...LOOK_GRID },
  }
}

export type SurfaceLooks = Partial<Record<'cover' | 'main', SurfaceLook>>

export const SURFACE_LOOKS_KEY = 'lumen.editorial.looks.v1'

/** Guard a stored payload: anything malformed falls back to the edition. */
export function readLook(value: unknown, edition: RevampEdition): SurfaceLook | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Partial<SurfaceLook>
  const palette = candidate.palette
  const families = candidate.families
  if (!palette || typeof palette.bg !== 'string' || typeof palette.ink !== 'string') return null
  const grid = candidate.grid as Partial<LookGrid> | undefined
  return {
    palette: { ...edition.palette, ...palette },
    families: {
      sans: families?.sans ?? edition.sans,
      display: families?.display ?? edition.display,
    },
    scale: typeof candidate.scale === 'number' && Number.isFinite(candidate.scale) ? candidate.scale : 1,
    grid: {
      columns: whole(grid?.columns, 2, 5, LOOK_GRID.columns),
      gap: whole(grid?.gap, 8, 32, LOOK_GRID.gap),
    },
  }
}
