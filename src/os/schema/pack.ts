/**
 * PackManifest v1: the importable bundle of documents and assets.
 *
 * A pack is validated recursively: the manifest fields first, then each
 * document it carries through that document's own validator, so an invalid
 * layout cannot enter through a valid-looking manifest.
 */
import type { PackManifest } from '../contracts/documents'
import { validateTheme } from './theme'
import { validateLayout } from './layout'
import { validateMotion } from './motion'
import { validateWidget } from './widget'

export const PACK_VERSION = 1 as const

/**
 * The documents a pack carries. The cover's face is not one of them: its reference guide is a guide only and never
 * travels in a pack, so any other `documents` key is refused rather than carried through unvalidated.
 */
export const PACK_DOCUMENTS = ['theme', 'layout', 'motion', 'widgets'] as const

export const PACK_LIMITS = {
  assets: { min: 0, max: 128 },
  widgets: { min: 0, max: 64 },
  recipes: { min: 0, max: 24 },
  name: { min: 1, max: 80 },
  notes: { min: 0, max: 2000 },
} as const

export interface Validation {
  ok: boolean
  errors: string[]
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/i
const VERSION = /^\d+\.\d+\.\d+(?:-[a-z0-9.]+)?$/i
const SHA = /^[0-9a-f]{64}$/i
const ASSET_KINDS = ['image', 'font', 'icon', 'texture'] as const

const isBag = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function bag(value: unknown, path: string, errors: string[]): Record<string, unknown> | undefined {
  if (!isBag(value)) {
    errors.push(`${path} must be an object`)
    return undefined
  }
  return value
}

function text(value: unknown, path: string, errors: string[], max: number): void {
  if (typeof value !== 'string' || value.length === 0 || value.length > max) {
    errors.push(`${path} must be a string of 1–${max} characters`)
  }
}

/** A valid, empty pack; fixtures fill it in. */
export function packDefaults(id: string, name: string): PackManifest {
  return {
    kind: 'lumen.pack',
    v: PACK_VERSION,
    id,
    name,
    version: '1.0.0',
    documents: {},
    assets: [],
  }
}

/** Structural validation, including every document the pack carries. */
export function validatePack(value: unknown): Validation {
  const errors: string[] = []
  if (!isBag(value)) return { ok: false, errors: ['pack must be an object'] }

  if (value.kind !== 'lumen.pack') errors.push('kind must be "lumen.pack"')
  if (value.v !== PACK_VERSION) errors.push(`v must be ${PACK_VERSION}`)
  if (typeof value.id !== 'string' || !SLUG.test(value.id)) errors.push('id must be a short slug')
  text(value.name, 'name', errors, PACK_LIMITS.name.max)
  if (typeof value.version !== 'string' || !VERSION.test(value.version)) errors.push('version must be semver')

  const documents = bag(value.documents, 'documents', errors)
  if (documents) {
    for (const key of Object.keys(documents)) {
      if (!(PACK_DOCUMENTS as readonly string[]).includes(key)) {
        errors.push(`documents.${key} is not a document a pack carries`)
      }
    }
    if (documents.theme !== undefined) {
      const result = validateTheme(documents.theme)
      for (const error of result.errors) errors.push(`documents.theme: ${error}`)
    }
    if (documents.layout !== undefined) {
      const result = validateLayout(documents.layout)
      for (const error of result.errors) errors.push(`documents.layout: ${error}`)
    }
    if (documents.motion !== undefined) {
      const result = validateMotion(documents.motion)
      for (const error of result.errors) errors.push(`documents.motion: ${error}`)
    }
    if (documents.widgets !== undefined) {
      if (!Array.isArray(documents.widgets)) errors.push('documents.widgets must be an array')
      else {
        if (documents.widgets.length > PACK_LIMITS.widgets.max) {
          errors.push(`documents.widgets must contain at most ${PACK_LIMITS.widgets.max} widgets`)
        }
        documents.widgets.forEach((widget, index) => {
          const result = validateWidget(widget)
          for (const error of result.errors) errors.push(`documents.widgets[${index}]: ${error}`)
        })
      }
    }
  }

  if (!Array.isArray(value.assets)) errors.push('assets must be an array')
  else {
    if (value.assets.length > PACK_LIMITS.assets.max) {
      errors.push(`assets must contain at most ${PACK_LIMITS.assets.max} entries`)
    }
    value.assets.forEach((raw, index) => {
      const path = `assets[${index}]`
      const asset = bag(raw, path, errors)
      if (!asset) return
      text(asset.id, `${path}.id`, errors, 60)
      text(asset.path, `${path}.path`, errors, 200)
      if (typeof asset.sha256 !== 'string' || !SHA.test(asset.sha256)) errors.push(`${path}.sha256 must be a 64-hex digest`)
      if (!ASSET_KINDS.includes(asset.kind as (typeof ASSET_KINDS)[number])) {
        errors.push(`${path}.kind must be one of ${ASSET_KINDS.join(', ')}`)
      }
      if (asset.bytes !== undefined) {
        if (typeof asset.bytes !== 'number' || !Number.isFinite(asset.bytes) || asset.bytes < 0) {
          errors.push(`${path}.bytes must be a non-negative number`)
        }
      }
    })
  }

  if (value.recipes !== undefined) {
    if (!Array.isArray(value.recipes) || value.recipes.length > PACK_LIMITS.recipes.max) {
      errors.push(`recipes must be an array of at most ${PACK_LIMITS.recipes.max} ids`)
    }
  }
  if (value.referenceNotes !== undefined) text(value.referenceNotes, 'referenceNotes', errors, PACK_LIMITS.notes.max)
  if (value.requires !== undefined) {
    const requires = bag(value.requires, 'requires', errors)
    if (requires && requires.plugins !== undefined && !Array.isArray(requires.plugins)) {
      errors.push('requires.plugins must be an array')
    }
  }

  return { ok: errors.length === 0, errors }
}

export function isPackManifest(value: unknown): value is PackManifest {
  return validatePack(value).ok
}
