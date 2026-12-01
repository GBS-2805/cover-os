/**
 * The cover editor's undo history.
 *
 * Every edit in `Studio` replaces the whole document — `editor.ts` returns a new `CoverDoc` and never
 * mutates the old one — so one step back is simply the document that was there before, and the whole thing
 * is two stacks of documents. A drag or a resize is one step because it records the gesture's starting
 * document, not each cell it crossed; a nudge, an add, a remove and a link each record the document they
 * replace.
 *
 * The functions are pure and hand back a new stack plus the document to show, or `null` when there is
 * nothing to go back or forward to; `remember` drops the redo side, which is what makes a new edit after
 * an undo discard the future it branched away from.
 */
import type { CoverDoc } from './storage'

/** Documents before the current one (oldest first) and the ones an undo could still return to. */
export interface History {
  past: CoverDoc[]
  future: CoverDoc[]
}

export const EMPTY_HISTORY: History = { past: [], future: [] }

/** Steps kept. A document is a handful of blocks; this is far more than a session needs, and bounded. */
export const HISTORY_LIMIT = 50

const trim = (docs: CoverDoc[]): CoverDoc[] => (docs.length > HISTORY_LIMIT ? docs.slice(docs.length - HISTORY_LIMIT) : docs)

/** Before an edit: the document it replaces joins the undo side, and anything undone is forgotten. */
export function remember(history: History, before: CoverDoc): History {
  return { past: trim([...history.past, before]), future: [] }
}

/** One step back, or `null` at the beginning; the current document becomes the next redo step. */
export function undo(history: History, current: CoverDoc): { history: History; doc: CoverDoc } | null {
  const previous = history.past[history.past.length - 1]
  if (!previous) return null
  return {
    doc: previous,
    history: { past: history.past.slice(0, -1), future: trim([current, ...history.future]) },
  }
}

/** One step forward, or `null` when nothing has been undone; the current document returns to the past. */
export function redo(history: History, current: CoverDoc): { history: History; doc: CoverDoc } | null {
  const next = history.future[0]
  if (!next) return null
  return {
    doc: next,
    history: { past: trim([...history.past, current]), future: history.future.slice(1) },
  }
}
