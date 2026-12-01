/**
 * The capability registry is the promise surface. If a field or interaction is
 * not listed here, Studio is not required to expose it.
 */
export const CAPABILITY_AREAS = [
  { id: 'tokens', label: 'Design tokens', phase: 1 },
  { id: 'surfaces', label: 'Surfaces and screens', phase: 2 },
  { id: 'composition', label: 'Composition and art direction', phase: 2 },
  { id: 'grid', label: 'Grid and icons', phase: 2 },
  { id: 'typography', label: 'Typography', phase: 1 },
  { id: 'imagery', label: 'Imagery', phase: 1 },
  { id: 'widgets', label: 'Widgets', phase: 3 },
  { id: 'data', label: 'Data and actions', phase: 3 },
  { id: 'motion', label: 'Motion and interaction', phase: 5 },
  { id: 'authoring', label: 'Authoring', phase: 4 },
  { id: 'persistence', label: 'Persistence and packs', phase: 1 },
  { id: 'a11y', label: 'Accessibility and i18n', phase: 1 },
  { id: 'performance', label: 'Performance and security', phase: 3 },
  { id: 'plugins', label: 'Plugins and extensions', phase: 3 },
  { id: 'art-direction', label: 'Art direction and critique', phase: 1 },
  { id: 'effects', label: 'Effects and ambient surfaces', phase: 2 },
] as const

export type CapabilityAreaId = (typeof CAPABILITY_AREAS)[number]['id']
/** The two screens the OS draws. A row declares which of them can carry it. */
export type CapabilitySurface = 'cover' | 'main'
export const CAPABILITY_SURFACES: readonly CapabilitySurface[] = ['cover', 'main']
export type CapabilityPhase = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7
export type CapabilityScope = 'global' | 'surface' | 'screen' | 'component' | 'element'
export type CapabilityValueType =
  | 'color'
  | 'number'
  | 'string'
  | 'boolean'
  | 'enum'
  | 'asset'
  | 'font'
  | 'document'
  | 'layer'
  | 'action'

export interface Capability {
  id: string
  /**
   * Which screens can carry this capability. Equal by default; a row that one
   * screen cannot have names the reason in `SURFACE_REASONS`, and the gate
   * refuses a one-screen row without one.
   */
  surfaces: readonly CapabilitySurface[]
  area: CapabilityAreaId
  scope: CapabilityScope
  type: CapabilityValueType
  default?: string | number | boolean
  renderer: string
  inspector: string
  a11y: string
  phase: CapabilityPhase
  validatorPhase: CapabilityPhase
}

/** Rows that address one element, which only the cover has: main's sections are authored, so it cannot carry them. */
const COVER_ONLY = ['cover'] as const

export const CAPABILITIES: readonly Capability[] = [
  { id: 'tokens.colorRoles', surfaces: CAPABILITY_SURFACES, area: 'tokens', scope: 'global', type: 'color', default: '#78B7FF', renderer: 'theme.apply', inspector: 'ColorField', a11y: 'contrast', phase: 1, validatorPhase: 1 },
  { id: 'tokens.typeFamilies', surfaces: CAPABILITY_SURFACES, area: 'tokens', scope: 'global', type: 'font', default: 'sans', renderer: 'theme.apply', inspector: 'TokenRow', a11y: 'text-scale', phase: 1, validatorPhase: 1 },
  { id: 'tokens.geometry', surfaces: CAPABILITY_SURFACES, area: 'tokens', scope: 'global', type: 'number', default: 14, renderer: 'theme.apply', inspector: 'TokenRow', a11y: 'target-size', phase: 1, validatorPhase: 1 },
  { id: 'tokens.spacing', surfaces: CAPABILITY_SURFACES, area: 'tokens', scope: 'global', type: 'number', default: 4, renderer: 'theme.apply', inspector: 'TokenRow', a11y: 'layout', phase: 1, validatorPhase: 1 },
  { id: 'tokens.density', surfaces: CAPABILITY_SURFACES, area: 'tokens', scope: 'surface', type: 'enum', default: 'airy', renderer: 'theme.apply', inspector: 'ScopePicker', a11y: 'layout', phase: 1, validatorPhase: 1 },
  { id: 'tokens.icons', surfaces: CAPABILITY_SURFACES, area: 'tokens', scope: 'global', type: 'enum', default: 'soft', renderer: 'theme.apply', inspector: 'TokenRow', a11y: 'alt-text', phase: 1, validatorPhase: 1 },
  { id: 'tokens.wallpaper', surfaces: CAPABILITY_SURFACES, area: 'tokens', scope: 'surface', type: 'asset', renderer: 'theme.apply', inspector: 'WallpaperPicker', a11y: 'decorative', phase: 1, validatorPhase: 1 },
  { id: 'surfaces.cover', surfaces: ['cover'], area: 'surfaces', scope: 'surface', type: 'document', renderer: 'composition.render', inspector: 'SurfacePicker', a11y: 'cover-glance', phase: 2, validatorPhase: 2 },
  { id: 'surfaces.main', surfaces: ['main'], area: 'surfaces', scope: 'surface', type: 'document', renderer: 'composition.render', inspector: 'SurfacePicker', a11y: 'reachability', phase: 2, validatorPhase: 2 },
  { id: 'surfaces.screens', surfaces: CAPABILITY_SURFACES, area: 'surfaces', scope: 'screen', type: 'document', renderer: 'composition.render', inspector: 'ScreenPicker', a11y: 'focus-order', phase: 2, validatorPhase: 2 },
  { id: 'composition.layers', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'screen', type: 'layer', renderer: 'composition.render', inspector: 'LayersPanel', a11y: 'reading-order', phase: 2, validatorPhase: 2 },
  { id: 'composition.position', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'number', renderer: 'composition.layout', inspector: 'NumberField', a11y: 'safe-area', phase: 2, validatorPhase: 2 },
  { id: 'composition.size', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'number', renderer: 'composition.layout', inspector: 'NumberField', a11y: 'overflow', phase: 2, validatorPhase: 2 },
  { id: 'composition.rotation', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'number', default: 0, renderer: 'composition.transform', inspector: 'NumberField', a11y: 'reading-order', phase: 2, validatorPhase: 2 },
  { id: 'composition.opacity', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'number', default: 1, renderer: 'composition.transform', inspector: 'Slider', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'composition.blend', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'enum', default: 'normal', renderer: 'composition.transform', inspector: 'SelectField', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'composition.mask', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'string', renderer: 'composition.transform', inspector: 'MaskPicker', a11y: 'alt-text', phase: 2, validatorPhase: 2 },
  { id: 'composition.z', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'number', default: 0, renderer: 'composition.layout', inspector: 'LayersPanel', a11y: 'reading-order', phase: 2, validatorPhase: 2 },
  { id: 'composition.anchors', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'enum', default: 'center', renderer: 'composition.layout', inspector: 'AnchorPicker', a11y: 'reflow', phase: 2, validatorPhase: 2 },
  { id: 'composition.groups', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'document', renderer: 'composition.render', inspector: 'LayersPanel', a11y: 'reading-order', phase: 2, validatorPhase: 2 },
  { id: 'composition.recipes', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'screen', type: 'enum', default: 'blank', renderer: 'composition.render', inspector: 'RecipePicker', a11y: 'layout', phase: 2, validatorPhase: 2 },
  { id: 'composition.focalPoint', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'screen', type: 'number', renderer: 'composition.render', inspector: 'FocalPointPicker', a11y: 'hierarchy', phase: 2, validatorPhase: 2 },
  { id: 'composition.negativeSpace', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'screen', type: 'enum', default: 'medium', renderer: 'composition.render', inspector: 'SelectField', a11y: 'hierarchy', phase: 2, validatorPhase: 2 },
  { id: 'composition.spacing', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'number', default: 4, renderer: 'composition.layout', inspector: 'NumberField', a11y: 'layout', phase: 2, validatorPhase: 2 },
  { id: 'grid.columns', surfaces: ['main'], area: 'grid', scope: 'screen', type: 'number', default: 12, renderer: 'grid.layout', inspector: 'NumberField', a11y: 'reading-order', phase: 2, validatorPhase: 2 },
  { id: 'grid.rows', surfaces: ['main'], area: 'grid', scope: 'screen', type: 'number', default: 6, renderer: 'grid.layout', inspector: 'NumberField', a11y: 'reading-order', phase: 2, validatorPhase: 2 },
  { id: 'grid.gap', surfaces: CAPABILITY_SURFACES, area: 'grid', scope: 'screen', type: 'number', default: 12, renderer: 'grid.layout', inspector: 'NumberField', a11y: 'target-size', phase: 2, validatorPhase: 2 },
  { id: 'grid.iconScale', surfaces: CAPABILITY_SURFACES, area: 'grid', scope: 'component', type: 'enum', default: 'medium', renderer: 'grid.icons', inspector: 'SelectField', a11y: 'target-size', phase: 2, validatorPhase: 2 },
  { id: 'grid.labels', surfaces: CAPABILITY_SURFACES, area: 'grid', scope: 'component', type: 'boolean', default: true, renderer: 'grid.icons', inspector: 'ToggleField', a11y: 'alt-text', phase: 2, validatorPhase: 2 },
  { id: 'grid.folders', surfaces: ['main'], area: 'grid', scope: 'component', type: 'document', renderer: 'grid.folders', inspector: 'FolderPicker', a11y: 'grouping', phase: 2, validatorPhase: 2 },
  { id: 'typography.families', surfaces: CAPABILITY_SURFACES, area: 'typography', scope: 'global', type: 'font', default: 'sans', renderer: 'type.apply', inspector: 'FontPicker', a11y: 'legibility', phase: 1, validatorPhase: 1 },
  { id: 'typography.scale', surfaces: CAPABILITY_SURFACES, area: 'typography', scope: 'global', type: 'number', default: 1, renderer: 'type.apply', inspector: 'ScalePicker', a11y: 'text-scale', phase: 1, validatorPhase: 1 },
  { id: 'typography.weight', surfaces: COVER_ONLY, area: 'typography', scope: 'element', type: 'number', default: 400, renderer: 'type.apply', inspector: 'WeightPicker', a11y: 'legibility', phase: 1, validatorPhase: 1 },
  { id: 'typography.tracking', surfaces: COVER_ONLY, area: 'typography', scope: 'element', type: 'number', default: 0, renderer: 'type.apply', inspector: 'NumberField', a11y: 'legibility', phase: 1, validatorPhase: 1 },
  { id: 'typography.leading', surfaces: COVER_ONLY, area: 'typography', scope: 'element', type: 'number', default: 1.35, renderer: 'type.apply', inspector: 'NumberField', a11y: 'legibility', phase: 1, validatorPhase: 1 },
  { id: 'typography.axes', surfaces: CAPABILITY_SURFACES, area: 'typography', scope: 'global', type: 'number', renderer: 'type.apply', inspector: 'AxesPicker', a11y: 'legibility', phase: 1, validatorPhase: 1 },
  { id: 'typography.opentype', surfaces: CAPABILITY_SURFACES, area: 'typography', scope: 'global', type: 'enum', renderer: 'type.apply', inspector: 'FeaturePicker', a11y: 'legibility', phase: 1, validatorPhase: 1 },
  { id: 'typography.textArt', surfaces: CAPABILITY_SURFACES, area: 'typography', scope: 'surface', type: 'enum', default: 'fill', renderer: 'type.art', inspector: 'TextArtPicker', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'imagery.assetLibrary', surfaces: CAPABILITY_SURFACES, area: 'imagery', scope: 'global', type: 'asset', renderer: 'assets.resolve', inspector: 'AssetLibrary', a11y: 'alt-text', phase: 1, validatorPhase: 1 },
  { id: 'imagery.crop', surfaces: COVER_ONLY, area: 'imagery', scope: 'element', type: 'number', renderer: 'image.render', inspector: 'CropField', a11y: 'alt-text', phase: 2, validatorPhase: 2 },
  { id: 'imagery.focalPoint', surfaces: COVER_ONLY, area: 'imagery', scope: 'element', type: 'number', renderer: 'image.render', inspector: 'FocalPointPicker', a11y: 'alt-text', phase: 2, validatorPhase: 2 },
  { id: 'imagery.treatment', surfaces: CAPABILITY_SURFACES, area: 'imagery', scope: 'element', type: 'enum', default: 'none', renderer: 'image.treat', inspector: 'TreatmentPicker', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'imagery.mask', surfaces: COVER_ONLY, area: 'imagery', scope: 'element', type: 'string', renderer: 'image.mask', inspector: 'MaskPicker', a11y: 'alt-text', phase: 2, validatorPhase: 2 },
  { id: 'imagery.overlay', surfaces: CAPABILITY_SURFACES, area: 'imagery', scope: 'element', type: 'number', default: 0, renderer: 'image.treat', inspector: 'Slider', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'imagery.palette', surfaces: COVER_ONLY, area: 'imagery', scope: 'element', type: 'color', renderer: 'image.palette', inspector: 'PalettePicker', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'imagery.texture', surfaces: CAPABILITY_SURFACES, area: 'imagery', scope: 'global', type: 'asset', renderer: 'image.texture', inspector: 'TexturePicker', a11y: 'decorative', phase: 2, validatorPhase: 2 },
  { id: 'imagery.textScrim', surfaces: COVER_ONLY, area: 'imagery', scope: 'element', type: 'boolean', default: false, renderer: 'image.scrim', inspector: 'ToggleField', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'widgets.size', surfaces: CAPABILITY_SURFACES, area: 'widgets', scope: 'component', type: 'enum', default: 'medium', renderer: 'widget.render', inspector: 'SizePicker', a11y: 'reflow', phase: 3, validatorPhase: 3 },
  { id: 'widgets.recipe', surfaces: CAPABILITY_SURFACES, area: 'widgets', scope: 'component', type: 'enum', default: 'metric', renderer: 'widget.render', inspector: 'RecipePicker', a11y: 'hierarchy', phase: 3, validatorPhase: 3 },
  { id: 'widgets.frame', surfaces: CAPABILITY_SURFACES, area: 'widgets', scope: 'component', type: 'document', renderer: 'widget.render', inspector: 'FramePicker', a11y: 'contrast', phase: 3, validatorPhase: 3 },
  { id: 'widgets.blocks', surfaces: CAPABILITY_SURFACES, area: 'widgets', scope: 'component', type: 'document', renderer: 'widget.render', inspector: 'BlockPicker', a11y: 'reading-order', phase: 3, validatorPhase: 3 },
  { id: 'widgets.states', surfaces: CAPABILITY_SURFACES, area: 'widgets', scope: 'component', type: 'document', renderer: 'widget.render', inspector: 'StatePicker', a11y: 'status', phase: 3, validatorPhase: 3 },
  { id: 'widgets.actions', surfaces: COVER_ONLY, area: 'widgets', scope: 'element', type: 'action', renderer: 'widget.action', inspector: 'ActionPicker', a11y: 'target-size', phase: 3, validatorPhase: 3 },
  { id: 'data.sources', surfaces: CAPABILITY_SURFACES, area: 'data', scope: 'global', type: 'enum', renderer: 'data.registry', inspector: 'SourcePicker', a11y: 'status', phase: 3, validatorPhase: 3 },
  { id: 'data.bindings', surfaces: CAPABILITY_SURFACES, area: 'data', scope: 'element', type: 'document', renderer: 'data.bind', inspector: 'BindingPicker', a11y: 'status', phase: 3, validatorPhase: 3 },
  { id: 'data.refresh', surfaces: CAPABILITY_SURFACES, area: 'data', scope: 'component', type: 'number', default: 60000, renderer: 'data.refresh', inspector: 'RefreshPicker', a11y: 'status', phase: 3, validatorPhase: 3 },
  { id: 'data.fallbacks', surfaces: COVER_ONLY, area: 'data', scope: 'element', type: 'string', renderer: 'data.fallback', inspector: 'FallbackField', a11y: 'status', phase: 3, validatorPhase: 3 },
  { id: 'motion.character', surfaces: CAPABILITY_SURFACES, area: 'motion', scope: 'surface', type: 'enum', default: 'precise', renderer: 'motion.apply', inspector: 'CharacterPicker', a11y: 'reduced-motion', phase: 5, validatorPhase: 5 },
  { id: 'motion.transition', surfaces: COVER_ONLY, area: 'motion', scope: 'element', type: 'string', renderer: 'motion.apply', inspector: 'TransitionPicker', a11y: 'reduced-motion', phase: 5, validatorPhase: 5 },
  { id: 'motion.stagger', surfaces: COVER_ONLY, area: 'motion', scope: 'element', type: 'number', default: 0, renderer: 'motion.apply', inspector: 'NumberField', a11y: 'reduced-motion', phase: 5, validatorPhase: 5 },
  { id: 'motion.gesture', surfaces: CAPABILITY_SURFACES, area: 'motion', scope: 'screen', type: 'enum', renderer: 'motion.gesture', inspector: 'GesturePicker', a11y: 'alternative-input', phase: 5, validatorPhase: 5 },
  { id: 'motion.reduced', surfaces: CAPABILITY_SURFACES, area: 'motion', scope: 'global', type: 'boolean', default: false, renderer: 'motion.apply', inspector: 'ToggleField', a11y: 'reduced-motion', phase: 5, validatorPhase: 5 },
  { id: 'authoring.referenceOverlay', surfaces: COVER_ONLY, area: 'authoring', scope: 'surface', type: 'asset', renderer: 'studio.overlay', inspector: 'ReferenceOverlay', a11y: 'decorative', phase: 2, validatorPhase: 2 },
  { id: 'authoring.undo', surfaces: CAPABILITY_SURFACES, area: 'authoring', scope: 'global', type: 'boolean', default: true, renderer: 'studio.history', inspector: 'HistoryPanel', a11y: 'keyboard', phase: 1, validatorPhase: 1 },
  { id: 'authoring.multiSelect', surfaces: COVER_ONLY, area: 'authoring', scope: 'surface', type: 'boolean', default: true, renderer: 'studio.selection', inspector: 'SelectionPanel', a11y: 'keyboard', phase: 2, validatorPhase: 2 },
  { id: 'authoring.critique', surfaces: CAPABILITY_SURFACES, area: 'authoring', scope: 'screen', type: 'document', renderer: 'studio.critique', inspector: 'CritiquePanel', a11y: 'contrast', phase: 4, validatorPhase: 4 },
  { id: 'persistence.documents', surfaces: CAPABILITY_SURFACES, area: 'persistence', scope: 'global', type: 'document', renderer: 'persist.docs', inspector: 'DocumentPanel', a11y: 'recovery', phase: 1, validatorPhase: 1 },
  { id: 'persistence.migrations', surfaces: CAPABILITY_SURFACES, area: 'persistence', scope: 'global', type: 'number', renderer: 'persist.migrate', inspector: 'MigrationPanel', a11y: 'recovery', phase: 1, validatorPhase: 1 },
  { id: 'persistence.backup', surfaces: CAPABILITY_SURFACES, area: 'persistence', scope: 'global', type: 'document', renderer: 'persist.backup', inspector: 'BackupPanel', a11y: 'recovery', phase: 4, validatorPhase: 4 },
  { id: 'persistence.packs', surfaces: CAPABILITY_SURFACES, area: 'persistence', scope: 'global', type: 'document', renderer: 'pack.apply', inspector: 'PackPanel', a11y: 'recovery', phase: 4, validatorPhase: 4 },
  { id: 'a11y.contrast', surfaces: COVER_ONLY, area: 'a11y', scope: 'element', type: 'number', default: 4.5, renderer: 'a11y.contrast', inspector: 'LintPanel', a11y: 'contrast', phase: 1, validatorPhase: 1 },
  { id: 'a11y.targets', surfaces: CAPABILITY_SURFACES, area: 'a11y', scope: 'surface', type: 'number', default: 44, renderer: 'a11y.targets', inspector: 'LintPanel', a11y: 'target-size', phase: 1, validatorPhase: 1 },
  { id: 'a11y.focus', surfaces: CAPABILITY_SURFACES, area: 'a11y', scope: 'screen', type: 'enum', renderer: 'a11y.focus', inspector: 'FocusPanel', a11y: 'focus-order', phase: 2, validatorPhase: 2 },
  { id: 'a11y.alt', surfaces: CAPABILITY_SURFACES, area: 'a11y', scope: 'element', type: 'string', renderer: 'a11y.alt', inspector: 'AltField', a11y: 'alt-text', phase: 2, validatorPhase: 2 },
  { id: 'performance.effects', surfaces: CAPABILITY_SURFACES, area: 'performance', scope: 'screen', type: 'number', default: 2, renderer: 'perf.effects', inspector: 'BudgetPanel', a11y: 'motion', phase: 3, validatorPhase: 3 },
  { id: 'performance.budgets', surfaces: CAPABILITY_SURFACES, area: 'performance', scope: 'surface', type: 'number', default: 16, renderer: 'perf.budget', inspector: 'BudgetPanel', a11y: 'motion', phase: 3, validatorPhase: 3 },
  { id: 'performance.subscriptions', surfaces: CAPABILITY_SURFACES, area: 'performance', scope: 'element', type: 'boolean', default: true, renderer: 'perf.subscriptions', inspector: 'BudgetPanel', a11y: 'motion', phase: 3, validatorPhase: 3 },
  { id: 'plugins.manifest', surfaces: CAPABILITY_SURFACES, area: 'plugins', scope: 'global', type: 'document', renderer: 'plugin.manifest', inspector: 'PluginPanel', a11y: 'permissions', phase: 3, validatorPhase: 3 },
  { id: 'plugins.permission', surfaces: CAPABILITY_SURFACES, area: 'plugins', scope: 'global', type: 'enum', default: 'host-data', renderer: 'plugin.permissions', inspector: 'PluginPanel', a11y: 'permissions', phase: 3, validatorPhase: 3 },
  { id: 'plugins.block', surfaces: COVER_ONLY, area: 'plugins', scope: 'element', type: 'document', renderer: 'plugin.render', inspector: 'BlockPicker', a11y: 'fallback', phase: 3, validatorPhase: 3 },
  { id: 'art.principles', surfaces: CAPABILITY_SURFACES, area: 'art-direction', scope: 'global', type: 'document', renderer: 'design.principles', inspector: 'PrinciplesPanel', a11y: 'hierarchy', phase: 1, validatorPhase: 1 },
  { id: 'art.hierarchy', surfaces: CAPABILITY_SURFACES, area: 'art-direction', scope: 'screen', type: 'enum', default: 'editorial', renderer: 'design.hierarchy', inspector: 'PrinciplesPanel', a11y: 'hierarchy', phase: 1, validatorPhase: 1 },
  { id: 'art.lint', surfaces: CAPABILITY_SURFACES, area: 'art-direction', scope: 'screen', type: 'document', renderer: 'studio.lint', inspector: 'LintPanel', a11y: 'contrast', phase: 4, validatorPhase: 4 },
  { id: 'art.cover', surfaces: ['cover'], area: 'art-direction', scope: 'surface', type: 'document', renderer: 'design.cover', inspector: 'CoverPanel', a11y: 'cover-glance', phase: 2, validatorPhase: 2 },
  { id: 'composition.document', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'surface', type: 'document', renderer: 'layout.render', inspector: 'LayersPanel', a11y: 'reading-order', phase: 2, validatorPhase: 2 },
  { id: 'composition.nodeId', surfaces: CAPABILITY_SURFACES, area: 'composition', scope: 'element', type: 'string', renderer: 'layout.resolve', inspector: 'LayerPicker', a11y: 'focus-order', phase: 2, validatorPhase: 2 },
  { id: 'grid.rowsMax', surfaces: ['main'], area: 'grid', scope: 'screen', type: 'number', default: 32, renderer: 'grid.layout', inspector: 'NumberField', a11y: 'reflow', phase: 2, validatorPhase: 2 },
  { id: 'tokens.scopes', surfaces: COVER_ONLY, area: 'tokens', scope: 'element', type: 'document', renderer: 'theme.scope', inspector: 'ScopePicker', a11y: 'contrast', phase: 2, validatorPhase: 2 },
  { id: 'widgets.atlas', surfaces: CAPABILITY_SURFACES, area: 'widgets', scope: 'component', type: 'document', renderer: 'widget.render', inspector: 'BlockPicker', a11y: 'hierarchy', phase: 3, validatorPhase: 3 },
  { id: 'data.bindingFallback', surfaces: COVER_ONLY, area: 'data', scope: 'element', type: 'number', renderer: 'data.fallbackValue', inspector: 'FallbackValueField', a11y: 'status', phase: 3, validatorPhase: 3 },
  { id: 'motion.nodeTarget', surfaces: COVER_ONLY, area: 'motion', scope: 'element', type: 'string', renderer: 'motion.apply', inspector: 'TransitionPicker', a11y: 'reduced-motion', phase: 5, validatorPhase: 5 },
  { id: 'persistence.envelope', surfaces: CAPABILITY_SURFACES, area: 'persistence', scope: 'global', type: 'document', renderer: 'persist.docs', inspector: 'DocumentPanel', a11y: 'recovery', phase: 2, validatorPhase: 2 },
  { id: 'persistence.lastGood', surfaces: CAPABILITY_SURFACES, area: 'persistence', scope: 'global', type: 'string', renderer: 'persist.recover', inspector: 'BackupPanel', a11y: 'recovery', phase: 2, validatorPhase: 2 },
  { id: 'persistence.packManifest', surfaces: CAPABILITY_SURFACES, area: 'persistence', scope: 'global', type: 'document', renderer: 'pack.apply', inspector: 'PackPanel', a11y: 'recovery', phase: 4, validatorPhase: 4 },
  { id: 'effects.backgroundMode', surfaces: CAPABILITY_SURFACES, area: 'effects', scope: 'surface', type: 'enum', default: 'none', renderer: 'background.render', inspector: 'BackgroundPicker', a11y: 'reduced-motion', phase: 2, validatorPhase: 2 },
  { id: 'effects.backgroundSpeed', surfaces: CAPABILITY_SURFACES, area: 'effects', scope: 'surface', type: 'number', default: 40, renderer: 'background.render', inspector: 'Slider', a11y: 'reduced-motion', phase: 2, validatorPhase: 2 },
  { id: 'effects.backgroundGrain', surfaces: CAPABILITY_SURFACES, area: 'effects', scope: 'surface', type: 'number', default: 18, renderer: 'background.render', inspector: 'Slider', a11y: 'reduced-motion', phase: 2, validatorPhase: 2 },
] as const

/**
 * Why a row exists on one screen only. Every row that names a single surface
 * must appear here; a row that names both must not. The gate enforces both
 * directions, so a silently dropped screen is a failure rather than a gap.
 */
export const SURFACE_REASONS: Readonly<Record<string, string>> = {
  'surfaces.cover':
    'the cover is its own document (lumen.cover.v1); main carries surfaces.main for the same job',
  'surfaces.main': 'main is its own document; the cover carries surfaces.cover for the same job',
  'art.cover':
    "the cover's art direction runs through design.cover; main is judged by art.hierarchy and art.lint",
  'grid.columns':
    "the face's 6 x 6 grid is a fixed invariant of the cover (docs/agents/cover-os.md, invariant 1)",
  'grid.rows':
    "the face's 6 x 6 grid is a fixed invariant of the cover (docs/agents/cover-os.md, invariant 1)",
  'grid.rowsMax': "the face's grid is fixed at six rows; a row maximum has nothing to bound on the cover",
  'grid.folders': 'the dock holds apps, not folders; folders exist only in the main app field',
  'typography.weight':
    'main sets weight per type role, not per element, and has no elements to select; unblocks when main composes',
  'typography.tracking':
    'main tracks at the role level and has no element to track; unblocks when main composes',
  'typography.leading':
    'main leads at the role level and has no element to lead; unblocks when main composes',
  'imagery.crop':
    "main's images are set by the edition with no per-image frame; unblocks when main composes",
  'imagery.focalPoint':
    'a focal point needs a selection main does not have; unblocks when main composes',
  'imagery.mask':
    'main masks by section, not by image; unblocks when main composes',
  'imagery.palette':
    'main images carry no per-image palette; unblocks when main composes',
  'imagery.textScrim':
    'readability scrims are a per-image decision main has no elements to make; unblocks when main composes',
  'widgets.actions':
    'main widgets are authored sections with no per-element action; unblocks when main composes',
  'data.fallbacks':
    'main binds data at the section level, so there is no element to fall back on; unblocks when main composes',
  'data.bindingFallback':
    'main binds data at the section level, so there is no per-element fallback; unblocks when main composes',
  'motion.transition':
    "main's transitions belong to the shell and its sections, not to a piece; unblocks when main composes",
  'motion.stagger':
    'a stagger needs sibling elements main does not have; unblocks when main composes',
  'motion.nodeTarget':
    'main has no per-node motion target; unblocks when main composes',
  'authoring.referenceOverlay':
    'main has no canvas to lay a reference over; unblocks when main composes',
  'authoring.multiSelect':
    'main has no elements to select, let alone several; unblocks when main composes',
  'a11y.contrast':
    'main lints contrast per section, not per element; unblocks when main composes',
  'plugins.block':
    "main's plugin points are sections; a per-element block target waits for main to compose",
  'tokens.scopes':
    "main's scopes are the OS/user/app cascade, not elements; unblocks when main composes",
}

