/**
 * P2: the binding registry.
 *
 * A capability row is only an OS capability if something can read its value out
 * of a document and write a new one back. This file is that list, and it holds
 * functions rather than names: `mergeTheme` below is a real import, so moving or
 * renaming it fails `bun run typecheck` instead of quietly leaving a dotted
 * label behind.
 *
 * Rows that cannot commit are not listed here. `NOT_IMPLEMENTED` gives every
 * renderer with no effect in `src/os` its reason, keyed by renderer id so one
 * reason covers the rows that share it; every other unbound row is reported by
 * the gate as awaiting a binding. Nothing is silently unaccounted for.
 */
import type { BackgroundDoc, BackgroundMode, ThemeDoc } from './contracts/documents'
import type { CapabilitySurface } from './capabilities'
import {
  COVER_ACT_EFFECTS,
  COVER_GESTURES,
  COVER_MOTION_DUR,
  COVER_MOTION_EASES,
  isCoverActStep,
  isCoverColour,
  type CoverAct,
  type CoverActEffect,
  type CoverActStep,
  type CoverDoc,
  type CoverGesture,
  type CoverMotionEase,
} from './cover/storage'
import { CONTRAST_FLOOR, isCoverContrast, textMetricDefaults } from './cover/library'
import { COVER_IMAGE_IDS } from './cover/assets'
import { EMPTY_CRITIQUE, isCoverCritique } from './cover/critique'
import { NO_PLUGIN_BLOCK, isCoverPluginBlock } from './cover/pluginBlock'
import { targetFloor } from './a11yTargets'
import { frameBudget } from './perf/frameBudget'
import { effectBudget } from './perf/effects'
import {
  setBlockAct,
  setBlockMotionSpec,
  setBlockProp,
  setCoverBgFill,
  setCoverEffectBudget,
  setBlockPlugin,
  setCoverCritique,
  setCoverFrameBudget,
  setCoverMultiSelect,
  setCoverReference,
  setCoverTargets,
  setCoverTextArt,
} from './cover/editor'
import { isTextArt, textArt } from './typeArt'
import type { SurfaceLook } from './revamp/look'
import { mergeTheme } from './theme/store'

/*
 * A row's value: the scalars a control holds, and the plain documents two rows are (a critique, a plugin slot).
 * Documents are compared by what they say, so a binding may copy one on write.
 */
export type CapabilityValue = string | number | boolean | Readonly<Record<string, unknown>>
export type BindingSurface = CapabilitySurface
export type DocumentKind = 'theme' | 'layout' | 'widget' | 'cover' | 'look' | 'background' | 'motion' | 'pack'

export type BindingScope = 'surface' | 'element'

/**
 * The element an element-scope row edits: what it is, not the node itself. A binding that needs a target takes
 * this, so the cover's per-piece styles become bindable without the contract learning what a block is.
 */
export interface CapabilityElement {
  id: string
  type: string
}

export interface SurfaceBinding<Doc> {
  document: DocumentKind
  /** Absent is `surface`: one value per document. `element` reads and writes through the element passed. */
  scope?: BindingScope
  read: (doc: Doc, element?: CapabilityElement) => CapabilityValue
  write: (doc: Doc, value: CapabilityValue, element?: CapabilityElement) => Doc
}

/** Rows the editor can commit today: one entry each, with the code that does it. */
const MAIN_BINDINGS: Record<string, SurfaceBinding<any>> = {
  'tokens.colorRoles': {
    document: 'theme',
    read: (doc: ThemeDoc) => doc.color.accent,
    write: (doc: ThemeDoc, value: CapabilityValue) =>
      typeof value === 'string' ? mergeTheme(doc, { color: { accent: value } }) : doc,
  } satisfies SurfaceBinding<ThemeDoc>,
  // P1: the editorial Home's app field. See the spike doc for the finding.
  'grid.columns': {
    document: 'look',
    read: (doc: SurfaceLook) => doc.grid.columns,
    write: (doc: SurfaceLook, value: CapabilityValue) =>
      typeof value === 'number'
        ? { ...doc, grid: { ...doc.grid, columns: Math.min(5, Math.max(2, Math.round(value))) } }
        : doc,
  } satisfies SurfaceBinding<SurfaceLook>,
  // P6: the ambient field. One document, three scalar rows.
  'effects.backgroundMode': {
    document: 'background',
    read: (doc: BackgroundDoc) => doc.mode,
    write: (doc: BackgroundDoc, value: CapabilityValue) =>
      typeof value === 'string' ? { ...doc, mode: value as BackgroundMode } : doc,
  } satisfies SurfaceBinding<BackgroundDoc>,
  'effects.backgroundSpeed': {
    document: 'background',
    read: (doc: BackgroundDoc) => doc.speed,
    write: (doc: BackgroundDoc, value: CapabilityValue) =>
      typeof value === 'number' ? { ...doc, speed: Math.min(100, Math.max(0, Math.round(value))) } : doc,
  } satisfies SurfaceBinding<BackgroundDoc>,
  /* P9: the frame budget the shell measures its own drawing against. One burst of sampling, both screens. */
  'performance.budgets': {
    document: 'theme',
    read: (doc: ThemeDoc) => frameBudget(doc.performance?.frameBudget),
    write: (doc: ThemeDoc, value: CapabilityValue) =>
      typeof value === 'number' ? mergeTheme(doc, { performance: { frameBudget: frameBudget(value) } }) : doc,
  } satisfies SurfaceBinding<ThemeDoc>,
  /* P9: the cap on effects the shell runs at once, counted from its own animations. */
  'performance.effects': {
    document: 'theme',
    read: (doc: ThemeDoc) => effectBudget(doc.performance?.effects),
    write: (doc: ThemeDoc, value: CapabilityValue) =>
      typeof value === 'number' ? mergeTheme(doc, { performance: { effects: effectBudget(value) } }) : doc,
  } satisfies SurfaceBinding<ThemeDoc>,
  /* P9: the tap-target floor the shell audits itself against. One measurement, both screens. */
  'a11y.targets': {
    document: 'theme',
    read: (doc: ThemeDoc) => targetFloor(doc.a11y?.targets),
    write: (doc: ThemeDoc, value: CapabilityValue) =>
      typeof value === 'number' ? mergeTheme(doc, { a11y: { targets: targetFloor(value) } }) : doc,
  } satisfies SurfaceBinding<ThemeDoc>,
  /* P8: the art the theme's display type wears. One vocabulary with the cover's face. */
  'typography.textArt': {
    document: 'theme',
    read: (doc: ThemeDoc) => textArt(doc.type.art),
    write: (doc: ThemeDoc, value: CapabilityValue) =>
      isTextArt(value) ? mergeTheme(doc, { type: { art: value } }) : doc,
  } satisfies SurfaceBinding<ThemeDoc>,
  'effects.backgroundGrain': {
    document: 'background',
    read: (doc: BackgroundDoc) => doc.grain,
    write: (doc: BackgroundDoc, value: CapabilityValue) =>
      typeof value === 'number' ? { ...doc, grain: Math.min(100, Math.max(0, Math.round(value))) } : doc,
  } satisfies SurfaceBinding<BackgroundDoc>,
}

/**
 * A binding per screen. The two tables are separate on purpose: each screen
 * reads and writes its own document, and nothing here mirrors one onto the
 * other. A row that declares a screen but has no entry in that screen's table
 * is reported as awaiting, not counted as done.
 */
/** One cover fill write, refused rather than thrown: a binding is a control, and a control that throws is a crash. */
function writeCoverFill(doc: CoverDoc, patch: Partial<NonNullable<CoverDoc['bgFill']>>): CoverDoc {
  if (!doc.bgFill) return doc
  try {
    return setCoverBgFill(doc, { ...doc.bgFill, ...patch })
  } catch {
    return doc
  }
}

/*
 * P8: the three type metrics a piece owns. Each reads the painter's step for the piece's type when the piece
 * carries none of its own — `TEXT_METRIC_DEFAULTS`, the one table the painter reads too — so the row always shows
 * what the face would paint; a write the piece's fields refuse is a no-op, because a control that throws is a
 * crash.
 */
function readTextMetric(doc: CoverDoc, element: CapabilityElement | undefined, key: 'weight' | 'tracking' | 'lineHeight'): number {
  const block = element ? doc.blocks.find((entry) => entry.id === element.id) : undefined
  if (!block) return 0
  const own = block.props[key]
  if (typeof own === 'number') return own
  return textMetricDefaults(block.type)[key]
}

function writeTextMetric(doc: CoverDoc, value: CapabilityValue, element: CapabilityElement | undefined, key: string): CoverDoc {
  if (!element || typeof value !== 'number') return doc
  try {
    return setBlockProp(doc, element.id, key, value)
  } catch {
    return doc
  }
}

/*
 * P8: the photo's framing rows. Each reads the piece's own framing value, or the frame's default when it carries
 * none, so the control shows what the face paints; a write the piece's fields refuse is a no-op, not a crash.
 */
const IMAGE_FRAME_DEFAULTS = { crop: 100, focalPoint: 50 } as const

/** A selected piece's own prop, or undefined when nothing is selected or the piece carries nothing under the key. */
function elementProp(doc: CoverDoc, element: CapabilityElement | undefined, key: string): unknown {
  return element ? doc.blocks.find((entry) => entry.id === element.id)?.props[key] : undefined
}

function writeElementProp(doc: CoverDoc, element: CapabilityElement | undefined, key: string, value: string | number | boolean): CoverDoc {
  if (!element) return doc
  try {
    return setBlockProp(doc, element.id, key, value)
  } catch {
    return doc
  }
}

/*
 * P8: a piece's gesture steps as one value — `tap>openApp:photos hold>haptic`. The registry's `action` row holds one
 * value, so the act is written as the shortest string that reads back as the same act, with the gestures in the
 * order the editor offers them so two equal acts are one string.
 */
function actToString(act: CoverAct | undefined): string {
  if (!act) return ''
  return COVER_GESTURES.filter((gesture) => act[gesture])
    .map((gesture) => {
      const step = act[gesture] as CoverActStep
      return step.to === undefined ? `${gesture}>${step.eff}` : `${gesture}>${step.eff}:${step.to}`
    })
    .join(' ')
}

/** The act a string names, or undefined when any part of it is not a step the face can run. */
function actFromString(value: string): CoverAct | undefined {
  const act: CoverAct = {}
  if (!value.trim()) return act
  for (const part of value.trim().split(/\s+/)) {
    const [gesture, ...rest] = part.split('>')
    if (!gesture || !(COVER_GESTURES as readonly string[]).includes(gesture)) return undefined
    const [eff, ...to] = rest.join('>').split(':')
    if (!eff || !(COVER_ACT_EFFECTS as readonly string[]).includes(eff)) return undefined
    const step: CoverActStep = to.length ? { eff: eff as CoverActEffect, to: to.join(':') } : { eff: eff as CoverActEffect }
    if (!isCoverActStep(step)) return undefined
    act[gesture as CoverGesture] = step
  }
  return act
}

/** Write one piece's whole act through the editor's per-gesture operation, so every gesture the value omits is cleared. */
function writeCoverAct(doc: CoverDoc, element: CapabilityElement | undefined, act: CoverAct): CoverDoc {
  if (!element) return doc
  try {
    return COVER_GESTURES.reduce(
      (next, gesture) => setBlockAct(next, element.id, gesture, act[gesture] ?? null),
      doc,
    )
  } catch {
    return doc
  }
}

/** The easing a motion runs at when its piece names none: the stylesheet's own ease-in-out. */
const MOTION_EASE = 'ease-in-out'

/** How long a piece's motion runs: its own tween, or the step the motion paints at when the piece names none. */
function motionDur(block: CoverDoc['blocks'][number]): number {
  return block.motionSpec?.dur ?? (COVER_MOTION_DUR[block.motion ?? 'still'] || COVER_MOTION_DUR.fade)
}

/**
 * The cover's three effect rows: the face's own fill through the ids main already binds. The vocabulary is the
 * same five modes and the same 0–100 speed, because a row that means different things on two screens is two
 * rows wearing one name.
 */
const COVER_BINDINGS: Record<string, SurfaceBinding<any>> = {
  /* P9: the same row on the face's own document: the budget its frames are measured against. */
  'performance.budgets': {
    document: 'cover',
    read: (doc: CoverDoc) => frameBudget(doc.frameBudget),
    write: (doc: CoverDoc, value: CapabilityValue) =>
      typeof value === 'number' ? setCoverFrameBudget(doc, value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P9: the same row on the face's own document: the cap on the effects it may run at once. */
  'performance.effects': {
    document: 'cover',
    read: (doc: CoverDoc) => effectBudget(doc.effects),
    write: (doc: CoverDoc, value: CapabilityValue) =>
      typeof value === 'number' ? setCoverEffectBudget(doc, value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P9: the same row on the face's own document: the floor its controls are audited against. */
  'a11y.targets': {
    document: 'cover',
    read: (doc: CoverDoc) => targetFloor(doc.targets),
    write: (doc: CoverDoc, value: CapabilityValue) => (typeof value === 'number' ? setCoverTargets(doc, value) : doc),
  } satisfies SurfaceBinding<CoverDoc>,
  /* P8: the same row, on the face's own document: the art the face's words wear. */
  'typography.textArt': {
    document: 'cover',
    read: (doc: CoverDoc) => textArt(doc.textArt),
    write: (doc: CoverDoc, value: CapabilityValue) => (isTextArt(value) ? setCoverTextArt(doc, value) : doc),
  } satisfies SurfaceBinding<CoverDoc>,
  'effects.backgroundMode': {
    document: 'cover',
    read: (doc: CoverDoc) => doc.bgFill?.motion ?? 'none',
    write: (doc: CoverDoc, value: CapabilityValue) => {
      if (typeof value !== 'string' || !doc.bgFill) return doc
      if (value === 'none') return writeCoverFill(doc, { motion: undefined, speed: undefined })
      return writeCoverFill(doc, { motion: value as BackgroundMode })
    },
  } satisfies SurfaceBinding<CoverDoc>,
  'effects.backgroundSpeed': {
    document: 'cover',
    read: (doc: CoverDoc) => doc.bgFill?.speed ?? 40,
    write: (doc: CoverDoc, value: CapabilityValue) =>
      typeof value === 'number'
        ? writeCoverFill(doc, { speed: Math.min(100, Math.max(0, Math.round(value))) })
        : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  'effects.backgroundGrain': {
    document: 'cover',
    read: (doc: CoverDoc) => doc.bgFill?.grain ?? 0,
    write: (doc: CoverDoc, value: CapabilityValue) =>
      typeof value === 'number' && doc.bgFill?.kind === 'noise'
        ? writeCoverFill(doc, { grain: Math.min(100, Math.max(0, Math.round(value))) })
        : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P8: the first element rows — three type metrics on the piece the editor has selected. */
  'typography.weight': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => readTextMetric(doc, element, 'weight'),
    write: (doc: CoverDoc, value: CapabilityValue, element) => writeTextMetric(doc, value, element, 'weight'),
  } satisfies SurfaceBinding<CoverDoc>,
  'typography.tracking': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => readTextMetric(doc, element, 'tracking'),
    write: (doc: CoverDoc, value: CapabilityValue, element) => writeTextMetric(doc, value, element, 'tracking'),
  } satisfies SurfaceBinding<CoverDoc>,
  'typography.leading': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => readTextMetric(doc, element, 'lineHeight'),
    write: (doc: CoverDoc, value: CapabilityValue, element) => writeTextMetric(doc, value, element, 'lineHeight'),
  } satisfies SurfaceBinding<CoverDoc>,
  /* P8: the photo framing rows — the crop, the focal point, the mask, the tone and the scrim of the selected piece. */
  'imagery.crop': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'crop')
      return typeof own === 'number' ? own : IMAGE_FRAME_DEFAULTS.crop
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'number' ? writeElementProp(doc, element, 'crop', value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  'imagery.focalPoint': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'focalPoint')
      return typeof own === 'number' ? own : IMAGE_FRAME_DEFAULTS.focalPoint
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'number' ? writeElementProp(doc, element, 'focalPoint', value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  'imagery.mask': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'mask')
      return typeof own === 'string' ? own : 'none'
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'string' ? writeElementProp(doc, element, 'mask', value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  'imagery.palette': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'palette')
      return typeof own === 'string' && (own === '' || isCoverColour(own)) ? own : ''
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'string' && (value === '' || isCoverColour(value))
        ? writeElementProp(doc, element, 'palette', value)
        : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  'imagery.textScrim': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => elementProp(doc, element, 'textScrim') === true,
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'boolean' ? writeElementProp(doc, element, 'textScrim', value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P8: what the selected piece does on a tap, a hold or a swipe — the `act` its Do panel already writes. */
  'widgets.actions': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) =>
      actToString(element ? doc.blocks.find((entry) => entry.id === element.id)?.act : undefined),
    write: (doc: CoverDoc, value: CapabilityValue, element) => {
      if (typeof value !== 'string') return doc
      const act = actFromString(value)
      return act ? writeCoverAct(doc, element, act) : doc
    },
  } satisfies SurfaceBinding<CoverDoc>,
  /* P9: the percentage a bound gauge paints while its source has no reading. The words a text or number piece falls
     back to are `data.fallbacks`; this row is the gauge's number, so it declares and stores one. 0 is off. The field
     clamps and snaps a write to its own 0–100 step, so the row keeps exactly what the sheet can hold. */
  'data.bindingFallback': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'fallbackValue')
      return typeof own === 'number' ? own : 0
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'number' ? writeElementProp(doc, element, 'fallbackValue', value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P9: how the selected piece's motion runs. The registry's transition is one value, so the tween is written the way
     the act is — the shortest string that reads back as the same pair, `7000 ease-in-out`. */
  'motion.transition': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const block = element ? doc.blocks.find((entry) => entry.id === element.id) : undefined
      return `${block ? motionDur(block) : COVER_MOTION_DUR.fade} ${block?.motionSpec?.ease ?? MOTION_EASE}`
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) => {
      if (typeof value !== 'string' || !element) return doc
      const [dur, ease] = value.trim().split(/\s+/)
      const ms = Number(dur)
      if (!Number.isFinite(ms) || !(COVER_MOTION_EASES as readonly string[]).includes(ease ?? '')) return doc
      try {
        return setBlockMotionSpec(doc, element.id, { dur: Math.round(ms), ease: ease as CoverMotionEase })
      } catch {
        return doc
      }
    },
  } satisfies SurfaceBinding<CoverDoc>,
  /* P9: when the selected piece's motion starts, in ms after the face appears. */
  'motion.stagger': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const block = element ? doc.blocks.find((entry) => entry.id === element.id) : undefined
      return block?.motionSpec?.delay ?? 0
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) => {
      if (!element || typeof value !== 'number') return doc
      try {
        return setBlockMotionSpec(doc, element.id, { delay: Math.round(value) })
      } catch {
        return doc
      }
    },
  } satisfies SurfaceBinding<CoverDoc>,
  /* P9: which node the piece's motion moves — another piece's id, or this piece's own. A target no piece answers is
     a no-op, so a row can never aim a motion at nothing. */
  'motion.nodeTarget': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const block = element ? doc.blocks.find((entry) => entry.id === element.id) : undefined
      return block?.motionSpec?.target ?? block?.id ?? ''
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) => {
      if (!element || typeof value !== 'string') return doc
      const target = value.trim()
      if (target && !doc.blocks.some((entry) => entry.id === target)) return doc
      try {
        return setBlockMotionSpec(doc, element.id, { target })
      } catch {
        return doc
      }
    },
  } satisfies SurfaceBinding<CoverDoc>,
  /* P2: the reference image laid over the face while composing — one guide per document, never part of the face. Only
     an id the bundle ships (or none) is stored, so the row cannot name an asset that resolves to nothing. */
  'authoring.referenceOverlay': {
    document: 'cover',
    read: (doc: CoverDoc) => doc.reference ?? '',
    write: (doc: CoverDoc, value: CapabilityValue) =>
      typeof value === 'string' && (value === '' || COVER_IMAGE_IDS.includes(value))
        ? setCoverReference(doc, value)
        : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P2: whether the editor may pick several pieces at once — one setting on the document, not one on every piece.
     Absent is on, so a document written before the row keeps the studio's single-piece default and asks for it. */
  'authoring.multiSelect': {
    document: 'cover',
    read: (doc: CoverDoc) => doc.multiSelect !== false,
    write: (doc: CoverDoc, value: CapabilityValue) =>
      typeof value === 'boolean' ? setCoverMultiSelect(doc, value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P4: the critique the editor last ran on this face — a document of findings, absent until a pass runs. */
  'authoring.critique': {
    document: 'cover',
    read: (doc: CoverDoc) => doc.critique ?? EMPTY_CRITIQUE,
    write: (doc: CoverDoc, value: CapabilityValue) => (isCoverCritique(value) ? setCoverCritique(doc, value) : doc),
  } satisfies SurfaceBinding<CoverDoc>,
  /* P4: the contrast ratio the selected piece's words must reach — its own floor, not the face's, so a display number
     can be held to the 3:1 large-text rule while a caption keeps 4.5:1. */
  'a11y.contrast': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'contrast')
      return isCoverContrast(own) ? own : CONTRAST_FLOOR
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'number' ? writeElementProp(doc, element, 'contrast', value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
  /* P3: the plugin block the selected piece hosts. A plugin block is an opaque host slot, so the face paints the
     piece's own paint as the fallback; the slot is written through the editor, which refuses an unregistered block. */
  'plugins.block': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'plugin')
      return isCoverPluginBlock(own) ? own : NO_PLUGIN_BLOCK
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) => {
      if (!element) return doc
      try {
        return isCoverPluginBlock(value) ? setBlockPlugin(doc, element.id, value) : doc
      } catch {
        return doc
      }
    },
  } satisfies SurfaceBinding<CoverDoc>,
  /* P8: what the selected piece shows while its live source has no reading. */
  'data.fallbacks': {
    scope: 'element',
    document: 'cover',
    read: (doc: CoverDoc, element) => {
      const own = elementProp(doc, element, 'fallback')
      return typeof own === 'string' ? own : ''
    },
    write: (doc: CoverDoc, value: CapabilityValue, element) =>
      typeof value === 'string' ? writeElementProp(doc, element, 'fallback', value) : doc,
  } satisfies SurfaceBinding<CoverDoc>,
}

export const SURFACE_BINDINGS: Record<BindingSurface, Record<string, SurfaceBinding<any>>> = {
  cover: COVER_BINDINGS,
  main: MAIN_BINDINGS,
}

/** The main table under its old name, for call sites that predate the split. */
export const BINDINGS = SURFACE_BINDINGS.main

export function binder(surface: BindingSurface, id: string): SurfaceBinding<any> | undefined {
  return SURFACE_BINDINGS[surface][id]
}

/**
 * Rows that can exist on both screens but are not bound yet, and why. A reason is a design statement with a
 * trigger, not a TODO: the gate refuses one on a bound row and counts the open rows so a reason can never
 * quietly become a substitute for a binding.
 */
export const AWAITING_REASONS: Readonly<Record<string, string>> = {
  'composition.layers':
    "main is an editorial page by decision 1 (30 November): its sections are authored, not stacked. The cover's Layers tab is the binding to land first; this one waits for a main canvas.",
  'composition.position':
    'free placement is a canvas idea and main has no element model; the cover places by cell. Unblocks when main composes.',
  'composition.size':
    'a piece is sized in whole cells and main has no elements to size; the cover\'s resize handle is the binding to land with placement.',
  'composition.rotation':
    'the cover snaps every piece to the 6 x 6 grid, so there is no rotation to apply, and main has no elements. Needs a free-placed piece first.',
  'composition.opacity':
    'the cover stores a piece alpha (block.opacity) but nothing inspects it, and main has no elements. Lands with the Layers inspector.',
  'composition.blend':
    'no painter carries a blend mode on either screen; it needs a paint field before it can have a control.',
  'composition.mask':
    'no mask painter on either screen: the cover clips by corner radius only, and main clips by its sections.',
  'composition.z':
    "the cover's z is document order and is edited by reordering in Layers; main has no stack. Bind it with that panel rather than as a number.",
  'composition.anchors':
    'pieces are grid-snapped cells, so there is no free anchor to set, and main\'s sections are authored.',
  'composition.groups':
    'the cover has no group block (the holders are still a build-order stage), and main has no elements to group.',
  'composition.recipes':
    "editions are main's recipes and they are chosen rather than bound; a recipe picker is a main-surface control with its own document.",
  'composition.focalPoint':
    'hierarchy is authored per edition; a focal-point picker needs a composition model main does not have.',
  'composition.negativeSpace':
    'the same reason as focal point: an editorial page spaces itself, so there is nothing to pick between.',
  'composition.spacing':
    "the cover's gap is the grid's fixed 14 px and main's rhythm is its type scale; a spacing control needs a layout model neither has.",
  'composition.document':
    'surfaces.cover and surfaces.main already declare each screen\'s document; this row repeats that job and should be retired, not bound twice.',
  'composition.nodeId':
    "block ids are the cover's addressing scheme and already ride node.origin; main's sections have no ids to pick.",
}

/** Renderers with no implementation in `src/os`, and why. */
export const NOT_IMPLEMENTED: Record<string, string> = {
  'design.principles': 'principles live in docs, not src/os',
  'design.cover': "the cover's rules live in scripts and docs",
  'image.treat': 'layout/render.ts copies treatment into props; nothing applies it',
  'a11y.alt': 'every image is marked decorative with alt=""',
  'data.bind': 'widgets read sources directly; there is no binding layer',
  'perf.subscriptions': 'no subscription accounting in src/os',
}

/** The one pending reason that is not specific to a row. */
export const AWAITING_BINDING = 'the effect exists; no inspector reads or writes it yet'
