/**
 * Theme packs: one validated ThemeDoc v2 document in a small envelope.
 *
 * Export is deterministic so the same document always produces the same file.
 * Import validates the envelope and the document before returning anything, so
 * a caller can apply the document atomically or show the rejection reason.
 */
import type { ThemeDoc } from '../contracts/documents'
import { validateTheme } from '../schema/theme'

export const PACK_KIND = 'lumen.theme-pack'
export const PACK_VERSION = 1

/**
 * A pack is a document, not an arbitrary JSON transport. The ceiling is high
 * enough to carry a normal custom wallpaper (a 4.5 MB data URL) but low enough
 * that a malformed or hostile file cannot pin the WebView while it is parsed.
 */
export const PACK_LIMITS = {
  maxChars: 6_000_000,
  maxDepth: 12,
  maxKeys: 4_000,
  maxString: 4_600_000,
} as const

const BLOCKED_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

export type ThemePackResult = { ok: true; doc: ThemeDoc } | { ok: false; error: string }

const isBag = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

type ShapeBudget = { keys: number }

/**
 * Check the JSON shape before handing it to the theme validator. The validator
 * walks known fields only; this pass also protects keys it would never read.
 */
function inspectShape(value: unknown, depth: number, budget: ShapeBudget): string | null {
  if (depth > PACK_LIMITS.maxDepth) return `JSON is nested more than ${PACK_LIMITS.maxDepth} levels deep.`
  if (typeof value === 'string' && value.length > PACK_LIMITS.maxString) {
    return 'A string in the pack is too long.'
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const problem = inspectShape(entry, depth + 1, budget)
      if (problem) return problem
    }
    return null
  }
  if (!isBag(value)) return null

  const keys = Object.keys(value)
  budget.keys += keys.length
  if (budget.keys > PACK_LIMITS.maxKeys) return `The pack has more than ${PACK_LIMITS.maxKeys} keys.`
  for (const key of keys) {
    if (BLOCKED_KEYS.has(key)) return `The pack contains the unsafe key "${key}".`
    const problem = inspectShape(value[key], depth + 1, budget)
    if (problem) return problem
  }
  return null
}

export function exportThemePack(doc: ThemeDoc): string {
  return `${JSON.stringify({ kind: PACK_KIND, v: PACK_VERSION, document: doc }, null, 2)}\n`
}

export function parseThemePack(raw: string): ThemePackResult {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { ok: false, error: 'The pack is empty.' }
  }
  if (raw.length > PACK_LIMITS.maxChars) {
    return { ok: false, error: `The pack is larger than the ${PACK_LIMITS.maxChars.toLocaleString()} character limit.` }
  }

  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return { ok: false, error: 'That file is not JSON.' }
  }

  const shapeProblem = inspectShape(value, 0, { keys: 0 })
  if (shapeProblem) return { ok: false, error: `Theme pack rejected: ${shapeProblem}` }

  if (!isBag(value) || value.kind !== PACK_KIND) {
    return { ok: false, error: 'That file is not a Lumen theme pack.' }
  }
  if (value.v !== PACK_VERSION) {
    return { ok: false, error: `Unsupported pack version ${String(value.v)}.` }
  }
  if (!isBag(value.document)) {
    return { ok: false, error: 'The pack has no theme document.' }
  }
  const check = validateTheme(value.document)
  if (!check.ok) {
    return { ok: false, error: `Theme pack rejected: ${check.errors.slice(0, 3).join('; ')}` }
  }
  return { ok: true, doc: value.document as unknown as ThemeDoc }
}
