/**
 * P3: the plugin slot a cover piece can carry — the `plugins.block` row's value.
 *
 * A plugin block is an opaque host slot, so the face keeps painting the piece's own paint as its fallback; what a
 * piece stores is which contributed block it hosts. The list comes from the installed registry, so the editor can
 * only offer a block the host actually carries, and the validator refuses anything else.
 */
import { PLUGIN_DEFINITIONS } from '../plugins/registry'

export type CoverPluginBlock = {
  plugin: string
  block: string
}

/** Every block the installed plugins contribute, in the order the registry lists them. */
export const COVER_PLUGIN_BLOCKS: readonly CoverPluginBlock[] = PLUGIN_DEFINITIONS.flatMap((definition) =>
  (definition.manifest.contributes?.blocks ?? []).map((block) => ({ plugin: definition.manifest.id, block })),
)

/** What a piece with no plugin block reads: one shared value, so a read is stable and a write of it is a no-op. */
export const NO_PLUGIN_BLOCK: CoverPluginBlock = Object.freeze({ plugin: '', block: '' })

/** Whether a value names a block the registry contributes. */
export function isCoverPluginBlock(value: unknown): value is CoverPluginBlock {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const entry = value as Record<string, unknown>
  if (typeof entry.plugin !== 'string' || typeof entry.block !== 'string') return false
  return COVER_PLUGIN_BLOCKS.some((known) => known.plugin === entry.plugin && known.block === entry.block)
}

/** `lumen.weather · weather-strip`, or `None`; what the editor's row shows. */
export function pluginBlockName(block: CoverPluginBlock | undefined): string {
  return block ? `${block.plugin} · ${block.block}` : 'None'
}
