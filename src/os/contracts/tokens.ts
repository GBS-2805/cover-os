/**
 * Token tiers.
 *
 * Three tiers, borrowed from GitLab Pajamas' token model (MIT, see NOTICE.md)
 * because a document-driven OS needs the same guarantee a product design
 * system does: the values that make contrast and motion safe must not be
 * authorable through a theme.
 *
 *   constant    Calibrated specs (state alphas, motion curves and durations,
 *               the 55 data-palette steps). Derived by the system; nobody
 *               authors them. A pack that writes one is rejected, not clamped.
 *   semantic    Roles a theme legitimately decides: surfaces, ink, accent,
 *               type scale, spacing, geometry, chart series roles.
 *   contextual  Component and surface specifics: sheet background, chart
 *               fills, the focus ring, widget frame fills.
 *
 * `scripts/verify-design.mjs` checks that every entry is tiered, that the
 * tiers only contain what they should, and that the pack review rejects every
 * constant and accepts every semantic/contextual token.
 */
import { DATA_VIZ_HUE_ORDER, DATA_VIZ_STEPS } from './data-viz'

export type TokenTier = 'constant' | 'semantic' | 'contextual'
export type TokenAuthor = 'system' | 'user' | 'pack'

export interface TokenDef {
  id: string
  tier: TokenTier
  /** Why the token sits in this tier, in one clause. */
  note: string
}

const DATA_TOKENS: TokenDef[] = DATA_VIZ_HUE_ORDER.flatMap((hue) =>
  DATA_VIZ_STEPS.map((step) => ({
    id: `data.${hue}.${step}`,
    tier: 'constant' as const,
    note: 'calibrated palette step; the design gate owns its contrast',
  })),
)

const SPEC_TOKENS: TokenDef[] = [
  { id: 'color.state.rest', tier: 'constant', note: 'M3 state-layer alpha, fixed by spec' },
  { id: 'color.state.hover', tier: 'constant', note: 'M3 state-layer alpha, fixed by spec' },
  { id: 'color.state.focus', tier: 'constant', note: 'M3 state-layer alpha, fixed by spec' },
  { id: 'color.state.pressed', tier: 'constant', note: 'M3 state-layer alpha, fixed by spec' },
  { id: 'color.state.dragged', tier: 'constant', note: 'M3 state-layer alpha, fixed by spec' },
  { id: 'motion.durations.short', tier: 'constant', note: 'M2 duration scale, capped at 400 ms' },
  { id: 'motion.durations.medium', tier: 'constant', note: 'M2 duration scale, capped at 400 ms' },
  { id: 'motion.durations.long', tier: 'constant', note: 'M2 duration scale, capped at 400 ms' },
  { id: 'motion.easing.standard', tier: 'constant', note: 'M2 easing curve' },
  { id: 'motion.easing.decelerate', tier: 'constant', note: 'M2 easing curve' },
  { id: 'motion.easing.accelerate', tier: 'constant', note: 'M2 easing curve' },
]

const SEMANTIC_TOKENS: TokenDef[] = [
  { id: 'color.bg', tier: 'semantic', note: 'the surface behind everything' },
  { id: 'color.surface', tier: 'semantic', note: 'the default card surface' },
  { id: 'color.surfaceAlt', tier: 'semantic', note: 'a quieter surface for nested content' },
  { id: 'color.ink', tier: 'semantic', note: 'primary text' },
  { id: 'color.inkMuted', tier: 'semantic', note: 'secondary text' },
  { id: 'color.line', tier: 'semantic', note: 'rules and borders' },
  { id: 'color.accent', tier: 'semantic', note: 'the single signal accent' },
  { id: 'color.accentAlt', tier: 'semantic', note: 'the accent partner used sparingly' },
  { id: 'chart.series.1', tier: 'semantic', note: 'first categorical series (blue base)' },
  { id: 'chart.series.2', tier: 'semantic', note: 'second categorical series (orange base)' },
  { id: 'chart.series.3', tier: 'semantic', note: 'third categorical series (aqua base)' },
  { id: 'chart.series.4', tier: 'semantic', note: 'fourth categorical series (green base)' },
  { id: 'chart.series.5', tier: 'semantic', note: 'fifth categorical series (magenta base)' },
  { id: 'chart.status.good', tier: 'semantic', note: 'positive status, always paired with text' },
  { id: 'chart.status.danger', tier: 'semantic', note: 'negative status, always paired with text' },
  { id: 'chart.track', tier: 'semantic', note: 'the unfilled part of a gauge' },
  { id: 'type.families.sans', tier: 'semantic', note: 'text family' },
  { id: 'type.families.display', tier: 'semantic', note: 'display family' },
  { id: 'type.families.mono', tier: 'semantic', note: 'monospace family for figures' },
  { id: 'type.scale', tier: 'semantic', note: 'global type multiplier' },
  { id: 'type.steps.display', tier: 'semantic', note: 'display size' },
  { id: 'type.steps.title', tier: 'semantic', note: 'title size' },
  { id: 'type.steps.body', tier: 'semantic', note: 'body size' },
  { id: 'type.steps.caption', tier: 'semantic', note: 'caption size' },
  { id: 'type.displayWeight', tier: 'semantic', note: 'display weight, one of four' },
  { id: 'type.tracking', tier: 'semantic', note: 'global letter spacing' },
  { id: 'type.uppercaseLabels', tier: 'semantic', note: 'whether eyebrow labels uppercase' },
  { id: 'type.lineHeight', tier: 'semantic', note: 'global line height' },
  { id: 'spacing.unit', tier: 'semantic', note: 'the 4/8 px rhythm unit' },
  { id: 'spacing.gutter', tier: 'semantic', note: 'space between columns' },
  { id: 'spacing.margin', tier: 'semantic', note: 'the screen margin' },
  { id: 'spacing.baseline', tier: 'semantic', note: 'the baseline grid step' },
  { id: 'geometry.corner', tier: 'semantic', note: 'corner character' },
  { id: 'geometry.radii.tile', tier: 'semantic', note: 'tile radius' },
  { id: 'geometry.radii.card', tier: 'semantic', note: 'card radius' },
  { id: 'geometry.radii.sheet', tier: 'semantic', note: 'sheet radius' },
  { id: 'geometry.border', tier: 'semantic', note: 'hairline weight' },
  { id: 'geometry.ruleOpacity', tier: 'semantic', note: 'rule opacity' },
  { id: 'geometry.shadow', tier: 'semantic', note: 'shadow character' },
  { id: 'density', tier: 'semantic', note: 'layout density' },
  { id: 'direction', tier: 'semantic', note: 'reading direction' },
  { id: 'motion.speed', tier: 'semantic', note: 'motion multiplier' },
  { id: 'motion.spring', tier: 'semantic', note: 'spring character' },
  { id: 'motion.reduced', tier: 'semantic', note: 'document-level reduced motion' },
  { id: 'icons', tier: 'semantic', note: 'icon style or asset pack' },
  { id: 'wallpaper.id', tier: 'semantic', note: 'wallpaper choice' },
  { id: 'wallpaper.dim', tier: 'semantic', note: 'wallpaper dimming' },
  { id: 'wallpaper.custom', tier: 'semantic', note: 'custom wallpaper reference' },
  { id: 'wallpaper.grain', tier: 'semantic', note: 'wallpaper grain' },
  { id: 'perAppIcons', tier: 'semantic', note: 'per-app icon override map' },
]

const CONTEXTUAL_TOKENS: TokenDef[] = [
  { id: 'sheet.background', tier: 'contextual', note: 'the folder and quick-settings sheet surface' },
  { id: 'panel.background', tier: 'contextual', note: 'the slide-over panel surface' },
  { id: 'focus.ring', tier: 'contextual', note: 'keyboard focus outline' },
  { id: 'widget.frame.fill', tier: 'contextual', note: 'a widget frame fill' },
  { id: 'widget.frame.material', tier: 'contextual', note: 'a widget frame material' },
  { id: 'chart.bar.fill', tier: 'contextual', note: 'bar mark inside a chart widget' },
  { id: 'chart.ring.fill', tier: 'contextual', note: 'ring mark inside a chart widget' },
  { id: 'chart.progress.fill', tier: 'contextual', note: 'progress mark inside a chart widget' },
]

export const TOKENS: readonly TokenDef[] = [...DATA_TOKENS, ...SPEC_TOKENS, ...SEMANTIC_TOKENS, ...CONTEXTUAL_TOKENS]

/** Families that expand at runtime (font axes, per-app icon overrides). */
const PREFIX_TIERS: readonly { prefix: string; tier: TokenTier; note: string }[] = [
  { prefix: 'type.axes.', tier: 'contextual', note: 'variable-font axis values chosen per theme' },
  { prefix: 'type.opentype.', tier: 'contextual', note: 'OpenType features chosen per theme' },
  { prefix: 'perAppIcons.', tier: 'contextual', note: 'per-app icon overrides' },
]

const TIER_BY_ID = new Map(TOKENS.map((token) => [token.id, token.tier]))

/** The tier of a token path, or null when the path is not in the contract. */
export function tokenTier(id: string): TokenTier | null {
  const exact = TIER_BY_ID.get(id)
  if (exact) return exact
  const family = PREFIX_TIERS.find((entry) => id.startsWith(entry.prefix))
  return family ? family.tier : null
}

/**
 * Who may author a tier. Constants are system-only: packs and users both read
 * them and neither may overwrite the values the design gate verified.
 */
export function canAuthor(author: TokenAuthor, tier: TokenTier): boolean {
  if (author === 'system') return true
  return tier !== 'constant'
}

export interface OverrideReview {
  accepted: { id: string; value: unknown }[]
  rejected: { id: string; reason: 'constant' | 'unknown' }[]
}

/**
 * Review flat token overrides before anything applies them. A constant is a
 * rejection rather than a clamp: silently ignoring it would make the pack look
 * applied while rendering something else.
 */
export function reviewOverrides(
  overrides: Readonly<Record<string, unknown>>,
  author: Exclude<TokenAuthor, 'system'> = 'pack',
): OverrideReview {
  const accepted: OverrideReview['accepted'] = []
  const rejected: OverrideReview['rejected'] = []
  for (const [id, value] of Object.entries(overrides)) {
    const tier = tokenTier(id)
    if (!tier) rejected.push({ id, reason: 'unknown' })
    else if (!canAuthor(author, tier)) rejected.push({ id, reason: 'constant' })
    else accepted.push({ id, value })
  }
  return { accepted, rejected }
}

/** Top-level ThemeDoc groups the registry must cover, checked by the gate. */
export const THEME_GROUPS = [
  'color',
  'type',
  'geometry',
  'density',
  'spacing',
  'motion',
  'icons',
  'wallpaper',
  'direction',
  'perAppIcons',
] as const
