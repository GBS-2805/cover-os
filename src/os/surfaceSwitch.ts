/** The two screens, for the one switch that chooses which of them is being edited. */
export type EditableSurface = 'cover' | 'main'

/**
 * The address bar is where the surface lives, so switching editors is a navigation and not shared state: each
 * shell reads its own document, and nothing about one screen's fill or background reaches the other.
 */
export function surfaceUrl(surface: EditableSurface, params: Record<string, string> = {}): string {
  const url = new URL(window.location.href)
  url.searchParams.set('surface', surface)
  url.searchParams.delete('edit')
  url.searchParams.delete('customize')
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return url.toString()
}
