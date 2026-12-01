/**
 * Contrast maths for the values the shell has to resolve at runtime.
 *
 * The design gate verifies every static token pair, but the accent is a user
 * choice: an amber accent on the light surface is a fine brand colour and a
 * useless focus ring. So the ring resolves at render time to whichever of the
 * accent or the ink clears 3:1 — WCAG 2.2 SC 1.4.11 — instead of shipping an
 * outline nobody can see.
 */

const srgbToLinear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)

export function parseHex(color: string): [number, number, number] | null {
  const hex = color.trim()
  const full = /^#[0-9a-f]{3}$/i.test(hex)
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex
  if (!/^#[0-9a-f]{6}$/i.test(full)) return null
  return [1, 3, 5].map((index) => parseInt(full.slice(index, index + 2), 16) / 255) as [number, number, number]
}

export function luminance(color: string): number | null {
  const rgb = parseHex(color)
  if (!rgb) return null
  const [r, g, b] = rgb.map(srgbToLinear)
  return 0.2126 * (r as number) + 0.7152 * (g as number) + 0.0722 * (b as number)
}

/** WCAG contrast ratio, 1–21, or null when a colour cannot be parsed. */
export function contrastRatio(a: string, b: string): number | null {
  const first = luminance(a)
  const second = luminance(b)
  if (first == null || second == null) return null
  const [high, low] = first > second ? [first, second] : [second, first]
  return (high + 0.05) / (low + 0.05)
}

/**
 * `over` laid on `under` at `alpha`, as a hex colour: the sRGB mix a browser composites when a translucent fill
 * sits on a background. Unparseable colours return `under` rather than an invented value.
 */
export function mixColour(under: string, over: string, alpha: number): string {
  const base = parseHex(under)
  const top = parseHex(over)
  if (!base || !top) return under
  const t = Math.min(1, Math.max(0, alpha))
  const channels = base.map((value, index) => Math.round(((top[index] as number) * t + value * (1 - t)) * 255))
  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

export interface RingChoice {
  color: string
  /** Which candidate won, for diagnostics. */
  source: 'accent' | 'ink'
  ratio: number
}

/**
 * Pick the focus-ring colour: the accent when it clears `minimum` against the
 * surface, otherwise the ink, which the theme already guarantees for text.
 */
export function accessibleRing(accent: string, surface: string, ink: string, minimum = 3): RingChoice {
  const accentRatio = contrastRatio(accent, surface)
  const inkRatio = contrastRatio(ink, surface)
  if (accentRatio != null && accentRatio >= minimum) {
    return { color: accent, source: 'accent', ratio: accentRatio }
  }
  return { color: ink, source: 'ink', ratio: inkRatio ?? 0 }
}
