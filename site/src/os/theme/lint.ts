/**
 * Design lint for a ThemeDoc v2 document.
 *
 * These are the token-level mistakes a theme can make on its own: an accent
 * that stops reading against the canvas, hairlines that vanish, state layers
 * that collapse onto rest, type that is too small or too loud, compact spacing
 * that undershoots tap targets, content pressed against the bezel, and a speed
 * of zero without reduced motion. The editor runs this on every resolved
 * document so the warnings follow the scope and update as tokens change.
 */
import type { ThemeDoc } from '../contracts/documents'

export type ThemeLintSeverity = 'warn' | 'info'

export interface ThemeLintWarning {
  id: string
  severity: ThemeLintSeverity
  message: string
}

function channel(value: number): number {
  const c = value / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

/** Relative luminance for #rgb, #rrggbb, #rrggbbaa or rgb()/rgba(). */
function luminance(colour: string): number | null {
  const hex = colour.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1]
  if (hex) {
    const full = hex.length === 3 ? hex.split('').map((part) => part + part).join('') : hex.slice(0, 6)
    const [r, g, b] = [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16))
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
  }
  const rgb = colour.trim().match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i)
  if (!rgb) return null
  const [r, g, b] = rgb.slice(1, 4).map((part) => Math.min(255, Number(part)))
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

const contrastRatio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

export function lintTheme(doc: ThemeDoc): ThemeLintWarning[] {
  const warnings: ThemeLintWarning[] = []

  const accent = luminance(doc.color.accent)
  const canvas = luminance(doc.color.bg)
  if (accent !== null && canvas !== null) {
    const ratio = contrastRatio(accent, canvas)
    if (ratio < 3) {
      warnings.push({
        id: 'contrast',
        severity: 'warn',
        message: `Accent contrast is ${ratio.toFixed(1)}:1 against the canvas; below 3:1 it stops reading.`,
      })
    }
  }

  if (doc.geometry.ruleOpacity < 0.1) {
    warnings.push({
      id: 'hairlines',
      severity: 'warn',
      message: `Hairline rules at ${Math.round(doc.geometry.ruleOpacity * 100)}% disappear against the surface.`,
    })
  }

  if (doc.color.state.hover < 0.04) {
    warnings.push({
      id: 'state',
      severity: 'warn',
      message: `The hover layer at ${Math.round(doc.color.state.hover * 100)}% looks the same as rest.`,
    })
  }

  if (doc.type.scale < 0.95 || doc.type.scale > 1.25) {
    warnings.push({
      id: 'type-scale',
      severity: 'warn',
      message: `Text at ${Math.round(doc.type.scale * 100)}% is outside the comfortable 95–125% range.`,
    })
  }

  if (doc.density === 'compact' && doc.spacing.unit < 4) {
    warnings.push({
      id: 'targets',
      severity: 'warn',
      message: `Compact density with a ${doc.spacing.unit}px base unit can push tap targets under 44px.`,
    })
  }

  if (doc.spacing.margin < 8) {
    warnings.push({
      id: 'margin',
      severity: 'warn',
      message: `A ${doc.spacing.margin}px margin leaves content against the bezel.`,
    })
  }

  if (doc.motion.speed === 0 && !doc.motion.reduced) {
    warnings.push({
      id: 'motion',
      severity: 'info',
      message: 'Speed is 0× while reduce-motion is off, so transitions snap instead of settling.',
    })
  }

  return warnings
}
