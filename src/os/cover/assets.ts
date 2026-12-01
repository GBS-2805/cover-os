/**
 * The photographs a cover piece may name, as URLs the bundle already ships.
 *
 * The prototype's `image` piece draws one bundled file (`photo-duo.jpg`) and takes no asset id
 * at all; the port's pieces do name an asset, so the id is resolved here instead of in the
 * painter. `new URL(..., import.meta.url)` is Vite's asset idiom — it emits a hashed URL in a
 * build and serves the file in dev — and it still resolves under `bun` for the gates.
 *
 * An id with no entry has no URL: the piece paints nothing rather than a broken request.
 */
const COVER_IMAGES: Readonly<Record<string, string>> = {
  'wall-great-wave': new URL('../../assets/library/walls/great-wave-cover.webp', import.meta.url).href,
}

/** The ids the bundle ships, which is what a reference overlay may name. */
export const COVER_IMAGE_IDS: readonly string[] = Object.keys(COVER_IMAGES)

/** The URL for an asset id, or undefined when the bundle does not ship one. */
export function coverImageUrl(assetId: string | undefined): string | undefined {
  return assetId ? COVER_IMAGES[assetId] : undefined
}

/** The asset a piece with none paints — the renderer's existing fallback. */
export const COVER_IMAGE_FALLBACK = 'wall-great-wave'
