/**
 * The cover a profile with no saved document starts on.
 *
 * The prototype always opens on a face rather than a blank sheet, so a new install gets the ink
 * starter's composition: the photo, the reading, the label, the accent tile, the clock row and the
 * ring, authored here from the same paint data the editor writes. Two pieces are linked to apps —
 * the photo opens Photos, the `TUNE` tile opens Settings — so the face has something to do before
 * anyone edits it. The dock fills both of its rows with real Lumen apps, so it works on first tap
 * (the prototype's own `Me / Map / Fit / Tune` armour does not exist in this build). Two pieces
 * follow live data, as the prototype's ink starter does: the dot-matrix clock reads the wall time
 * and the `0 / STEPS` count reads the step source, so a fresh face is already moving.
 *
 * A fresh object every call: the editor may rewrite what it is given, and the constant must survive.
 */
import type { CoverBlockDoc, CoverDockSlot, CoverDoc } from './storage'
import { COVER_BG, COVER_DOC_VERSION } from './storage'

/**
 * The starter's eight dock slots, by app name or id; `resolveCoverApp` settles which. They are
 * shipped apps, two rows of four, so the dock is full on a fresh face instead of half empty.
 */
export const STARTER_DOCK = [
  'Clock',
  'Photos',
  'Notes',
  'Settings',
  'Camera',
  'Music',
  'Calculator',
  'Studio',
] as const

const paint = (value: string) => ({ kind: 'solid' as const, value })

/** The ink starter's blocks, in the prototype's draw order. */
function starterBlocks(): CoverBlockDoc[] {
  return [
    { id: 'p1', type: 'image', col: 0, row: 0, w: 4, h: 3, props: {}, tap: 'photos' },
    { id: 'p2', type: 'rect', col: 4, row: 0, w: 2, h: 2, props: {}, paint: paint('#1B1B1D'), radius: 26 },
    { id: 'p3', type: 'number', col: 4, row: 0, w: 2, h: 1, props: { text: '0', size: 43, weight: 700, va: 'bottom' }, paint: paint('paper'), bind: 'steps', fullAt: 8000 },
    { id: 'p4', type: 'text', col: 4, row: 1, w: 2, h: 1, props: { text: 'STEPS', size: 22, weight: 400, va: 'top' }, paint: paint('#8C8780') },
    { id: 'p5', type: 'rect', col: 4, row: 2, w: 2, h: 1, props: {}, paint: paint('accent'), radius: 26 },
    { id: 'p6', type: 'text', col: 4, row: 2, w: 2, h: 1, props: { text: 'TUNE', size: 30, weight: 700 }, paint: paint('#121212'), tap: 'settings' },
    { id: 'p7', type: 'dots', col: 0, row: 3, w: 4, h: 1, props: { text: '8:38' }, paint: paint('paper'), bind: 'time' },
    { id: 'p8', type: 'ring', col: 4, row: 3, w: 2, h: 2, props: { value: 64, thickness: 8 }, paint: paint('accent') },
    { id: 'p9', type: 'text', col: 0, row: 4, w: 4, h: 1, props: { text: 'Remember the sea.', size: 43, weight: 600 }, paint: paint('paper') },
    { id: 'p10', type: 'text', col: 0, row: 5, w: 4, h: 1, props: { text: 'HOKUSAI · 1831', size: 22, weight: 400 }, paint: paint('#9A948B') },
    { id: 'p11', type: 'text', col: 4, row: 5, w: 2, h: 1, props: { text: 'GOAL 64%', size: 22, weight: 400 }, paint: paint('#8C8780') },
  ]
}

function starterDockRow(): CoverDockSlot[] {
  return STARTER_DOCK.map((name) => ({ name, kind: 'app' as const, on: false }))
}

/** A cover document for a profile that has none: the ink starter, its dock live, no stored bytes yet. */
export function starterCover(): CoverDoc {
  return { v: COVER_DOC_VERSION, bg: COVER_BG, blocks: starterBlocks(), dock: starterDockRow() }
}
