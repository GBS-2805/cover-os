/**
 * The `+` sheet's vocabulary: one tile per block the library offers, plus Shuffle.
 *
 * The sheet is derived from `BLOCK_LIBRARY`, so a type the library carries is a type a thumb can place. Before
 * this, the tiles were six literals and the library's other entries could only be reached from a fixture. The
 * brief's step 1 names six of them — Rectangle, Pill, Text, Ring, Dot text, Image — and all six are still here;
 * **Pill** is the library's Rectangle with the prototype's pill corner, so it is a rectangle with `radius: 999`
 * rather than a type the painter would have to learn.
 *
 * `shufflePaint` is the theme's own remix: the same pieces in the same cells, their paint values permuted,
 * drawing only on the values already in the document (the Ink palette's `paper` and `accent`). It takes the
 * random function so the gate can pin it.
 */
import { addBlock } from './editor'
import { BLOCK_LIBRARY } from './library'
import type { CoverDoc, CoverPaint } from './storage'

/** One tile of the `+` tab: the label the sheet shows and the block it writes. */
export interface AddTile {
  /** The tile's own id, which is also its `data-cover-piece` hook. */
  id: string
  label: string
  /** The block-library type the tile is added as. */
  type: string
  /** The tile's own corner, for the types that name one. */
  radius?: number
}

/** Pill: the library's Rectangle at the prototype's pill corner. */
const PILL_TILE: AddTile = { id: 'pill', label: 'Pill', type: 'rect', radius: 999 }

/**
 * Every type the library offers, in its order, with Pill beside the Rectangle it is a variant of. A library
 * entry therefore cannot be added without being placeable: the sheet and the painter read the same list.
 */
export const ADD_TILES: readonly AddTile[] = BLOCK_LIBRARY.flatMap((entry) =>
  entry.type === 'rect'
    ? [{ id: entry.type, label: entry.label, type: entry.type }, PILL_TILE]
    : [{ id: entry.type, label: entry.label, type: entry.type }],
)

/** The tile an id names, if the sheet offers it. */
function addTileById(id: string): AddTile | undefined {
  return ADD_TILES.find((tile) => tile.id === id)
}

/**
 * Add one tile's piece at the first clear slot, the way the library's own add works. A tile that names a corner
 * gets it written onto the new block, so a Pill is a rectangle the painter already knows.
 */
export function addTile(doc: CoverDoc, id: string): { doc: CoverDoc; id: string; clear: boolean } {
  const tile = addTileById(id)
  if (!tile) throw new Error(`no piece ${id}`)
  const added = addBlock(doc, tile.type)
  if (!tile.radius) return added
  return {
    ...added,
    doc: {
      ...added.doc,
      blocks: added.doc.blocks.map((block) => (block.id === added.id ? { ...block, radius: tile.radius } : block)),
    },
  }
}

/** The paint a block shows when it names none; the seed a shuffle permutes. */
const SEED_PAINT: CoverPaint = { kind: 'solid', value: 'paper' }

/**
 * Shuffle: the same pieces in the same cells, their paint values permuted. The values come from the document
 * itself, so only the theme's own palette is ever applied and nothing outside the face is touched.
 */
export function shufflePaint(doc: CoverDoc, random: () => number = Math.random): CoverDoc {
  const paints = doc.blocks.map((block) => block.paint ?? SEED_PAINT)
  for (let i = paints.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const held = paints[i]
    paints[i] = paints[j]
    paints[j] = held
  }
  return { ...doc, blocks: doc.blocks.map((block, index) => ({ ...block, paint: paints[index] })) }
}
