/**
 * Resolve a ThemeDoc into the CSS variables and `data-*` attributes the shell
 * already reads. Keeping this a pure function (plus one thin DOM writer) means
 * the mapping can be snapshot-tested without a browser.
 *
 * The variable names are the ones `src/styles.css` uses today, so applying the
 * defaults is visually neutral; Phase 6 can remove the duplicated legacy values
 * once every consumer reads through this resolver.
 */
import type { ThemeDoc } from '../contracts/documents'

export type ThemeCssVariables = Record<`--${string}`, string>

export function themeVariables(theme: ThemeDoc): ThemeCssVariables {
  /* The seeded rule opacities (0.12 dark / 0.16 light) predate a stylesheet
     that painted soft rules at 0.10 / 0.09. Subtract those offsets so the
     default look is pixel-identical and a slider delta is a delta on Home. */
  const ruleAlpha = Math.max(
    0,
    Math.min(1, theme.geometry.ruleOpacity - (theme.mode === 'light' ? 0.07 : 0.02)),
  )
  const ruleInk = theme.mode === 'light' ? '20, 22, 30' : '255, 255, 255'
  return {
    '--bg': theme.color.bg,
    '--surface': theme.color.surface,
    '--surface-alt': theme.color.surfaceAlt,
    '--ink': theme.color.ink,
    '--ink-muted': theme.color.inkMuted,
    '--line': theme.color.line,
    '--accent': theme.color.accent,
    '--accent-2': theme.color.accentAlt,
    '--state-rest': String(theme.color.state.rest),
    '--state-hover': String(theme.color.state.hover),
    '--state-focus': String(theme.color.state.focus),
    '--state-pressed': String(theme.color.state.pressed),
    '--state-dragged': String(theme.color.state.dragged),

    '--ui-font': `var(--font-${theme.type.families.sans})`,
    '--display-font': `var(--font-${theme.type.families.display})`,
    '--mono-font': `var(--font-${theme.type.families.mono})`,
    '--type-scale': String(theme.type.scale),
    /* The stylesheet's existing alias; kept while consumers still read it. */
    '--font-scale': String(theme.type.scale),
    '--type-display': `${theme.type.steps.display}px`,
    '--type-title': `${theme.type.steps.title}px`,
    '--type-body': `${theme.type.steps.body}px`,
    '--type-caption': `${theme.type.steps.caption}px`,
    '--display-weight': String(theme.type.displayWeight),
    '--tracking': `${theme.type.tracking}em`,
    '--line-height': String(theme.type.lineHeight),

    '--radius-tile': `${theme.geometry.radii.tile}px`,
    '--radius-card': `${theme.geometry.radii.card}px`,
    '--radius-sheet': `${theme.geometry.radii.sheet}px`,
    /* The stylesheet's existing names. They are emitted alongside the v2
       aliases because every painted tile, card and sheet still reads these. */
    '--tile-radius': `${theme.geometry.radii.tile}px`,
    '--card-radius': `${theme.geometry.radii.card}px`,
    '--sheet-radius': `${theme.geometry.radii.sheet}px`,
    '--border-width': `${theme.geometry.border}px`,
    '--rule-opacity': String(theme.geometry.ruleOpacity),
    '--stroke-soft': `rgba(${ruleInk}, ${ruleAlpha.toFixed(3)})`,

    '--space-unit': `${theme.spacing.unit}px`,
    '--space-gutter': `${theme.spacing.gutter}px`,
    '--space-margin': `${theme.spacing.margin}px`,
    '--baseline': `${theme.spacing.baseline}px`,

    '--motion-scale': String(theme.motion.speed),
    '--wallpaper-dim': String(theme.wallpaper.dim),
    '--wallpaper-grain': String(theme.wallpaper.grain ?? 0),
  }
}

/** `data-*` attributes that still drive existing selectors. */
export function themeAttributes(theme: ThemeDoc): Record<string, string> {
  return {
    'data-theme': theme.mode,
    'data-corner': theme.geometry.corner,
    'data-font': theme.type.families.sans,
    'data-contrast': theme.principles.contrast,
    /* P8: the art the display steps wear, so one stylesheet rule paints it on every scene heading. */
    'data-type-art': theme.type.art ?? 'fill',
    'data-density': theme.density,
    dir: theme.direction ?? 'ltr',
  }
}

export function applyTheme(element: HTMLElement, theme: ThemeDoc): void {
  for (const [name, value] of Object.entries(themeVariables(theme))) {
    element.style.setProperty(name, value)
  }
  for (const [name, value] of Object.entries(themeAttributes(theme))) {
    element.setAttribute(name, value)
  }
}
