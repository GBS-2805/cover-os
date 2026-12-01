/**
 * The brief's own test faces, built the way the editor builds one.
 *
 * `docs/agents/cover-os.md` ends with four faces the editor alone must be able to make. This module makes them
 * with nothing but the operations the sheet calls — `addTile`, `moveBlock`, `resizeBlock`, `setBlockProp`,
 * `setBlockPaint`, `setBlockStyle`, `setBlockBind`'s editor counterpart, `setCoverTheme`, `setCoverBgFill` and
 * `setDockSlot` — so a face here can only contain what a person can place, size, paint, fill and bind. It is a
 * fixture for the gate, not a shortcut past the UI: `verify-cover` checks each face against the brief's words and
 * that every piece in it is a tile the `+` tab offers.
 *
 * Placement is grid cells, and several pieces deliberately share a cell — a label on a pill, a dot clock on a
 * card — because that is how a block editor composes a labelled surface: a shape with a piece of text laid over
 * it. The order of the steps is the document order, so the text paints over the shape underneath it.
 */
import type { JsonObject } from '../../contracts/plugins'
import { bindBlock, moveBlock, resizeBlock, setBlockPaint, setBlockProp, setCoverBgFill, setCoverTheme, setDockSlot } from '../editor'
import { addTile } from '../pieces'
import { starterCover } from '../starter'
import type { CoverDepth, CoverDoc, CoverPaintKind } from '../storage'

/** One step of a face: a tile, the cell it is dragged to, and the edits the sheet would make on it. */
interface PieceStep {
  tile: string
  col: number
  row: number
  w?: number
  h?: number
  props?: JsonObject
  paint?: { kind: CoverPaintKind; value: string; to?: string; angle?: number; grain?: number; depth?: CoverDepth }
  bind?: 'steps' | 'battery'
}

/**
 * Build one face from its steps, each through the edit the sheet's Edit tab performs.
 *
 * The size is set before the piece is dragged: a tile is added at the first free cell, where its final width always
 * fits, and a piece placed first would be clamped left by its old, wider span on the way to the right edge.
 */
function buildFace(start: CoverDoc, steps: readonly PieceStep[]): CoverDoc {
  let doc = start
  for (const step of steps) {
    const added = addTile(doc, step.tile)
    doc = added.doc
    const block = doc.blocks.find((entry) => entry.id === added.id)
    if (!block) throw new Error(`the added piece ${added.id} is not on the face`)
    if (step.w !== undefined || step.h !== undefined) {
      doc = resizeBlock(doc, added.id, (step.w ?? block.w) - block.w, (step.h ?? block.h) - block.h)
    }
    const sized = doc.blocks.find((entry) => entry.id === added.id)
    if (!sized) throw new Error(`the sized piece ${added.id} is not on the face`)
    doc = moveBlock(doc, added.id, step.col - sized.col, step.row - sized.row)
    for (const [key, value] of Object.entries(step.props ?? {})) {
      doc = setBlockProp(doc, added.id, key, value as string | number | boolean)
    }
    if (step.paint) doc = setBlockPaint(doc, added.id, step.paint)
    if (step.bind) doc = bindBlock(doc, added.id, step.bind)
  }
  return doc
}

/** An empty face wearing `theme`, on the colour that theme paints, with the starter's full dock. */
function startFace(theme: 'ink' | 'clay'): CoverDoc {
  const empty = { ...starterCover(), blocks: [] }
  return theme === 'clay' ? setCoverTheme(empty, 'clay') : empty
}

const PAPER = 'paper'
const CARD = '#3A3A3C'
const LIGHT = '#ECEAE2'

/** (a) A noise background with a list of pill labels, a clock pill and the dock. */
function faceA(): CoverDoc {
  const steps: PieceStep[] = [
    { tile: 'pill', col: 0, row: 0, props: {}, paint: { kind: 'solid', value: '#1B1B1D' } },
    { tile: 'text', col: 0, row: 0, w: 2, props: { text: 'Notes', size: 20 }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'pill', col: 2, row: 0, props: {}, paint: { kind: 'solid', value: '#1B1B1D' } },
    { tile: 'text', col: 2, row: 0, w: 2, props: { text: 'Music', size: 20 }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'pill', col: 4, row: 0, props: {}, paint: { kind: 'solid', value: '#1B1B1D' } },
    { tile: 'text', col: 4, row: 0, w: 2, props: { text: 'Timer', size: 20 }, paint: { kind: 'solid', value: LIGHT } },
    /* The clock pill sits a third of the way down, between the labels and the dock, so the noise is framed rather
       than left as one empty middle. */
    { tile: 'pill', col: 0, row: 3, w: 3, props: {}, paint: { kind: 'solid', value: '#26262A' } },
    { tile: 'dots', col: 0, row: 3, w: 3, props: { text: '8:38' }, paint: { kind: 'solid', value: LIGHT } },
  ]
  return setCoverBgFill(buildFace(startFace('ink'), steps), { kind: 'noise', grain: 55 })
}

/** (b) Mesh-gradient cards: a Steps card with a dot-text ring, a Battery bar with a marker, Sound as dots, a
 *  Fold ruler and a Light card. */
function faceB(): CoverDoc {
  const steps: PieceStep[] = [
    { tile: 'rect', col: 0, row: 0, w: 3, h: 2, props: {}, paint: { kind: 'mesh', value: '#232329', to: 'accent', depth: 'raised' } },
    { tile: 'text', col: 0, row: 1, w: 2, props: { text: 'STEPS', size: 20 }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'number', col: 1, row: 0, w: 2, props: { text: '4,820', size: 44 }, paint: { kind: 'solid', value: LIGHT }, bind: 'steps' },
    /* The brief's dot-text ring: its arc is drawn as dots, so the clock's dot digits sit inside a dotted circle rather
       than a solid one. */
    { tile: 'ring', col: 3, row: 0, w: 3, h: 2, props: { value: 72, thickness: 10, dotted: true }, paint: { kind: 'solid', value: 'accent' } },
    /* The clock sits in the ring's hole, in the ring's middle column: three columns of ring around one column of dot
       text keeps the digits inside the circle instead of across its arc. */
    { tile: 'dots', col: 4, row: 0, w: 1, h: 2, props: { text: '8:38' }, paint: { kind: 'solid', value: PAPER } },
    { tile: 'progress', col: 0, row: 2, w: 4, h: 1, props: { value: 64, marker: 30 }, paint: { kind: 'solid', value: 'accent' }, bind: 'battery' },
    /* Sound is a level in dots, not the word: the dot font has digits only, so the words are emptied and the row
       carries six dots with four lit. */
    { tile: 'dots', col: 4, row: 2, w: 2, props: { text: '', count: 6, on: 4 }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'ruler', col: 0, row: 3, w: 6, props: { count: 24, major: 6, marker: 60 }, paint: { kind: 'solid', value: PAPER } },
    { tile: 'rect', col: 0, row: 4, w: 3, h: 2, props: {}, paint: { kind: 'mesh', value: '#1B1B1D', to: '#B83418', depth: 'raised' } },
    { tile: 'text', col: 0, row: 4, w: 3, props: { text: 'Light', size: 20 }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'text', col: 0, row: 5, w: 3, props: { text: '180 lx', size: 32 }, paint: { kind: 'solid', value: LIGHT } },
  ]
  return buildFace(startFace('ink'), steps)
}

/** (c) Clay: a raised clock card, a battery knob, a pressed weather pill, toggles, a Now playing card with a
 *  slider and round buttons, a Fold gauge, round app buttons and a pressed dock. */
function faceC(): CoverDoc {
  const steps: PieceStep[] = [
    { tile: 'rect', col: 0, row: 0, w: 4, h: 2, props: {}, paint: { kind: 'solid', value: CARD, depth: 'raised' } },
    { tile: 'dots', col: 0, row: 0, w: 4, h: 1, props: { text: '8:38' }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'knob', col: 4, row: 0, w: 2, h: 2, props: { value: 64, dotted: true }, paint: { kind: 'solid', value: 'accent' } },
    { tile: 'pill', col: 4, row: 2, w: 2, props: {}, paint: { kind: 'solid', value: PAPER, depth: 'pressed' } },
    { tile: 'text', col: 4, row: 2, w: 2, props: { text: '18°', size: 24 }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'toggle', col: 0, row: 2, w: 2, h: 1, props: { on: true }, paint: { kind: 'solid', value: 'accent' } },
    { tile: 'toggle', col: 2, row: 2, w: 2, h: 1, props: { on: false }, paint: { kind: 'solid', value: 'accent' } },
    { tile: 'rect', col: 0, row: 3, w: 4, h: 3, props: {}, paint: { kind: 'solid', value: CARD, depth: 'raised' } },
    { tile: 'text', col: 0, row: 3, w: 4, props: { text: 'Now playing', size: 20 }, paint: { kind: 'solid', value: LIGHT } },
    { tile: 'slider', col: 0, row: 4, w: 4, props: { value: 40 }, paint: { kind: 'solid', value: 'accent' } },
    { tile: 'button', col: 1, row: 5, w: 1, h: 1, props: {}, paint: { kind: 'solid', value: 'accent' } },
    { tile: 'button', col: 2, row: 5, w: 1, h: 1, props: {}, paint: { kind: 'solid', value: 'accent' } },
    { tile: 'ring', col: 4, row: 3, w: 2, h: 2, props: { value: 88, thickness: 12 }, paint: { kind: 'solid', value: 'accent' } },
    { tile: 'button', col: 4, row: 5, w: 1, h: 1, props: {}, paint: { kind: 'solid', value: PAPER } },
    { tile: 'button', col: 5, row: 5, w: 1, h: 1, props: {}, paint: { kind: 'solid', value: PAPER } },
  ]
  const built = buildFace(startFace('clay'), steps)
  const pressed = setDockSlot(setDockSlot(built, 0, { kind: 'toggle', on: true }), 1, { kind: 'toggle', on: true })
  return pressed
}

/** (d) Face (a) with its background switched from Noise to Gradient in one tap, keeping every pill. */
function faceD(): CoverDoc {
  /* Exactly what the Fill row's Gradient chip writes: the kind alone, so the fill lifts the face colour with the
     theme's ink and the words and dock stay on the side of light they were resolved for. */
  return setCoverBgFill(faceA(), { kind: 'gradient' })
}

export interface AcceptanceFace {
  id: 'a' | 'b' | 'c' | 'd'
  name: string
  /** The brief's own sentence for the face. */
  brief: string
  doc: CoverDoc
}

/** The brief's four test faces, in its order. */
export function acceptanceFaces(): AcceptanceFace[] {
  return [
    {
      id: 'a',
      name: 'Dents',
      brief: 'An animated Dents noise background with a list of pill labels, a clock pill and the dock.',
      doc: faceA(),
    },
    {
      id: 'b',
      name: 'Mesh cards',
      brief:
        'Mesh-gradient cards: a wide Steps card with a dot-text ring, a Battery bar with a marker, Sound shown as dots, a Fold ruler and a Light card.',
      doc: faceB(),
    },
    {
      id: 'c',
      name: 'Clay',
      brief:
        'Clay: a raised clock card, a battery knob with a dot ring, a pressed weather pill, toggles, a Now playing card with a slider and round buttons, a Fold gauge, round app buttons and a pressed dock.',
      doc: faceC(),
    },
    {
      id: 'd',
      name: 'Gradient',
      brief: 'Face (a) with its background switched from Noise to Gradient in one tap, keeping every pill.',
      doc: faceD(),
    },
  ]
}

/** One face by id, for a caller that names it. */
export function acceptanceFace(id: string): AcceptanceFace | undefined {
  return acceptanceFaces().find((face) => face.id === id)
}
