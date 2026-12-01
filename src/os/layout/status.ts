/**
 * The diagnostics line for the stored layout document.
 *
 * This is the single source of the text Settings → Diagnostics shows, so a
 * gate can assert the same string a person reads instead of mounting the panel
 * and hoping: version, home layer count, how it was obtained, and how many
 * render nodes it composes to.
 *
 * The read is per surface. A document names its own surface, so one that names
 * the other surface was written under the wrong key; it is reseeded for the
 * surface being asked about instead of being painted as if it belonged there.
 */
import type { LayoutDoc } from '../contracts/documents'
import type { PersistSurface, StorageDriver } from '../contracts/persist'
import { browserDriver, readDocument, writeDocument } from '../persist/documentStore'
import type { ReadResult, ReadSource } from '../persist/documentStore'
import { layoutDefaults, validateLayout } from '../schema/layout'
import { layoutNodeCount } from './render'

export interface LayoutDocumentStatus {
  line: string
  doc: LayoutDoc | null
  source: ReadSource | 'seeded' | 'refused'
  nodes: number
}

export function layoutDocumentStatus(
  surface: PersistSurface = 'cover',
  driver: StorageDriver = browserDriver(),
): LayoutDocumentStatus {
  const options = { kind: 'layout' as const, surface, driver, validate: validateLayout }
  const stored = readDocument<LayoutDoc>(options)
  const mismatched = stored.doc !== null && stored.doc.surface !== surface
  let read: ReadResult<LayoutDoc> = mismatched
    ? { doc: null, source: 'empty', envelope: null, problems: stored.problems }
    : stored
  let source: LayoutDocumentStatus['source'] = read.source

  if (!read.doc && read.source === 'empty') {
    const seeded = writeDocument(options, layoutDefaults(surface))
    if (!seeded.ok) return { line: 'Layout document unavailable', doc: null, source: 'refused', nodes: 0 }
    read = readDocument<LayoutDoc>(options)
    source = 'seeded'
  }

  const doc = read.doc
  if (!doc) return { line: 'Layout document unavailable', doc: null, source, nodes: 0 }
  const nodes = layoutNodeCount(doc, 'home')
  return {
    line: `Layout document v${doc.v} · ${doc.screens.home.layers.length} home layers · ${source}`,
    doc,
    source,
    nodes,
  }
}
