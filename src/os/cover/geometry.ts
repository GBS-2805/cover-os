/**
 * Cover OS face geometry.
 *
 * Values are read from `SCREENS.cover` in `_incoming/cover-os/index.html`, not
 * from the handoff's rounded prose. The canvas is 948 × 1048 with a 36 px inset;
 * the grid occupies 876 × 764 and divides into six columns and six rows with a
 * 14 px gap, so a cell is **134⅓ × 115⅔ px** — the handoff's "134 × 116" is a
 * rounding of that, and deriving the cell from the grid span is what keeps column
 * six where the prototype puts it instead of drifting a couple of pixels per step.
 *
 * The camera is two lens circles in the bottom-right corner, not a rectangle. The
 * coarse box `x > 500, y > 815` is the prototype's own summary of them, and its
 * source notes that the box sits outside the grid, so no block can ever reach it.
 * The rule that actually runs is circle-based and gate-keeps automatic placement.
 *
 * Nothing here renders: it is arithmetic plus the invariants, so a mismatch shows
 * up as a failing unit rather than a shifted tile.
 */

/** The cover canvas in CSS pixels, and its physical corner radius. */
export const FACE = { width: 948, height: 1048, cornerRadius: 78 } as const

/** The block grid, in face coordinates. */
export const GRID = {
  x: 36,
  y: 36,
  width: 876,
  height: 764,
  cols: 6,
  rows: 6,
  gap: 14,
} as const

/**
 * The camera. `box` is the printed keep-out (`x > 500, y > 815`); `lenses` are the
 * two circles the 948 × 1048 layout sheet draws inside it, and placement tests the
 * circles, so they are the authority.
 *
 * The sheet prints the box and the grid but not the circles, so the centres and the
 * radius are traced from it: that puts the pair higher and wider than the b87
 * prototype's `(640, 918)` / `(790, 918)` circles at radius 50, which sat low enough
 * to read as corner decoration rather than as the phone's two lenses.
 * Centres at y 898 sit below the grid's bottom edge (800) by design.
 */
export const CAMERA = {
  box: { x: 500, y: 815 },
  lenses: [
    { x: 648, y: 898, radius: 60 },
    { x: 810, y: 898, radius: 60 },
  ],
} as const

/**
 * Bottom-left dock: eight apps in two rows of four by default, in the sheet's box
 * `x 36–482, y 820–1002`. 4 × 102.5 slots + 3 × 12 gaps = 446 wide, ending at
 * x 482 so it clears the lens box at x 500; 2 × 73 rows + 12 gap + 2 × 12 padding
 * = 182 tall, which leaves the 46 px band under it.
 *
 * The arrangement is data, not a shape: `cols` and `rows` are the only two numbers
 * the slot arithmetic reads, so four across in one row, eight across, or three by
 * three is an edit to those two values and nothing else — the renderer asks
 * `dockSlotRect()` for every slot it draws.
 */
export const DOCK = {
  x: 36,
  y: 820,
  width: 446,
  height: 182,
  cols: 4,
  rows: 2,
  gap: 12,
  padding: 12,
} as const

/** How many slots the dock draws: the arrangement's own product, never a second literal. */
export const DOCK_SLOTS = DOCK.cols * DOCK.rows

/** Samsung's cover widget window, in platform dp — a different unit from the face. */
export const WIDGET = { width: 352, height: 389, minHeight: 339 } as const

/** Face label size in grid units (`SUB` in the prototype). */
export const FACE_LABEL_UNITS = 22

/** Dock slot name size in grid units. */
export const DOCK_LABEL_UNITS = 26

/** Minimum touch target in editor chrome. */
export const TOUCH_FLOOR = 44

/** Widths the raycast checks for overflow: the narrowest phones we support. */
export const NARROW_WIDTHS = [360, 390] as const

/** The block library's ceiling: 40 blocks, which is also the asset-sheet count. */
export const BLOCK_LIMIT = 40

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** One cell, derived from the grid span so it stays exact. */
export function cellSize(): { width: number; height: number } {
  return {
    width: (GRID.width - (GRID.cols - 1) * GRID.gap) / GRID.cols,
    height: (GRID.height - (GRID.rows - 1) * GRID.gap) / GRID.rows,
  }
}

/** The grid's total span; equal to `GRID.width` / `GRID.height` by construction. */
export function gridSpan(): { width: number; height: number } {
  const cell = cellSize()
  return {
    width: GRID.cols * cell.width + (GRID.cols - 1) * GRID.gap,
    height: GRID.rows * cell.height + (GRID.rows - 1) * GRID.gap,
  }
}

/** Left inset between the face edge and the grid. The vertical inset is the same. */
export function gridInset(): number {
  return GRID.x
}

/** Face band below the dock: 46 px with the default two rows, so content can round away. */
export function bottomInset(): number {
  return FACE.height - (DOCK.y + DOCK.height)
}

/** A cell's rect in face coordinates. Out-of-range indices are clamped. */
export function cellRect(col: number, row: number): Rect {
  const cell = cellSize()
  const c = Math.max(0, Math.min(GRID.cols - 1, Math.trunc(col)))
  const r = Math.max(0, Math.min(GRID.rows - 1, Math.trunc(row)))
  return {
    left: GRID.x + c * (cell.width + GRID.gap),
    top: GRID.y + r * (cell.height + GRID.gap),
    width: cell.width,
    height: cell.height,
  }
}

/** A block's rect from its span, snapped to whole cells and clamped to the grid. */
export function blockRect(col: number, row: number, w = 1, h = 1): Rect {
  const cell = cellSize()
  const c = Math.max(0, Math.min(GRID.cols - 1, Math.trunc(col)))
  const r = Math.max(0, Math.min(GRID.rows - 1, Math.trunc(row)))
  const cw = Math.max(1, Math.min(GRID.cols - c, Math.trunc(w)))
  const ch = Math.max(1, Math.min(GRID.rows - r, Math.trunc(h)))
  return {
    left: GRID.x + c * (cell.width + GRID.gap),
    top: GRID.y + r * (cell.height + GRID.gap),
    width: cw * cell.width + (cw - 1) * GRID.gap,
    height: ch * cell.height + (ch - 1) * GRID.gap,
  }
}

/**
 * The cell nearest a point in face coordinates, clamped to the grid.
 *
 * The editor converts a pointer to face px first, so a scaled stage needs no arithmetic
 * here. A block's own rect spans the gaps between its cells, so a point can land in one of
 * them; rounding to the nearer cell is what lets a drag start on any pixel of a block and
 * cross a cell boundary at its halfway point instead of falling into a dead strip.
 */
export function cellAt(x: number, y: number): { col: number; row: number } {
  const cell = cellSize()
  const nearest = (value: number, size: number, count: number) =>
    Math.max(0, Math.min(count - 1, Math.round((value - GRID.x) / (size + GRID.gap))))
  return { col: nearest(x, cell.width, GRID.cols), row: nearest(y, cell.height, GRID.rows) }
}

/**
 * One slot's width, derived from the dock span — `(446 − 3 × 12) / 4 = 102.5`.
 *
 * There is deliberately no stored literal for this: a rounded number drifts the
 * last slot off the dock's right edge, so anything that needs the width asks here.
 */
export function dockSlotWidth(): number {
  return (DOCK.width - DOCK.gap * (DOCK.cols - 1)) / DOCK.cols
}

/** One slot's height, derived from the dock height — `(182 − 24 − 12) / 2 = 73`. */
export function dockSlotHeight(): number {
  return (DOCK.height - DOCK.padding * 2 - DOCK.gap * (DOCK.rows - 1)) / DOCK.rows
}

/**
 * One dock slot, relative to the dock box — the prototype's own `dockSlotRect`, generalised
 * from its single row to whatever `DOCK.cols` × `DOCK.rows` the face is arranged in.
 *
 * No side padding: the first slot's left edge is the dock's left edge, which is the grid's
 * x line, so the columns line up with the cards above them. Slots fill row-major — the fifth
 * starts the second row — so eight apps read left to right, top to bottom. Deriving both
 * dimensions from the span is what keeps the last column on the dock's right edge and the
 * last row on its bottom edge instead of drifting.
 */
export function dockSlotRect(index: number): Rect {
  const i = Math.max(0, Math.min(DOCK_SLOTS - 1, Math.trunc(index)))
  const col = i % DOCK.cols
  const row = Math.floor(i / DOCK.cols)
  return {
    left: col * (dockSlotWidth() + DOCK.gap),
    top: DOCK.padding + row * (dockSlotHeight() + DOCK.gap),
    width: dockSlotWidth(),
    height: dockSlotHeight(),
  }
}

/**
 * How many rows a dock of `slotCount` filled slots uses, clamped to the arrangement.
 *
 * The panel never draws a row it has no slot for: four apps is one row of four, five apps
 * is two rows, eight apps is both rows full. That is the rule that keeps a migrated four-slot
 * face from sitting in half an empty panel.
 */
export function dockRowsFilled(slotCount: number): number {
  if (!Number.isFinite(slotCount) || slotCount <= 0) return 0
  return Math.min(DOCK.rows, Math.ceil(Math.trunc(slotCount) / DOCK.cols))
}

/**
 * The dock panel's height for the rows it actually fills: one row is `24 + 73 = 97`, both are 182.
 *
 * Derived from the arrangement's own numbers, so a different `cols` × `rows` needs no edit here.
 */
export function dockPanelHeight(slotCount: number): number {
  const rows = dockRowsFilled(slotCount)
  if (rows === 0) return 0
  return DOCK.padding * 2 + rows * dockSlotHeight() + (rows - 1) * DOCK.gap
}

/**
 * The panel's top edge. The box is bottom-anchored at `DOCK.y + DOCK.height`, so a short dock
 * shrinks upward and keeps the band under it constant instead of leaving an empty row below.
 */
export function dockPanelTop(slotCount: number): number {
  return DOCK.y + DOCK.height - dockPanelHeight(slotCount)
}

/** Nearest-point distance from a rect to a lens centre. */
function distanceToLens(rect: Rect, lens: { x: number; y: number }): number {
  const nx = Math.max(rect.left, Math.min(lens.x, rect.left + rect.width))
  const ny = Math.max(rect.top, Math.min(lens.y, rect.top + rect.height))
  return Math.hypot(lens.x - nx, lens.y - ny)
}

/**
 * True when a rect overlaps a lens. This is the rule the prototype's placement
 * search applies before it will drop a block, so it is the one to port.
 */
export function touchesCamera(rect: Rect): boolean {
  return CAMERA.lenses.some((lens) => distanceToLens(rect, lens) < lens.radius)
}

/**
 * True when the rect's top-left corner is past the coarse keep-out box. Kept
 * because the handoff states the rule in these terms, but it is a lower bound on
 * the lens circles, not the test that decides placement: the box begins at
 * y 815, while the grid ends at y 800, so a grid-aligned block can never trip it.
 */
export function isUnderCamera(rect: Pick<Rect, 'left' | 'top'>): boolean {
  return rect.left > CAMERA.box.x && rect.top > CAMERA.box.y
}

/**
 * Push a free rect clear of the camera, for blocks that are not grid-snapped.
 *
 * Leaving the box is not enough — the box begins at x 500 while the left lens
 * reaches back to x 588, so a rect can clear the box and still sit under glass.
 * The box move happens first (cheapest axis wins), then any lens still in contact
 * pushes the rect left of its circle. Returns the same object when the rect was
 * already clear, so callers can compare by identity for a no-op.
 */
export function clearCamera(rect: Rect): Rect {
  if (!isUnderCamera(rect) && !touchesCamera(rect)) return rect
  const next: Rect = { ...rect }
  if (isUnderCamera(next)) {
    const moveLeft = CAMERA.box.x - next.left
    const moveUp = CAMERA.box.y - next.top
    if (moveLeft <= -moveUp) next.left += moveLeft
    else next.top += moveUp
  }
  for (const lens of CAMERA.lenses) {
    if (distanceToLens(next, lens) < lens.radius) next.left = lens.x - lens.radius - next.width
  }
  return next
}

/** Fit the face into a stage, preserving aspect ratio. */
export function fitScale(stageWidth: number, stageHeight: number): number {
  if (stageWidth <= 0 || stageHeight <= 0) return 0
  return Math.min(stageWidth / FACE.width, stageHeight / FACE.height)
}
