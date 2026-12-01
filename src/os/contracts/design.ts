/**
 * Art-direction contracts.
 *
 * These are deliberately data, not implementation. Studio reads the same rule
 * list that `scripts/verify-design.mjs` checks, so a rule cannot exist in the
 * UI without a scope, a remediation and a severity.
 */

export type DesignSeverity = 'error' | 'warning'

export type DesignScope =
  | 'global'
  | 'surface'
  | 'screen'
  | 'component'
  | 'element'

export type CompositionRecipeId =
  | 'blank'
  | 'editorial-stack'
  | 'asymmetric-split'
  | 'modular-grid'
  | 'index-list'
  | 'collage'
  | 'data-panel'

export interface DesignPrinciples {
  grid: { cols: number; baseline: number; gutter: number }
  hierarchy: 'editorial' | 'functional' | 'expressive'
  contrast: 'soft' | 'standard' | 'high'
  rhythm: 'tight' | 'regular' | 'airy'
  restraint: {
    maxFamilies: number
    maxWeights: number
    maxAccents: number
    maxTreatments: number
  }
  material: 'flat' | 'paper' | 'grain' | 'glass' | 'none'
  composition: 'symmetry' | 'asymmetry' | 'modular' | 'collage'
}

export interface DesignRule {
  id: string
  category: 'accessibility' | 'layout' | 'typography' | 'imagery' | 'motion' | 'density'
  severity: DesignSeverity
  scope: DesignScope
  /** Capability id from `src/os/capabilities.ts`. */
  capability: string
  message: string
  remediation: string
}

export const DESIGN_RULES: readonly DesignRule[] = [
  {
    id: 'contrast.body',
    category: 'accessibility',
    severity: 'error',
    scope: 'element',
    capability: 'a11y.contrast',
    message: 'Body text does not reach 4.5:1 against its resolved background.',
    remediation: 'Change the ink, strengthen the background, or add a scrim.',
  },
  {
    id: 'contrast.large',
    category: 'accessibility',
    severity: 'error',
    scope: 'element',
    capability: 'a11y.contrast',
    message: 'Large text does not reach 3:1 against its resolved background.',
    remediation: 'Change the ink or add a scrim.',
  },
  {
    id: 'contrast.graphics',
    category: 'accessibility',
    severity: 'error',
    scope: 'element',
    capability: 'a11y.contrast',
    message: 'A chart mark, control boundary or focus ring does not reach 3:1 against its surface.',
    remediation: 'Choose a step that clears 3:1, add a surface-coloured separator or border, or strengthen the surface.',
  },
  {
    id: 'targets.tap',
    category: 'accessibility',
    severity: 'error',
    scope: 'element',
    capability: 'a11y.targets',
    message: 'A tappable element is smaller than 44 × 44 px.',
    remediation: 'Enlarge the hit area or separate the target from its neighbour.',
  },
  {
    id: 'layout.overflow',
    category: 'layout',
    severity: 'error',
    scope: 'screen',
    capability: 'composition.size',
    message: 'A layer or text block overflows the safe area.',
    remediation: 'Reflow, reduce the content, or move the layer inside the safe area.',
  },
  {
    id: 'imagery.text-scrim',
    category: 'imagery',
    severity: 'error',
    scope: 'element',
    capability: 'imagery.textScrim',
    message: 'Text sits directly on an image without a readable scrim.',
    remediation: 'Add a scrim, move the text, or choose a quieter image crop.',
  },
  {
    id: 'assets.missing',
    category: 'imagery',
    severity: 'error',
    scope: 'global',
    capability: 'imagery.assetLibrary',
    message: 'A referenced asset is missing from the local asset store.',
    remediation: 'Replace the asset or clear the reference.',
  },
  {
    id: 'type.families',
    category: 'typography',
    severity: 'warning',
    scope: 'surface',
    capability: 'typography.families',
    message: 'The surface uses more than two type families.',
    remediation: 'Reduce to a display and a text family, or use weights instead.',
  },
  {
    id: 'type.weights',
    category: 'typography',
    severity: 'warning',
    scope: 'surface',
    capability: 'typography.weight',
    message: 'The surface uses more than three weights.',
    remediation: 'Reduce the weight range and use size or colour for hierarchy.',
  },
  {
    id: 'color.accents',
    category: 'typography',
    severity: 'warning',
    scope: 'surface',
    capability: 'tokens.colorRoles',
    message: 'The surface introduces more than one signal accent.',
    remediation: 'Keep one accent and let neutrals carry the rest.',
  },
  {
    id: 'imagery.treatments',
    category: 'imagery',
    severity: 'warning',
    scope: 'surface',
    capability: 'imagery.treatment',
    message: 'The surface uses more than three image treatments.',
    remediation: 'Choose one treatment family and vary crop or scale instead.',
  },
  {
    id: 'spacing.grid',
    category: 'layout',
    severity: 'warning',
    scope: 'screen',
    capability: 'composition.spacing',
    message: 'Spacing is off the 4/8 px rhythm.',
    remediation: 'Snap the value to the nearest rhythm step.',
  },
  {
    id: 'motion.duration',
    category: 'motion',
    severity: 'warning',
    scope: 'element',
    capability: 'motion.transition',
    message: 'A transition is longer than 400 ms or runs more than two at once.',
    remediation: 'Shorten the transition or stage it so fewer elements move together.',
  },
  {
    id: 'cover.density',
    category: 'density',
    severity: 'warning',
    scope: 'screen',
    capability: 'surfaces.cover',
    message: 'The cover uses more than two type sizes or more than one chart.',
    remediation: 'Keep one focal fact and one supporting line.',
  },
] as const

export interface CompositionRecipe {
  id: CompositionRecipeId
  name: string
  description: string
  grid: { cols: number; baseline: number; gutter: number }
  focalPoint: 'top' | 'center' | 'bottom' | 'left' | 'right' | 'none'
  negativeSpace: 'low' | 'medium' | 'high'
  tags: readonly string[]
}

export const COMPOSITION_RECIPES: readonly CompositionRecipe[] = [
  {
    id: 'blank',
    name: 'Blank canvas',
    description: 'No guides beyond the safe area and baseline grid.',
    grid: { cols: 12, baseline: 8, gutter: 12 },
    focalPoint: 'none',
    negativeSpace: 'medium',
    tags: ['free'],
  },
  {
    id: 'editorial-stack',
    name: 'Editorial stack',
    description: 'Masthead, full-bleed image, folio line and one oversized statement.',
    grid: { cols: 12, baseline: 8, gutter: 12 },
    focalPoint: 'top',
    negativeSpace: 'high',
    tags: ['editorial', 'image-led'],
  },
  {
    id: 'asymmetric-split',
    name: 'Asymmetric split',
    description: 'A dominant image or widget against a narrow index column.',
    grid: { cols: 12, baseline: 8, gutter: 12 },
    focalPoint: 'left',
    negativeSpace: 'medium',
    tags: ['asymmetry', 'index'],
  },
  {
    id: 'modular-grid',
    name: 'Modular grid',
    description: 'Equal modules with one deliberate break in the rhythm.',
    grid: { cols: 4, baseline: 8, gutter: 8 },
    focalPoint: 'center',
    negativeSpace: 'low',
    tags: ['modular', 'dense'],
  },
  {
    id: 'index-list',
    name: 'Index list',
    description: 'Numbered rows, hairline rules and one type family carrying the hierarchy.',
    grid: { cols: 8, baseline: 8, gutter: 12 },
    focalPoint: 'top',
    negativeSpace: 'medium',
    tags: ['catalogue', 'typographic'],
  },
  {
    id: 'collage',
    name: 'Collage',
    description: 'Overlapping images, masks and a small amount of display type.',
    grid: { cols: 12, baseline: 8, gutter: 0 },
    focalPoint: 'center',
    negativeSpace: 'low',
    tags: ['image-led', 'expressive'],
  },
  {
    id: 'data-panel',
    name: 'Data panel',
    description: 'One dominant metric with a chart, label and small supporting rows.',
    grid: { cols: 4, baseline: 8, gutter: 12 },
    focalPoint: 'top',
    negativeSpace: 'medium',
    tags: ['widget', 'data'],
  },
] as const

export const COVER_CONSTRAINTS = {
  maxTypeSizes: 2,
  maxCharts: 1,
  maxConcurrentAnimations: 2,
  maxTextLines: 2,
  minTapTarget: 44,
  safeArea: { top: 24, bottom: 24, sides: 20 },
} as const
