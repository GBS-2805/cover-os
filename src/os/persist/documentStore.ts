/**
 * One persistence path for every authored document.
 *
 * Rules the store enforces, matching §6.4 of `docs/ux-os-plan.md`:
 *   - a versioned envelope per document, keyed per surface;
 *   - a write goes to a temporary key first and is promoted only after it
 *     parses, so a half-written value can never become the document;
 *   - the promoted value is copied to a last-good key, which is what a corrupt
 *     main value recovers from;
 *   - a document written by a newer build (envelope version above this build's)
 *     is returned untouched rather than rejected or rewritten;
 *   - an invalid document is never deleted, and the read reports why.
 */
import { documentKey } from '../contracts/persist'
import type { DocumentEnvelope, PersistKind, PersistSurface, StorageDriver } from '../contracts/persist'

export const ENVELOPE_VERSION = 1 as const
export const TEMP_SUFFIX = '::tmp'
export const GOOD_SUFFIX = '::last-good'

export interface StoreOptions {
  kind: PersistKind
  surface: PersistSurface
  driver: StorageDriver
  /** The validator for this document kind, e.g. `validateLayout`. */
  validate: (value: unknown) => { ok: boolean; errors: string[] }
  /** Override the key when a store predates `DOCUMENT_KEYS` (the theme scopes do). */
  key?: string
  /**
   * `envelope` (default) wraps the document with its kind, surface and version.
   * `bare` stores the document itself, which is what the theme keys already
   * hold; the atomic and last-good behaviour is identical either way.
   */
  format?: 'envelope' | 'bare'
}

export type ReadSource = 'stored' | 'last-good' | 'newer' | 'empty' | 'invalid'

export interface ReadResult<T> {
  doc: T | null
  source: ReadSource
  envelope: number | null
  problems: string[]
}

export interface WriteResult {
  ok: boolean
  errors: string[]
  /** The keys touched, in order; useful in tests and diagnostics. */
  keys: string[]
}

function parse(raw: string | null): { value: unknown; error?: string } {
  if (raw === null) return { value: undefined }
  try {
    return { value: JSON.parse(raw) as unknown }
  } catch {
    return { value: undefined, error: 'not valid JSON' }
  }
}

const isEnvelope = (value: unknown): value is DocumentEnvelope<unknown> => {
  if (typeof value !== 'object' || value === null) return false
  const bag = value as Record<string, unknown>
  return typeof bag.v === 'number' && 'doc' in bag && typeof bag.kind === 'string' && typeof bag.surface === 'string'
}

export function readDocument<T>(options: StoreOptions): ReadResult<T> {
  const { driver, validate, format = 'envelope' } = options
  const key = options.key ?? documentKey(options.surface, options.kind)
  const problems: string[] = []

  const main = parse(driver.get(key))
  if (main.error) problems.push(`${key}: ${main.error}`)

  if (main.value !== undefined) {
    if (isEnvelope(main.value)) {
      const envelope = main.value as DocumentEnvelope<T>
      if (envelope.v > ENVELOPE_VERSION) {
        // Written by a newer build: pass it through, never downgrade or rewrite.
        return { doc: envelope.doc, source: 'newer', envelope: envelope.v, problems }
      }
      const result = validate(envelope.doc)
      if (result.ok) return { doc: envelope.doc, source: 'stored', envelope: envelope.v, problems }
      problems.push(`${key}: ${result.errors[0] ?? 'invalid document'}`)
    } else if (format === 'bare') {
      const result = validate(main.value)
      if (result.ok) return { doc: main.value as T, source: 'stored', envelope: null, problems }
      problems.push(`${key}: ${result.errors[0] ?? 'invalid document'}`)
    } else {
      problems.push(`${key}: not a document envelope`)
    }
  }

  const good = parse(driver.get(`${key}${GOOD_SUFFIX}`))
  if (good.value !== undefined) {
    const candidate = isEnvelope(good.value) ? (good.value as DocumentEnvelope<T>).doc : (good.value as T)
    const result = validate(candidate)
    if (result.ok) {
      problems.push(`${key}: recovered from last good copy`)
      return { doc: candidate, source: 'last-good', envelope: isEnvelope(good.value) ? (good.value as DocumentEnvelope<T>).v : null, problems }
    }
    problems.push(`${key}${GOOD_SUFFIX}: invalid document`)
  }

  // A key that held something unreadable is 'invalid', not 'empty': the caller
  // must leave those bytes alone instead of replacing them with defaults.
  return { doc: null, source: main.value !== undefined ? 'invalid' : 'empty', envelope: null, problems }
}

export function writeDocument<T>(options: StoreOptions, doc: T): WriteResult {
  const { driver, validate, format = 'envelope', kind, surface } = options
  const key = options.key ?? documentKey(surface, kind)
  const checked = validate(doc)
  if (!checked.ok) return { ok: false, errors: checked.errors, keys: [] }

  const envelope: DocumentEnvelope<T> = {
    v: ENVELOPE_VERSION,
    kind,
    surface,
    updatedAt: new Date().toISOString(),
    doc,
  }
  const serialised = format === 'bare' ? JSON.stringify(doc) : JSON.stringify(envelope)
  const temp = `${key}${TEMP_SUFFIX}`
  const good = `${key}${GOOD_SUFFIX}`

  // Stage, verify the stage parses, then promote. A throw between these steps
  // leaves the previous document untouched.
  driver.set(temp, serialised)
  const staged = parse(driver.get(temp))
  if (staged.error) {
    driver.remove(temp)
    return { ok: false, errors: [`${temp}: ${staged.error}`], keys: [temp] }
  }
  driver.set(key, serialised)
  driver.set(good, serialised)
  driver.remove(temp)
  return { ok: true, errors: [], keys: [temp, key, good] }
}

export function clearDocument(kind: PersistKind, surface: PersistSurface, driver: StorageDriver, key?: string): void {
  const target = key ?? documentKey(surface, kind)
  for (const suffix of ['', TEMP_SUFFIX, GOOD_SUFFIX]) driver.remove(`${target}${suffix}`)
}

export function memoryDriver(): StorageDriver & { snapshot(): Record<string, string> } {
  const values = new Map<string, string>()
  return {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
    snapshot: () => Object.fromEntries(values),
  }
}

/** The browser path. A storage quota error surfaces instead of being swallowed. */
export function browserDriver(storage: Storage = window.localStorage): StorageDriver {
  return {
    get: (key) => storage.getItem(key),
    set: (key, value) => storage.setItem(key, value),
    remove: (key) => storage.removeItem(key),
  }
}
