/**
 * Colour maths for the consumer customization controls.
 *
 * The controls edit tokens the ThemeDoc already owns (`color.accent`,
 * `color.bg`, `color.surface`…), so nothing here changes the document schema:
 * these are pure helpers that produce the hex strings the store is asked to
 * write, plus the contrast check that keeps a tone step from making the shell
 * unreadable.
 */

export type Rgb = [number, number, number]

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))

/** Accept `#abc`, `#aabbcc` and `rgb(a, b, c)`; anything else returns null. */
export function parseColor(value: string): Rgb | null {
  const text = value.trim().toLowerCase()
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(text)
  if (short) {
    return [
      parseInt(short[1] + short[1], 16),
      parseInt(short[2] + short[2], 16),
      parseInt(short[3] + short[3], 16),
    ]
  }
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(text)
  if (long) {
    return [parseInt(long[1], 16), parseInt(long[2], 16), parseInt(long[3], 16)]
  }
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(text)
  if (rgb) {
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])].map((channel) =>
      Math.max(0, Math.min(255, channel)),
    ) as Rgb
  }
  return null
}

export function toHex([red, green, blue]: Rgb): string {
  const channel = (value: number) => Math.round(clamp01(value / 255) * 255).toString(16).padStart(2, '0')
  return `#${channel(red)}${channel(green)}${channel(blue)}`
}

/**
 * Move a colour towards white (amount > 0) or black (amount < 0) in sRGB.
 * Used for the tone steps: the exact hue a theme authored is kept, only its
 * lightness changes, so a palette keeps its character.
 */
export function shiftTone(value: string, amount: number): string {
  const rgb = parseColor(value)
  if (!rgb) return value
  const target: Rgb = amount >= 0 ? [255, 255, 255] : [0, 0, 0]
  const t = clamp01(Math.abs(amount))
  return toHex(rgb.map((channel, index) => channel + (target[index] - channel) * t) as Rgb)
}

function channelLuminance(channel: number): number {
  const value = channel / 255
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance. */
export function luminance(value: string): number {
  const rgb = parseColor(value)
  if (!rgb) return 0
  const [red, green, blue] = rgb
  return 0.2126 * channelLuminance(red) + 0.7152 * channelLuminance(green) + 0.0722 * channelLuminance(blue)
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const first = luminance(a)
  const second = luminance(b)
  const lighter = Math.max(first, second)
  const darker = Math.min(first, second)
  return (lighter + 0.05) / (darker + 0.05)
}

/** The floor a body-text pair must clear; the tone controls refuse to break it. */
export const TEXT_CONTRAST_FLOOR = 4.5
