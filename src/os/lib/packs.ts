/**
 * Pack token policy.
 *
 * A pack carries a ThemeDoc (see `PackManifest.documents.theme`). Applying it
 * wholesale would let a pack overwrite calibrated constants — the state-layer
 * alphas, the motion scale, the data-palette steps — and quietly break the
 * contrast and motion rules the design gate verifies. So a pack's theme is
 * flattened to dotted token paths and reviewed against `contracts/tokens`
 * before it is merged: constants are rejected by name, unknown paths are
 * rejected too, and the caller gets the accepted subset plus the reasons.
 */
import type { ThemeDoc } from '../contracts/documents'
import { reviewOverrides, type OverrideReview } from '../contracts/tokens'

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** Flatten a partial document into dotted token paths; arrays stay leaves. */
export function flattenTokens(value: unknown, prefix = ''): Record<string, unknown> {
  if (!isRecord(value)) return prefix ? { [prefix]: value } : {}
  const flat: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (isRecord(entry)) Object.assign(flat, flattenTokens(entry, path))
    else flat[path] = entry
  }
  return flat
}

export interface PackThemeReview extends OverrideReview {
  /** The accepted overrides as a nested patch, ready to merge into a ThemeDoc. */
  patch: Record<string, unknown>
}

function nest(flat: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const root: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(flat)) {
    const keys = path.split('.')
    let node = root
    for (const key of keys.slice(0, -1)) {
      const next = node[key]
      if (isRecord(next)) node = next
      else {
        const created: Record<string, unknown> = {}
        node[key] = created
        node = created
      }
    }
    node[keys[keys.length - 1] as string] = value
  }
  return root
}

/** Review a pack's theme document; nothing is applied here. */
export function reviewPackTheme(theme: Partial<ThemeDoc>): PackThemeReview {
  const review = reviewOverrides(flattenTokens(theme), 'pack')
  const acceptedFlat = Object.fromEntries(review.accepted.map((entry) => [entry.id, entry.value]))
  return { ...review, patch: nest(acceptedFlat) }
}
