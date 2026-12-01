/**
 * The cover studio — the editor the brief in `docs/agents/cover-os.md` describes.
 *
 * This is step 1 of that brief's build order: the shell, not the full tool. A top bar with Back, a
 * Cover / Main switch and Play; a live preview of the cover at a little under half size, with the 36 px safe
 * margin drawn and every drag snapped to the 6 × 6 grid; a bottom sheet with b87's four tabs (Face, Layers,
 * Edit, +); and a bottom bar with Shuffle, Undo, Redo and Done. The Face tab wears Ink or Clay, and the `+`
 * tab offers a tile for every piece the block library adds — the brief's step-1 six first among them.
 *
 * The sheet is part of the layout, not a modal: it opens to 420 px and drops to a 70 px peek whenever a piece
 * is picked, so the face stays in view while it is edited. There is no shelf over the chrome and therefore
 * nothing to trap focus in — every control is reachable by Tab in reading order, and the preview's pieces are
 * focus stops that take the arrow keys.
 *
 * Every number here is a device pixel — the 420 px sheet, the 44 px targets, the 14 px labels — because the
 * shell hands the studio the box of the screen it is looking at and scales the studio as a whole. Only the
 * face inside the preview is a picture that scales on its own, so the chrome reads the same on a laptop and
 * on a phone.
 *
 * Every edit is one undo step (`cover/history.ts`); a drag records the document its gesture started from.
 * Writes go through the store to `lumen.cover.v1` and nothing else — `lumen.layout.v1` is not reachable from
 * here.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'

import { SurfaceSwitch } from '../components/SurfaceSwitch'
import type { TextArt } from '../contracts/documents'
import { TARGET_FLOOR_LIMITS, targetFloor } from '../a11yTargets'
import { FRAME_BUDGET_LIMITS, frameBudget } from '../perf/frameBudget'
import { EFFECT_LIMITS, effectBudget } from '../perf/effects'
import { TEXT_ART, TEXT_ART_NAMES } from '../typeArt'
import { BACKGROUND_MODE_NAMES, BACKGROUND_MODES } from '../schema/background'
import { browserDriver } from '../persist/documentStore'
import type { EditableSurface } from '../surfaceSwitch'
import { CoverFace } from './Face'
import { CoverLauncher } from './Launcher'
import { coverImageUrl, COVER_IMAGE_FALLBACK, COVER_IMAGE_IDS } from './assets'
import {
  addRule,
  bindBlock,
  linkBlock,
  moveBlock,
  nextRuleId,
  removeBlock,
  removeRule,
  resizeBlock,
  setBlockAct,
  setBlockMotion,
  setBlockPaint,
  setBlockProp,
  setBlockStyle,
  setCoverBg,
  setCoverBgFill,
  setCoverEffectBudget,
  setCoverFrameBudget,
  setCoverMultiSelect,
  setCoverReference,
  setCoverTargets,
  setCoverTheme,
  setCoverTextArt,
  setCoverCritique,
  setBlockPlugin,
  setDockSlot,
  setFullAt as setBlockFullAt,
  setBlockMotionSpec,
  setMotionSpeed,
} from './editor'
import { coverFindingSentence, critiqueCover, type CoverCritiqueFinding } from './critique'
import { COVER_PLUGIN_BLOCKS, isCoverPluginBlock, pluginBlockName, type CoverPluginBlock } from './pluginBlock'
import { initialFaceState, resolveFace, withHidden } from './actions'
import { evaluateRules, ruleSentence } from './rules'
import { FACE, TOUCH_FLOOR, blockRect, cellAt } from './geometry'
import { EMPTY_HISTORY, remember, redo, undo } from './history'
import { facePercent } from './render'
import { blockFields } from './library'
import { fullAtFor, sourceById, sourcesFor, type CoverSource } from './live'
import { addTile, shufflePaint, ADD_TILES } from './pieces'
import {
  COVER_ACT_EFFECTS,
  COVER_BG_FILL_KINDS,
  COVER_ACT_NAMES,
  COVER_ACT_TARGET,
  COVER_DEPTHS,
  COVER_FULL_AT_MAX,
  COVER_GESTURES,
  COVER_MOTION_DUR,
  COVER_MOTION_EASES,
  COVER_MOTION_SPEED,
  COVER_MOTION_TWEEN,
  COVER_MOTIONS,
  COVER_PAINT_KINDS,
  COVER_PAINT_LIMITS,
  COVER_RADIUS_MAX,
  COVER_RULE_OPS,
  COVER_RULE_SOURCES,
  writeCover,
  type CoverActEffect,
  type CoverActStep,
  type CoverBgFill,
  type CoverBlockDoc,
  type CoverDockKind,
  type CoverDockSlot,
  type CoverDepth,
  type CoverDoc,
  type CoverGesture,
  type CoverMotionEase,
  type CoverMotionId,
  type CoverMotionSpec,
  type CoverPaint,
  type CoverPaintKind,
  type CoverRule,
  type CoverRuleBody,
  type CoverRuleOp,
  type CoverRuleSource,
} from './storage'
import { useCoverLive } from './useLive'
import { COVER_COLOURS, coverCssVariables, coverRadius } from './tokens'
import { COVER_THEMES, COVER_THEME_IDS, coverTheme, coverThemeOn, type CoverThemeId } from './themes'
import type { CoverAppRef } from './apps'

export interface StudioProps {
  initial: CoverDoc
  save?: (doc: CoverDoc) => { ok: boolean; errors: string[] }
  /** The apps a piece may link to and the dock may open; absent leaves both inert. */
  apps?: readonly CoverAppRef[]
  onOpenApp?: (id: string) => void
  /** Done, or Back: the way out to the cover. Absent hides both (the gate's static render). */
  onDone?: () => void
  /** The other side of the Cover / Main switch. Absent leaves Main inert, as the static render needs. */
  onSurface?: (next: EditableSurface) => void
}

const saveCover = (doc: CoverDoc) => writeCover(browserDriver(), doc)

/** The chrome's own heights, in device px: top bar, bottom bar, and the sheet's two positions. */
const TOP = 64
const BOTTOM = 72
const SHEET_OPEN = 420
const SHEET_PEEK = 70

/** The grab strip. 24 px is the smallest target WCAG 2.2 allows, and it closes the peek exactly. */
const GRAB = 24

/** b87's sheet takes at most 52 % of the window, so a short screen keeps the face in view. */
const SHEET_SHARE = 0.52

/** Breathing room around the preview, in device px. */
const PREVIEW_GUTTER = 12

/** Below this width the `+` grid is three tiles across (b87's ~111 px), above it four. */
const NARROW_TILES = 640

/** The four tabs b87's sheet carries. */
const TABS = [
  { id: 'face', label: 'Face' },
  { id: 'layers', label: 'Layers' },
  { id: 'edit', label: 'Edit' },
] as const

type TabId = (typeof TABS)[number]['id'] | 'add'

/** The tab order of the sheet, `+` last: the order a click gives and the arrow keys walk. */
const TAB_ORDER: readonly TabId[] = [...TABS.map((entry) => entry.id), 'add']

/** The three gestures, and the six motions, as the sheet labels them. */
const GESTURE_NAMES: Readonly<Record<CoverGesture, string>> = { tap: 'Tap', hold: 'Hold', swipe: 'Swipe' }
const MOTION_NAMES: Readonly<Record<CoverMotionId, string>> = {
  still: 'Still',
  fade: 'Fade',
  breathe: 'Breathe',
  tick: 'Tick',
  follow: 'Follow',
  morph: 'Morph',
}

interface Gesture {
  mode: 'move' | 'resize'
  id: string
  /** The document the gesture started from, so a drag is one offset and one undo step. */
  base: CoverDoc
  start: { col: number; row: number }
  dirty: boolean
}

/** One arrow key's cell step; the same table moves a piece and resizes it from its handle. */
const NUDGE: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

export function Studio({ initial, save = saveCover, apps = [], onOpenApp, onDone, onSurface }: StudioProps) {
  const [doc, setDoc] = useState(initial)
  // The preview is live, so a bound piece moves while it is being edited.
  const { live, input } = useCoverLive(doc)
  /* The preview paints the face the launcher would paint: a rule's hiding is applied here too, so an
     author sees the sentence bite while they write it instead of finding out after Done. */
  const ruleResult = evaluateRules(doc.rules, doc.blocks.map((block) => block.id), input)
  const shown = resolveFace(doc, withHidden(initialFaceState(doc), ruleResult.hidden))
  const [selected, setSelected] = useState<string | null>(null)
  /* The pieces Shift added to the selection: the primary above stays the one Edit names and the handle resizes. */
  const [group, setGroup] = useState<readonly string[]>([])
  const [tab, setTab] = useState<TabId>('add')
  const [sheet, setSheet] = useState<'open' | 'peek'>('open')
  const [playing, setPlaying] = useState(false)
  const [status, setStatus] = useState('Ready')
  const [history, setHistory] = useState(EMPTY_HISTORY)
  const gesture = useRef<Gesture | null>(null)
  const preview = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ width: number; height: number }>({ width: FACE.width, height: FACE.height })
  /** One id pair for the tablist and its panel; the tabs are the only thing in here that is labelled by it. */
  const panelId = useId()

  const selectedBlock = doc.blocks.find((block) => block.id === selected) ?? null

  const commit = useCallback(
    (next: CoverDoc, note = '', verb = 'Saved') => {
      const result = save(next)
      setStatus(result.ok ? `${verb} · ${next.blocks.length} blocks${note}` : `Refused: ${result.errors[0] ?? 'invalid cover document'}`)
    },
    [save],
  )

  /** One step through the history, either way; a selection the restored document lost goes with it. */
  const step = useCallback(
    (direction: 'back' | 'forward') => {
      const result = direction === 'back' ? undo(history, doc) : redo(history, doc)
      if (!result) return
      setHistory(result.history)
      setDoc(result.doc)
      setSelected((id) => (id && result.doc.blocks.some((block) => block.id === id) ? id : null))
      commit(result.doc, '', direction === 'back' ? 'Undone' : 'Redone')
    },
    [history, doc, commit],
  )

  /**
   * A piece was picked, on the face or in Layers: select it, name it in Edit and drop the sheet to a peek so
   * the whole face is in view — b87's move, and the reason the grab exists.
   */
  const pick = useCallback((id: string | null) => {
    setSelected(id)
    setGroup([])
    if (!id) return
    setTab('edit')
    setSheet('peek')
  }, [])

  /* Shift adds a piece when the document allows several, and takes it out again; a plain pick replaces the group.
     A stale id in the group cannot match a piece, so undo needs no second filter. */
  const pickOrAdd = useCallback(
    (id: string, additive = false) => {
      if (!additive || doc.multiSelect === false) {
        pick(id)
        return
      }
      setGroup((ids) => (ids.includes(id) ? ids.filter((entry) => entry !== id) : [...ids, id]))
    },
    [doc.multiSelect, pick],
  )

  /** The sheet's tabs are a tablist: the arrows walk them, Home and End jump, and the panel follows. */
  const onTabKey = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    const at = TAB_ORDER.indexOf(tab)
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    const next =
      event.key === 'Home'
        ? TAB_ORDER[0]
        : event.key === 'End'
          ? TAB_ORDER[TAB_ORDER.length - 1]
          : step
            ? TAB_ORDER[(at + step + TAB_ORDER.length) % TAB_ORDER.length]
            : null
    if (!next) return
    event.preventDefault()
    setTab(next)
    setSheet('open')
    tabsRef.current?.querySelector<HTMLElement>(`[data-cover-tab="${next}"]`)?.focus()
  }

  /** The editor's first stop: past the twelve pieces and into the sheet's tabs. */
  const skipToSheet = () => tabsRef.current?.querySelector<HTMLElement>('[role="tab"][tabindex="0"]')?.focus()

  const remove = () => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = removeBlock(doc, selectedBlock.id)
    setDoc(next)
    setSelected(null)
    setGroup((ids) => ids.filter((id) => id !== selectedBlock.id))
    commit(next)
  }

  const link = (app: string) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = linkBlock(doc, selectedBlock.id, app || null)
    setDoc(next)
    commit(next)
  }

  /** Shows: point the selected piece at a live source, or back to its fixed paint. */
  const bind = (source: string) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = bindBlock(doc, selectedBlock.id, source ? (source as CoverSource['id']) : null)
    setDoc(next)
    commit(next)
  }

  /** A piece's own prop, from the Edit tab's field list; the editor clamps it to the type's range. */
  const prop = (key: string, value: string | number | boolean) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = setBlockProp(doc, selectedBlock.id, key, value)
    setDoc(next)
    commit(next)
  }

  /** Paint: a fill or a depth on the selected piece; the editor refuses one the face cannot paint. */
  const paint = (patch: Partial<CoverPaint>) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = setBlockPaint(doc, selectedBlock.id, patch)
    setDoc(next)
    commit(next)
  }

  /** More: the selected piece's own corner and alpha; the editor refuses values the face cannot paint. */
  const style = (patch: Partial<Pick<CoverBlockDoc, 'radius' | 'opacity'>>) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = setBlockStyle(doc, selectedBlock.id, patch)
    setDoc(next)
    commit(next)
  }

  /** Face: dress the face in a theme, which writes its palette and the face's own colour together. */
  const pickTheme = (id: CoverThemeId) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverTheme(doc, id)
    setDoc(next)
    commit(next, ' · theme')
  }

  /** The face's background on its own, with the palette left where it is. */
  const pickBg = (colour: string) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverBg(doc, colour)
    setDoc(next)
    commit(next, ' · background')
  }

  /** The fill over that colour: one tap from Noise to Gradient keeps the colour and every piece. */
  const pickFill = (fill: CoverBgFill | null) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverBgFill(doc, fill)
    setDoc(next)
    commit(next, ' · fill')
  }

  /** One dock slot: an app or a toggle, and whether the toggle is pressed. */
  const pickDock = (index: number, patch: { kind?: CoverDockKind; on?: boolean }) => {
    setHistory((stack) => remember(stack, doc))
    const next = setDockSlot(doc, index, patch)
    setDoc(next)
    commit(next, ' · dock')
  }

  /** A gesture on the selected piece: the effect the Do rows wrote, or nothing at all. */
  const act = (gesture: CoverGesture, step: CoverActStep | null) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = setBlockAct(doc, selectedBlock.id, gesture, step)
    setDoc(next)
    commit(next, step ? ` · ${gesture}` : '')
  }

  /** Motion: the selected piece's own move; one speed slider on the Face tab runs them all. */
  const motion = (id: CoverMotionId) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = setBlockMotion(doc, selectedBlock.id, id)
    setDoc(next)
    commit(next, ' · motion')
  }

  /** How that move runs: its tween, its start, and the piece it moves. A value the face cannot run is refused. */
  const motionTiming = (patch: Partial<CoverMotionSpec>) => {
    if (!selectedBlock) return
    try {
      const next = setBlockMotionSpec(doc, selectedBlock.id, patch)
      setHistory((stack) => remember(stack, doc))
      setDoc(next)
      commit(next, ' · motion timing')
    } catch {
      /* Refused: the control keeps showing what the piece actually paints. */
    }
  }

  /** A rule the Face tab composed: the sheet numbers it, and the editor refuses one that cannot run. */
  const writeRule = (body: CoverRuleBody) => {
    setHistory((stack) => remember(stack, doc))
    const next = addRule(doc, { id: nextRuleId(doc), ...body })
    setDoc(next)
    commit(next, ' · rule')
  }

  const dropRule = (id: string) => {
    setHistory((stack) => remember(stack, doc))
    const next = removeRule(doc, id)
    setDoc(next)
    commit(next, '')
  }

  /** The one speed every motion runs at; the editor clamps it to the slider's range. */
  const speed = (value: number) => {
    setHistory((stack) => remember(stack, doc))
    const next = setMotionSpeed(doc, value)
    setDoc(next)
    commit(next, ' · speed')
  }

  /** P9: the budget the face measures its own frames against. */
  const pickFrameBudget = (value: number) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverFrameBudget(doc, value)
    setDoc(next)
    commit(next, ' · frame budget')
  }

  /** P9: the cap on the effects the face runs at once. */
  const pickEffectBudget = (value: number) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverEffectBudget(doc, value)
    setDoc(next)
    commit(next, ' · effect budget')
  }

  /** P9: the floor the face audits its own controls against. */
  const pickTargets = (value: number) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverTargets(doc, value)
    setDoc(next)
    commit(next, ' · tap floor')
  }

  /** P8: the art the face's words wear; Fill is the ink they always had. */
  const pickTypeArt = (art: TextArt) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverTextArt(doc, art)
    setDoc(next)
    commit(next, ' · type art')
  }

  /** P2: the reference image over the face — one guide per document, as a shipped id or none. */
  const pickReference = (id: string) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverReference(doc, id)
    setDoc(next)
    commit(next, ' · reference')
  }

  /** P2: one editor setting per document — whether Shift may pick several pieces at once. */
  const pickMultiSelect = (on: boolean) => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverMultiSelect(doc, on)
    setDoc(next)
    if (!on) setGroup([])
    commit(next, ' · multi-select')
  }

  /** P4: run the critique pass over the face and store the findings document the `authoring.critique` row reads. */
  const critique = () => {
    setHistory((stack) => remember(stack, doc))
    const next = setCoverCritique(doc, critiqueCover(doc))
    setDoc(next)
    commit(next, ' · critique')
  }

  /** P3: the plugin block the selected piece hosts; None clears the slot and the face keeps its own paint. */
  const pickPlugin = (value: CoverPluginBlock | null) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    try {
      const next = setBlockPlugin(doc, selectedBlock.id, value)
      setDoc(next)
      commit(next, value ? ` · ${pluginBlockName(value)}` : ' · plugin block cleared')
    } catch {
      commit(doc, ' · plugin block refused')
    }
  }

  /** Full at: the reading that counts as 100 % for a bar or a dial; the editor clamps it. */
  const fullAt = (value: number) => {
    if (!selectedBlock) return
    setHistory((stack) => remember(stack, doc))
    const next = setBlockFullAt(doc, selectedBlock.id, value)
    setDoc(next)
    commit(next)
  }

  /** `+`: the picked library piece in the first clear slot, selected so Edit can name it. */
  const addPiece = (piece: string) => {
    const { doc: next, id, clear } = addTile(doc, piece)
    setHistory((stack) => remember(stack, doc))
    setDoc(next)
    pick(id)
    commit(next, clear ? '' : ' · no clear cell')
  }

  /** Shuffle: the same pieces in the same cells, the theme's paint values permuted. */
  const shuffle = () => {
    const next = shufflePaint(doc)
    setHistory((stack) => remember(stack, doc))
    setDoc(next)
    commit(next, ' · shuffled')
  }

  /** The cell nearest the pointer, in face px rather than the preview's scaled ones. */
  const cellUnder = (event: ReactPointerEvent<HTMLElement>) => {
    const rect = preview.current?.getBoundingClientRect()
    if (!rect?.width) return null
    return cellAt(((event.clientX - rect.left) / rect.width) * FACE.width, ((event.clientY - rect.top) / rect.height) * FACE.height)
  }

  const onPointerDown = (block: CoverBlockDoc, mode: Gesture['mode']) => (event: ReactPointerEvent<HTMLElement>) => {
    const start = cellUnder(event)
    if (!start) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    pick(block.id)
    gesture.current = { mode, id: block.id, base: doc, start, dirty: false }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const active = gesture.current
    const target = active && cellUnder(event)
    if (!active || !target) return
    const dCol = target.col - active.start.col
    const dRow = target.row - active.start.row
    const next = active.mode === 'move' ? moveBlock(active.base, active.id, dCol, dRow) : resizeBlock(active.base, active.id, dCol, dRow)
    const before = active.base.blocks.find((block) => block.id === active.id)
    const after = next.blocks.find((block) => block.id === active.id)
    if (!before || !after) return
    if (before.col === after.col && before.row === after.row && before.w === after.w && before.h === after.h) return
    active.dirty = true
    setDoc(next)
  }

  const onPointerUp = () => {
    const active = gesture.current
    gesture.current = null
    if (!active?.dirty) return
    // The gesture's own starting document is the step, so a drag across six cells is one undo.
    setHistory((stack) => remember(stack, active.base))
    commit(doc)
  }

  /** One arrow key nudges a piece; Shift with it resizes — the keyboard's one way to do both. */
  const onKeyDown = (block: CoverBlockDoc) => (event: ReactKeyboardEvent<HTMLElement>) => {
    const delta = NUDGE[event.key]
    if (!delta) return
    event.preventDefault()
    setHistory((stack) => remember(stack, doc))
    const next = event.shiftKey ? resizeBlock(doc, block.id, delta[0], delta[1]) : moveBlock(doc, block.id, delta[0], delta[1])
    setDoc(next)
    commit(next)
  }

  // Ctrl/Cmd+Z steps back, Shift with it (or Ctrl+Y) steps forward, Play leaves with Escape. A text field
  // keeps its own history; the sheet is never modal, so nothing else is intercepted.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && playing) {
        event.preventDefault()
        event.stopPropagation()
        setPlaying(false)
        return
      }
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      const back = key === 'z' && !event.shiftKey
      const forward = (key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey)
      if (!back && !forward) return
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      event.preventDefault()
      step(back ? 'back' : 'forward')
    }
    window.addEventListener('keydown', onKey, playing)
    return () => window.removeEventListener('keydown', onKey, playing)
  }, [step, playing])

  // The chrome is device px, so it needs the box the shell handed it: the sheet takes a share of that
  // height, the two bars are fixed, and the preview is what is left at the face's own aspect.
  useLayoutEffect(() => {
    const el = surface.current
    if (!el) return
    const measure = () => setBox({ width: el.offsetWidth, height: el.offsetHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const sheetOpen = Math.max(SHEET_PEEK, Math.min(SHEET_OPEN, Math.round(box.height * SHEET_SHARE)))
  const sheetHeight = sheet === 'open' ? sheetOpen : SHEET_PEEK
  // The handle sits on the selected piece's bottom-right corner, in the preview's own percentages.
  const handleAt = selectedBlock
    ? facePercent(blockRect(selectedBlock.col, selectedBlock.row, selectedBlock.w, selectedBlock.h))
    : null
  /* P2: the reference guide over the whole face while composing; the launcher never draws it. */
  const referenceImage = coverImageUrl(doc.reference)
  const stageHeight = Math.max(0, box.height - TOP - BOTTOM - sheetHeight)
  const fit = Math.max(
    0,
    Math.min((box.width - PREVIEW_GUTTER * 2) / FACE.width, (stageHeight - PREVIEW_GUTTER * 2) / FACE.height),
  )
  // The face's 78 px corners reach x 39.8 at the controls' 10 px line, so the bars keep 40 px — until the
  // screen is a phone's width, where the device's own corners are narrower than the mock's.
  const gutter = Math.max(16, Math.min(40, Math.round(box.width * 0.042)))

  const frame = { ...root, ...coverCssVariables() } as CSSProperties

  if (playing) {
    // Play is the face alone, so it is the one picture in the studio: fitted to the box, at the
    // cover's own aspect, and still live — its linked pieces open their apps from here.
    const playFit = Math.min(box.width / FACE.width, box.height / FACE.height)
    return (
      <div ref={surface} data-cover-studio="" data-cover-playing="" role="main" style={frame}>
        <div style={stage}>
          <div
            style={{
              position: 'relative',
              width: Math.round(FACE.width * playFit),
              height: Math.round(FACE.height * playFit),
            }}
          >
            <div style={{ ...scaled, transform: `scale(${playFit})`, pointerEvents: 'auto' }}>
              <CoverLauncher doc={doc} apps={apps} onOpenApp={onOpenApp} onEdit={() => setPlaying(false)} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div ref={surface} data-cover-studio="" role="main" style={frame}>
      {/* One screen, so the only skip is past the preview's twelve pieces and into the sheet. */}
      <button type="button" className="cover-skip" onClick={skipToSheet}>
        Skip to the sheet
      </button>
      <h1 className="cover-sr-only">Edit the cover</h1>
      <div data-cover-topbar="" style={{ ...topbar, padding: `0 ${gutter}px` }}>
        {onDone && (
          <button type="button" data-cover-back="" onClick={onDone} style={ghost}>
            Back
          </button>
        )}
        <SurfaceSwitch
          surface="cover"
          onSwitch={onSurface}
          skin={{ box: switchBox, on: switchOn, offLive: switchOffLive, off: switchOff }}
        />
        <button type="button" data-cover-play="" onClick={() => setPlaying(true)} style={play}>
          <span aria-hidden style={playDot} />
          Play
        </button>
      </div>

      <div style={stage}>
        <div
          ref={preview}
          data-cover-preview=""
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) pick(null)
          }}
          style={{
            ...previewBox,
            width: Math.round(FACE.width * fit),
            height: Math.round(FACE.height * fit),
            borderRadius: FACE.cornerRadius * fit,
          }}
        >
          <div aria-hidden style={{ ...scaled, transform: `scale(${fit})` }}>
            <CoverFace doc={shown} live={live} />
          </div>
          {referenceImage ? (
            <img
              data-cover-reference=""
              src={referenceImage}
              alt=""
              draggable={false}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                borderRadius: FACE.cornerRadius * fit,
                opacity: 0.35,
                pointerEvents: 'none',
              }}
            />
          ) : null}
          <span data-cover-safe="" aria-hidden style={{ ...safeLine, inset: 36 * fit }} />
          <p className="cover-sr-only">{`${doc.blocks.length} pieces on the 6 by 6 grid.`}</p>
          {doc.blocks.map((block) => {
            const rect = facePercent(blockRect(block.col, block.row, block.w, block.h))
            const isSelected = block.id === selected || group.includes(block.id)
            return (
              <div
                key={block.id}
                data-cover-hit={block.id}
                role="button"
                tabIndex={0}
                aria-label={`Piece ${block.id}, ${block.type}, cell ${block.col},${block.row}, ${block.w} by ${block.h} cells. Drag or use the arrow keys to move it; Shift with the arrows to resize it.`}
                aria-pressed={isSelected}
                onFocus={() => setSelected(block.id)}
                onPointerDown={(event) => {
                  if (event.shiftKey) {
                    event.preventDefault()
                    event.stopPropagation()
                    pickOrAdd(block.id, true)
                    return
                  }
                  onPointerDown(block, 'move')(event)
                }}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onKeyDown={onKeyDown(block)}
                style={{
                  position: 'absolute',
                  left: `${rect.x}%`,
                  top: `${rect.y}%`,
                  width: `${rect.w}%`,
                  height: `${rect.h}%`,
                  pointerEvents: 'auto',
                  touchAction: 'none',
                  cursor: 'grab',
                  borderRadius: 2,
                  outline: isSelected ? `2px solid ${COVER_COLOURS.orange}` : '1px solid transparent',
                  outlineOffset: '-1px',
                }}
              />
            )
          })}
          {/* The handle is the pointer's affordance and a sibling of the piece's hit rect, so nothing
              focusable sits inside another control; it is aria-hidden because Shift with the arrow
              keys resizes from the piece itself. */}
          {selectedBlock && handleAt && (
            <span
              data-cover-handle={selectedBlock.id}
              aria-hidden
              onPointerDown={onPointerDown(selectedBlock, 'resize')}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{ ...handle, left: `${handleAt.x + handleAt.w}%`, top: `${handleAt.y + handleAt.h}%` }}
            />
          )}
        </div>
      </div>

      <section
        id={`${panelId}-sheet`}
        data-cover-sheet={sheet}
        data-cover-sheet-tab={tab}
        aria-label="Editor panels"
        style={{ ...sheetBox, height: sheetHeight }}
      >
        <div style={grabRow}>
          <button
            type="button"
            data-cover-grab=""
            aria-label={sheet === 'open' ? 'Collapse the sheet to a peek' : 'Open the sheet'}
            aria-expanded={sheet === 'open'}
            aria-controls={`${panelId}-sheet`}
            onClick={() => setSheet(sheet === 'open' ? 'peek' : 'open')}
            style={grabHit}
          >
            <span aria-hidden style={grabBar} />
          </button>
          {/* The save line lives in the grab strip: the peek is 70 px and the sheet clips whatever
              follows the tabs, so the one piece of feedback has to sit in the part that never moves. */}
          <span data-cover-status={status} role="status" aria-live="polite" aria-atomic="true" title={status} style={statusLine}>
            {status}
          </span>
        </div>
        <div ref={tabsRef} role="tablist" aria-label="Editor tabs" style={tabRow}>
          {TABS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              id={`${panelId}-tab-${entry.id}`}
              data-cover-tab={entry.id}
              aria-selected={tab === entry.id}
              aria-controls={panelId}
              tabIndex={tab === entry.id ? 0 : -1}
              onKeyDown={onTabKey}
              onClick={() => {
                setTab(entry.id)
                setSheet('open')
              }}
              style={tab === entry.id ? tabOn : tabBase}
            >
              {entry.label}
            </button>
          ))}
          <button
            type="button"
            role="tab"
            id={`${panelId}-tab-add`}
            data-cover-tab="add"
            data-cover-add=""
            aria-label="+ Add a piece"
            aria-selected={tab === 'add'}
            aria-controls={panelId}
            tabIndex={tab === 'add' ? 0 : -1}
            onKeyDown={onTabKey}
            onClick={() => {
              setTab('add')
              setSheet('open')
            }}
            style={tab === 'add' ? plusOn : plusOff}
          >
            +
          </button>
        </div>

        <div data-cover-sheet-body="" id={panelId} role="tabpanel" aria-labelledby={`${panelId}-tab-${tab}`} style={sheetBody}>
          {tab === 'face' && (
            <FacePanel
              bg={doc.bg}
              fill={doc.bgFill ?? null}
              dock={doc.dock}
              pieces={doc.blocks.length}
              theme={doc.theme ?? 'ink'}
              typeArt={doc.textArt ?? 'fill'}
              onTypeArt={pickTypeArt}
              reference={doc.reference ?? ''}
              onReference={pickReference}
              multiSelect={doc.multiSelect !== false}
              onMultiSelect={pickMultiSelect}
              critique={
                doc.critique
                  ? `${doc.critique.findings.length} finding${doc.critique.findings.length === 1 ? '' : 's'} · ${doc.critique.checked} checked`
                  : 'Not run'
              }
              findings={doc.critique?.findings ?? []}
              onCritique={critique}
              targets={targetFloor(doc.targets)}
              onTargets={pickTargets}
              budget={frameBudget(doc.frameBudget)}
              onBudget={pickFrameBudget}
              effects={effectBudget(doc.effects)}
              onEffects={pickEffectBudget}
              onTheme={pickTheme}
              onBg={pickBg}
              onFill={pickFill}
              onDock={pickDock}
              rules={doc.rules ?? []}
              ruleTargets={doc.blocks.map((block) => block.id)}
              problems={ruleResult.problems}
              speed={doc.motionSpeed ?? COVER_MOTION_SPEED.default}
              onSpeed={speed}
              onRule={writeRule}
              onDropRule={dropRule}
            />
          )}
          {tab === 'layers' && (
            <LayersPanel
              doc={doc}
              selected={selected}
              group={group}
              onPick={pickOrAdd}
            />
          )}
          {tab === 'edit' && (
            <EditPanel
              block={selectedBlock}
              apps={apps}
              sources={selectedBlock ? sourcesFor(selectedBlock.type) : []}
              reading={selectedBlock ? live[selectedBlock.id]?.text ?? null : null}
              onLink={link}
              onBind={bind}
              onFullAt={fullAt}
              onProp={prop}
              onPlugin={pickPlugin}
              onPaint={paint}
              onStyle={style}
              onAct={act}
              onMotion={motion}
              onTiming={motionTiming}
              pieces={doc.blocks.map((block) => block.id)}
              defaultRadius={coverTheme(doc.theme).radius}
              onRemove={remove}
              onPickPiece={() => setTab('add')}
            />
          )}
          {tab === 'add' && <AddPanel onAdd={addPiece} columns={box.width < NARROW_TILES ? 3 : 4} />}
        </div>
      </section>

      <div
        data-cover-bottombar=""
        style={{
          ...bottombar,
          padding: `0 ${gutter}px`,
          /* Done is the one primary action, so it gets the wider column the other three share. */
          gridTemplateColumns: onDone ? 'repeat(3, minmax(0, 1fr)) minmax(0, 1.3fr)' : 'repeat(3, minmax(0, 1fr))',
        }}
      >
        <button type="button" data-cover-shuffle="" onClick={shuffle} style={barBase}>
          Shuffle
        </button>
        <button
          type="button"
          data-cover-undo=""
          onClick={() => step('back')}
          disabled={!history.past.length}
          style={history.past.length ? barBase : { ...barBase, opacity: 0.35, cursor: 'default' }}
        >
          Undo
        </button>
        <button
          type="button"
          data-cover-redo=""
          onClick={() => step('forward')}
          disabled={!history.future.length}
          style={history.future.length ? barBase : { ...barBase, opacity: 0.35, cursor: 'default' }}
        >
          Redo
        </button>
        {onDone && (
          <button type="button" data-cover-done="" onClick={onDone} style={doneButton}>
                      Done
        </button>
      )}
      </div>
    </div>
  )
}

/**
 * Face: the theme the face wears, and the face's own numbers. A theme is a palette and a surface — Ink's face
 * is dark and its pieces are flat, Clay's is soft light grey and its pieces are raised — and the editor's own
 * chrome stays dark either way.
 */
export function FacePanel({
  bg,
  fill,
  dock,
  pieces,
  theme,
  typeArt,
  onTypeArt,
  reference,
  onReference,
  multiSelect,
  onMultiSelect,
  critique = 'Not run',
  findings = [],
  onCritique,
  targets,
  onTargets,
  budget,
  onBudget,
  effects,
  onEffects,
  onTheme,
  onBg,
  onFill,
  onDock,
  rules,
  ruleTargets,
  problems,
  speed,
  onSpeed,
  onRule,
  onDropRule,
}: {
  bg: string
  /** The fill over that colour, or null for the flat colour. */
  fill: CoverBgFill | null
  /** The dock row the face draws, so a slot can be made a toggle and pressed. */
  dock: readonly CoverDockSlot[]
  pieces: number
  theme: CoverThemeId
  /** P8: the art the face's own words wear; `fill` is the ink they always had. */
  typeArt: TextArt
  onTypeArt: (art: TextArt) => void
  /** P2: the reference image over the face while composing; '' is none. */
  reference: string
  onReference: (id: string) => void
  /** P2: whether Shift may pick several pieces at once; one setting for the whole face. */
  multiSelect: boolean
  onMultiSelect: (on: boolean) => void
  /** P4: what the last critique found; `Not run` until the pass runs on this face. */
  critique?: string
  /** P4: the stored findings themselves — the piece that missed and by how much — listed under the row. */
  findings?: readonly CoverCritiqueFinding[]
  onCritique?: () => void
  /** P9: the floor the face audits its own controls against, in px. */
  targets: number
  onTargets: (value: number) => void
  /** P9: the frame budget the face measures its own drawing against, in ms. */
  budget: number
  onBudget: (value: number) => void
  /** P9: how many effects the face may run at once. */
  effects: number
  onEffects: (value: number) => void
  onTheme: (id: CoverThemeId) => void
  /** Paints the face's background without moving the palette. */
  onBg: (bg: string) => void
  /** Paints the fill over that colour; null is Solid, which keeps the colour and every piece. */
  onFill: (fill: CoverBgFill | null) => void
  /** Dresses one dock slot: what it opens, and for a toggle whether it is pressed. */
  onDock: (index: number, patch: { kind?: CoverDockKind; on?: boolean }) => void
  rules: readonly CoverRule[]
  /** The pieces a rule may name: every piece on the face, in document order. */
  ruleTargets: readonly string[]
  /** Rules that name a piece the face no longer holds, said rather than dropped. */
  problems: readonly string[]
  speed: number
  onSpeed: (value: number) => void
  onRule: (rule: CoverRuleBody) => void
  onDropRule: (id: string) => void
}) {
  return (
    <>
      <h2 className="cover-sr-only">Face</h2>
      <div data-cover-themes="" style={rows}>
        {COVER_THEME_IDS.map((id) => {
          const entry = COVER_THEMES[id]
          /* The card previews the ink the face will paint, which the face's background resolves: Clay on an Ink
             background paints light paper, so its card shows that paper, not the charcoal it was authored with. */
          const ink = coverThemeOn(entry, bg)
          const active = id === theme
          /* The three dots are decorative, so the card says in words which ink it previews here. */
          const inkId = `cover-theme-${id}-ink`
          return (
            <button
              key={id}
              type="button"
              data-cover-theme={id}
              aria-pressed={active}
              aria-describedby={inkId}
              onClick={() => onTheme(id)}
              style={active ? { ...themeCard, borderColor: COVER_COLOURS.orange } : themeCard}
            >
              <div style={swatches} data-cover-theme-ink={`${ink.paper} ${ink.accent}`}>
                {[entry.face, ink.paper, ink.accent].map((colour) => (
                  <span key={colour} style={{ ...swatch, background: colour }} />
                ))}
              </div>
              <div style={themeText}>
                <b style={themeName}>{entry.name}</b>
                <span style={mutedText}>
                  {pieces} pieces · {active ? 'selected' : entry.depth === 'raised' ? 'raised surfaces' : 'flat surfaces'}
                </span>
              </div>
            </button>
          )
        })}
      </div>
      <div className="cover-sr-only" data-cover-theme-ink-notes="">
        {COVER_THEME_IDS.map((id) => {
          const ink = coverThemeOn(COVER_THEMES[id], bg)
          return (
            <p key={id} id={`cover-theme-${id}-ink`}>
              {`${COVER_THEMES[id].name} previews ${inkName(ink.paper)} and ${inkName(ink.accent)} ink on the ${backgroundName(bg)}.`}
            </p>
          )
        })}
      </div>
      <div style={rows}>
        <div data-cover-type-art="" style={rowLine}>
          <span style={rowLabel}>Type</span>
          <span style={bgChoices}>
            {TEXT_ART.map((art) => {
              const active = (typeArt ?? 'fill') === art
              return (
                <button
                  key={art}
                  type="button"
                  data-cover-type-art-option={art}
                  aria-pressed={active}
                  onClick={() => onTypeArt(art)}
                  style={active ? fillChipOn : fillChip}
                >
                  {TEXT_ART_NAMES[art]}
                </button>
              )
            })}
          </span>
        </div>
        {/* P2: one reference image over the face while composing; the launcher never draws it. */}
        <label style={{ ...rowLine, gap: 12 }}>
          <span style={rowLabel}>Reference</span>
          <select
            data-cover-reference-pick=""
            value={reference}
            onChange={(event) => onReference(event.target.value)}
            style={select}
          >
            <option value="">None</option>
            {COVER_IMAGE_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        {/* P4: the critique pass the `authoring.critique` row names, run on demand and kept as a findings document.
            The count is the summary; the findings below it are the readable part — the piece and how far it missed. */}
        <div data-cover-critique="" style={rows}>
          <div style={rowLine}>
            <span style={rowLabel}>Critique</span>
            <span style={rowValue}>{critique}</span>
            <button type="button" data-cover-critique-run="" onClick={() => onCritique?.()} style={sheetButton}>
              Run
            </button>
          </div>
          {findings.length ? (
            <ul data-cover-critique-findings="" style={findingList}>
              {findings.map((finding) => (
                <li key={finding.piece} data-cover-critique-finding={finding.piece} style={findingLine}>
                  <b style={findingPiece}>{finding.piece}</b>
                  <span style={findingDetail}>{coverFindingSentence(finding)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {/* P2: the one editor setting the face holds — whether Shift may pick several pieces at once. */}
        <label style={{ ...rowLine, gap: 12 }}>
          <span style={rowLabel}>Multi-select</span>
          <select
            data-cover-multi-select=""
            value={multiSelect ? 'on' : 'off'}
            onChange={(event) => onMultiSelect(event.target.value === 'on')}
            style={select}
          >
            <option value="on">On</option>
            <option value="off">Off</option>
          </select>
        </label>
        <div data-cover-bg-options="" style={bgRow}>
          <span style={rowLabel}>Background</span>
          <span style={bgChoices}>
            {COVER_THEME_IDS.map((id) => {
              const colour = COVER_THEMES[id].face
              const active = bg.toLowerCase() === colour.toLowerCase()
              const base = { ...bgOption, background: colour }
              return (
                <button
                  key={id}
                  type="button"
                  data-cover-bg-option={colour}
                  aria-pressed={active}
                  aria-label={`${COVER_THEMES[id].name} background`}
                  onClick={() => onBg(colour)}
                  style={active ? { ...base, borderColor: COVER_COLOURS.orange } : base}
                />
              )
            })}
            <span style={rowValue}>{bg}</span>
          </span>
        </div>
        <div data-cover-bg-fills="" style={fillRow}>
          <span style={rowLabel}>Fill</span>
          <span style={fillChips}>
            {FILL_KINDS.map((kind) => {
              const active = (fill?.kind ?? 'solid') === kind
              return (
                <button
                  key={kind}
                  type="button"
                  data-cover-bg-fill={kind}
                  aria-pressed={active}
                  onClick={() => onFill(kind === 'solid' ? null : { ...fill, kind })}
                  style={active ? fillChipOn : fillChip}
                >
                  {FILL_NAMES[kind]}
                </button>
              )
            })}
          </span>
        </div>
        {fill && (fill.kind === 'gradient' || fill.kind === 'mesh') && (
          <label style={rowLine}>
            <span style={rowLabel}>With</span>
            <select
              data-cover-bg-to=""
              value={fill.to ?? ''}
              onChange={(event) => onFill({ ...fill, to: event.target.value || undefined })}
              style={select}
            >
              {/* The lift is the face's own colour raised with the theme's ink, so a fill with nothing chosen stays
                  on the face's side of light and the words resolved for it keep reading. */}
              <option value="">Lift (theme ink)</option>
              {colourChoices(fill.to ?? '', PARTNER_COLOURS).map((colour) => (
                <option key={colour.value} value={colour.value}>
                  {colour.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {(fill?.kind === 'gradient' || fill?.kind === 'thermal') && (
          <label style={rowLine}>
            <span style={rowLabel}>Angle</span>
            <input
              data-cover-bg-angle=""
              type="number"
              inputMode="numeric"
              min={0}
              max={359}
              step={1}
              value={fill.angle ?? 135}
              onChange={(event) => onFill({ ...fill, angle: Number(event.target.value) })}
              style={select}
            />
          </label>
        )}
        {fill?.kind === 'noise' && (
          <label style={rowLine}>
            <span style={rowLabel}>Grain</span>
            <input
              data-cover-bg-grain=""
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={fill.grain ?? 40}
              onChange={(event) => onFill({ ...fill, grain: Number(event.target.value) })}
              style={select}
            />
          </label>
        )}
        {/* Motion comes after the kind's own numbers, so choosing Gradient keeps its Angle next to the chips. */}
        {fill && (
          <div style={fillMotionRow}>
            <span style={fillMotionHead}>
              <span style={rowLabel}>Motion</span>
              {fill.motion && fill.motion !== 'none' && (
                <span style={fillSpeedGroup}>
                  <span style={{ ...rowLabel, fontSize: 11, opacity: 0.7, whiteSpace: 'nowrap' }}>Speed</span>
                  <input
                    data-cover-bg-fill-speed=""
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    step={5}
                    aria-label="Fill speed"
                    value={fill.speed ?? 40}
                    onChange={(event) => onFill({ ...fill, speed: Number(event.target.value) })}
                    style={{ ...select, height: 32, width: 64, padding: '0 4px', textAlign: 'center' }}
                  />
                </span>
              )}
            </span>
            <span style={fillMotionChips}>
              {BACKGROUND_MODES.map((mode) => {
                const active = (fill.motion ?? 'none') === mode
                return (
                  <button
                    key={mode}
                    type="button"
                    data-cover-bg-fill-motion={mode}
                    aria-pressed={active}
                    onClick={() => onFill(mode === 'none' ? { ...fill, motion: undefined, speed: undefined } : { ...fill, motion: mode })}
                    style={active ? fillChipOn : fillChip}
                  >
                    {BACKGROUND_MODE_NAMES[mode]}
                  </button>
                )
              })}
            </span>
          </div>
        )}
        <div data-cover-dock-slots="" style={rows}>
          <div style={rowLine}>
            <span style={rowLabel}>Dock</span>
            <span style={rowValue}>{`${dock.length} slots`}</span>
          </div>
          {dock.map((slot, index) => (
            <div key={index} data-cover-dock-slot={index} style={rowLine}>
              <span style={rowLabel}>{slot.name}</span>
              <span style={bgChoices}>
                <button
                  type="button"
                  data-cover-dock-kind={index}
                  aria-pressed={slot.kind === 'toggle'}
                  aria-label={`${slot.name}: ${slot.kind === 'toggle' ? 'toggle' : 'app'}`}
                  onClick={() =>
                    onDock(index, slot.kind === 'toggle' ? { kind: 'app' } : { kind: 'toggle', on: false })
                  }
                  style={slot.kind === 'toggle' ? fillChipOn : fillChip}
                >
                  {slot.kind === 'toggle' ? 'Toggle' : 'App'}
                </button>
                {slot.kind === 'toggle' && (
                  <button
                    type="button"
                    data-cover-dock-on={index}
                    aria-pressed={slot.on}
                    onClick={() => onDock(index, { on: !slot.on })}
                    style={slot.on ? fillChipOn : fillChip}
                  >
                    {slot.on ? 'Pressed' : 'Off'}
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
        <Row label="Grid" value="6 × 6 · 14 px gap" />
        <Row label="Safe margin" value="36 px, dashed on the preview" />
        {/* P9: the same row main's theme carries. The face audits every control it draws against this floor
            and reports the smallest it found, so the number is a setting with a measurement behind it. */}
        <label style={rowLine}>
          <span style={rowLabel}>Tap floor</span>
          <input
            data-cover-target-floor=""
            type="number"
            inputMode="numeric"
            min={TARGET_FLOOR_LIMITS.min}
            max={TARGET_FLOOR_LIMITS.max}
            step={2}
            aria-label="Tap target floor"
            value={targets}
            onChange={(event) => onTargets(Number(event.target.value))}
            style={select}
          />
        </label>
        {/* P9: the same row main's theme carries — the budget this face measures its own frames against. */}
        <label style={rowLine}>
          <span style={rowLabel}>Frame budget</span>
          <input
            data-cover-frame-budget=""
            type="number"
            inputMode="numeric"
            min={FRAME_BUDGET_LIMITS.min}
            max={FRAME_BUDGET_LIMITS.max}
            step={4}
            aria-label="Frame budget"
            value={budget}
            onChange={(event) => onBudget(Number(event.target.value))}
            style={select}
          />
        </label>
        {/* P9: the same cap main's theme carries — how many effects the face may run at once. */}
        <label style={rowLine}>
          <span style={rowLabel}>Effect budget</span>
          <input
            data-cover-effect-budget=""
            type="number"
            inputMode="numeric"
            min={EFFECT_LIMITS.min}
            max={EFFECT_LIMITS.max}
            step={1}
            aria-label="Effect budget"
            value={effects}
            onChange={(event) => onEffects(Number(event.target.value))}
            style={select}
          />
        </label>
      </div>
      <div data-cover-rules="" style={rows}>
        <div style={rowLine}>
          <span style={rowLabel}>Rules</span>
          <span style={rowValue}>{rules.length ? `${rules.length} on this face` : 'none yet'}</span>
        </div>
        {rules.map((rule) => (
          <div key={rule.id} data-cover-rule={rule.id} style={ruleLine}>
            <span style={ruleText}>{ruleSentence(rule)}</span>
            <button
              type="button"
              data-cover-rule-remove={rule.id}
              onClick={() => onDropRule(rule.id)}
              aria-label={`Remove ${ruleSentence(rule)}`}
              style={tinyGhost}
            >
              Remove
            </button>
          </div>
        ))}
        {problems.map((problem) => (
          <p key={problem} data-cover-rule-problem="" role="status" style={problemText}>
            {problem}
          </p>
        ))}
        <RuleComposer targets={ruleTargets} onRule={onRule} />
      </div>
      <label style={{ ...rowLine, gap: 12 }}>
        <span style={rowLabel}>Motion speed</span>
        <input
          data-cover-motion-speed=""
          type="range"
          min={COVER_MOTION_SPEED.min}
          max={COVER_MOTION_SPEED.max}
          step={COVER_MOTION_SPEED.step}
          value={speed}
          onChange={(event) => onSpeed(Number(event.target.value))}
          style={slider}
        />
        <span style={rowValue}>{speed}×</span>
      </label>
      <p style={note}>Paper, Sea and Bloom come with a later step.</p>
    </>
  )
}

/** The three sources a rule can watch, as the sheet names them. */
const SOURCE_NAMES: Readonly<Record<CoverRuleSource, string>> = { battery: 'Battery', steps: 'Steps', goal: 'Goal %' }

const EFFECT_CHOICES: readonly { value: 'show' | 'hide'; name: string }[] = [
  { value: 'show', name: 'Show' },
  { value: 'hide', name: 'Hide' },
]

/**
 * The rule composer: a reading rule and a time window, each written with chips and shown back as the
 * sentence it becomes. Nobody types a sentence that cannot run, and the sentence is what the list shows.
 */
function RuleComposer({ targets, onRule }: { targets: readonly string[]; onRule: (rule: CoverRuleBody) => void }) {
  const [source, setSource] = useState<CoverRuleSource>('battery')
  const [op, setOp] = useState<CoverRuleOp>('<')
  const [value, setValue] = useState(20)
  const [effect, setEffect] = useState<'show' | 'hide'>('hide')
  const [target, setTarget] = useState(targets[0] ?? '')
  const [from, setFrom] = useState('07:00')
  const [to, setTo] = useState('10:00')
  const [windowEffect, setWindowEffect] = useState<'show' | 'hide'>('show')
  const [windowTarget, setWindowTarget] = useState(targets[0] ?? '')

  if (!targets.length) {
    return <p style={note}>A rule names a piece, so there is nothing to write until the face has one.</p>
  }
  const pick = target || targets[0]
  const pickWindow = windowTarget || targets[0]

  return (
    <div data-cover-rule-composer="" style={rows}>
      <div style={rowLine}>
        <span style={rowLabel}>If</span>
        <select
          data-cover-rule-source=""
          value={source}
          onChange={(event) => setSource(event.target.value as CoverRuleSource)}
          style={select}
          aria-label="Rule source"
        >
          {COVER_RULE_SOURCES.map((id) => (
            <option key={id} value={id}>
              {SOURCE_NAMES[id]}
            </option>
          ))}
        </select>
        <select
          data-cover-rule-op=""
          value={op}
          onChange={(event) => setOp(event.target.value as CoverRuleOp)}
          style={{ ...select, width: 62 }}
          aria-label="Comparison"
        >
          {COVER_RULE_OPS.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
        <input
          data-cover-rule-value=""
          type="number"
          inputMode="numeric"
          min={0}
          max={100000}
          value={value}
          onChange={(event) => setValue(Number(event.target.value) || 0)}
          style={fieldInput}
          aria-label="Rule value"
        />
      </div>
      <div style={rowLine}>
        <select
          data-cover-rule-effect=""
          value={effect}
          onChange={(event) => setEffect(event.target.value as 'show' | 'hide')}
          style={select}
          aria-label="Then"
        >
          {EFFECT_CHOICES.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.name}
            </option>
          ))}
        </select>
        <select data-cover-rule-target="" value={pick} onChange={(event) => setTarget(event.target.value)} style={select} aria-label="Piece">
          {targets.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
        <button
          type="button"
          data-cover-rule-add=""
          onClick={() => onRule({ kind: 'if', source, op, value, effect, target: pick })}
          style={bindChipOn}
        >
          Add rule
        </button>
      </div>
      <p style={note}>{`IF ${SOURCE_NAMES[source]} ${op} ${value} then ${effect} ${pick}.`}</p>
      <div style={rowLine}>
        <span style={rowLabel}>From</span>
        <input
          data-cover-rule-from=""
          type="time"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          style={fieldInput}
          aria-label="Window starts"
        />
        <span style={rowLabel}>to</span>
        <input
          data-cover-rule-to=""
          type="time"
          value={to}
          onChange={(event) => setTo(event.target.value)}
          style={fieldInput}
          aria-label="Window ends"
        />
      </div>
      <div style={rowLine}>
        <select
          data-cover-window-effect=""
          value={windowEffect}
          onChange={(event) => setWindowEffect(event.target.value as 'show' | 'hide')}
          style={select}
          aria-label="Then, in the window"
        >
          {EFFECT_CHOICES.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.name}
            </option>
          ))}
        </select>
        <select
          data-cover-window-target=""
          value={pickWindow}
          onChange={(event) => setWindowTarget(event.target.value)}
          style={select}
          aria-label="Piece, in the window"
        >
          {targets.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
        <button
          type="button"
          data-cover-window-add=""
          onClick={() => onRule({ kind: 'from', from, to, effect: windowEffect, target: pickWindow })}
          style={bindChipOn}
        >
          Add window
        </button>
      </div>
    </div>
  )
}

/** Layers: every piece, front of the stack first, one tap to select it. */
function LayersPanel({
  doc,
  selected,
  group,
  onPick,
}: {
  doc: CoverDoc
  selected: string | null
  group: readonly string[]
  /** The second argument is Shift: add this piece to the selection rather than replace it. */
  onPick: (id: string, additive?: boolean) => void
}) {
  if (!doc.blocks.length) {
    return (
      <>
        <h2 className="cover-sr-only">Layers</h2>
        <p style={note}>No pieces on the face yet. Add one from the + tab.</p>
      </>
    )
  }
  return (
    <>
      <h2 className="cover-sr-only">Layers</h2>
      <div style={rows}>
        {[...doc.blocks].reverse().map((block) => (
          <button
            key={block.id}
            type="button"
            data-cover-layer={block.id}
            aria-pressed={block.id === selected || group.includes(block.id)}
            onClick={(event) => onPick(block.id, event.shiftKey)}
            style={
              block.id === selected || group.includes(block.id)
                ? { ...layerRow, borderColor: COVER_COLOURS.orange, background: 'rgba(255,92,48,.12)' }
                : layerRow
            }
          >
            <span style={layerName}>{block.type}</span>
            <span style={mutedText}>
              {block.col},{block.row} {block.w}×{block.h}
            </span>
            <span style={layerId}>{block.id}</span>
          </button>
        ))}
      </div>
    </>
  )
}

/* The Paint controls' labels. The values are the stored ones; only the names live here. */
const PAINT_KIND_NAMES: Record<CoverPaintKind, string> = {
  solid: 'Solid',
  gradient: 'Gradient',
  mesh: 'Mesh',
  noise: 'Noise',
  thermal: 'Thermal',
}
const DEPTH_NAMES: Record<CoverDepth, string> = { flat: 'Flat', raised: 'Raised', pressed: 'Pressed' }
const PAINT_COLOURS = [
  { value: 'paper', name: 'Paper' },
  { value: 'accent', name: 'Accent' },
  { value: '#0B0B0C', name: 'Ink' },
  { value: 'none', name: 'None' },
] as const

/** The colours a fill's second stop can name: every paint colour but `none`. */
const PARTNER_COLOURS = PAINT_COLOURS.filter((colour) => colour.value !== 'none')

/**
 * The colours a select offers: the palette, plus the colour the piece already carries when the palette does not list
 * it. A select whose value is not one of its options silently shows the first one, so a piece painted a custom hex
 * read back as `paper` — the panel showed a colour the piece was not painted.
 */
function colourChoices(current: string, palette: readonly { value: string; name: string }[]): { value: string; name: string }[] {
  if (!current || palette.some((entry) => entry.value === current)) return [...palette]
  return [{ value: current, name: `Custom ${current}` }, ...palette]
}

/**
 * Edit: the selected piece's cell, size, paint, app link and live source, and the way to remove it.
 *
 * `sources` is already filtered by the fit rule (`sourcesFor`), so this panel never offers a piece
 * something it cannot show: a rectangle gets `Fixed` alone, a text piece gets Time, Date and Steps,
 * a ring gets Battery and Goal %.
 */
export function EditPanel({
  block,
  apps,
  sources,
  reading,
  onLink,
  onBind,
  onFullAt,
  onProp,
  onPlugin,
  onPaint,
  onStyle,
  onAct,
  onMotion,
  onTiming,
  pieces,
  defaultRadius,
  onRemove,
  onPickPiece,
}: {
  block: CoverBlockDoc | null
  apps: readonly CoverAppRef[]
  sources: readonly CoverSource[]
  /** The piece's live reading, when the tick has one; absent on a static render. */
  reading: string | null
  onLink: (app: string) => void
  onBind: (source: string) => void
  onFullAt: (value: number) => void
  /** One of the piece's own props, from its type's field spec. */
  onProp: (key: string, value: string | number | boolean) => void
  /** P3: the plugin block the piece hosts, or null for none; optional so a panel can be rendered without the host. */
  onPlugin?: (value: CoverPluginBlock | null) => void
  /** The piece's fill or depth, from the Paint controls; the editor validates the result. */
  onPaint: (patch: Partial<CoverPaint>) => void
  /** The piece's own corner and alpha, from the More controls; the editor validates those too. */
  onStyle: (patch: Partial<Pick<CoverBlockDoc, 'radius' | 'opacity'>>) => void
  /** A gesture's step, from the Do rows; the editor refuses one the face cannot run. */
  onAct: (gesture: CoverGesture, step: CoverActStep | null) => void
  /** The piece's motion, from the Do rows. */
  onMotion: (motion: CoverMotionId) => void
  /** How that motion runs, from the Do rows: its tween, its start and the piece it moves. */
  onTiming: (patch: Partial<CoverMotionSpec>) => void
  /** Every piece id on the face: what a show / hide or a +1 can name. */
  pieces: readonly string[]
  /** The corner More shows until the piece names one: the theme's own radius. */
  defaultRadius: number
  onRemove: () => void
  onPickPiece: () => void
}) {
  if (!block) {
    return (
      <>
        <h2 className="cover-sr-only">Edit</h2>
        <p style={note}>Select a piece on the cover, in Layers, or add one.</p>
        <button type="button" data-cover-pick-piece="" onClick={onPickPiece} style={sheetButton}>
          Choose a piece
        </button>
      </>
    )
  }
  const boundSource = block.bind ? sources.find((source) => source.id === block.bind) : undefined
  const fields = blockFields(block.type)
  const pluginSlot = isCoverPluginBlock(block.props.plugin) ? block.props.plugin : null
  const fillKind = block.paint?.kind ?? 'solid'
  const fillDepth = block.paint?.depth ?? 'flat'
  const fillValue = block.paint?.value ?? 'paper'
  const fillTo = block.paint?.to ?? 'paper'
  return (
    <>
      <h2 className="cover-sr-only">Edit</h2>
      <div style={editHead}>
        <b style={themeName}>{block.id}</b>
        <span style={mutedText}>{block.type}</span>
      </div>
      <div style={rows}>
        <Row label="Cell" value={`${block.col},${block.row}`} />
        <Row label="Size" value={`${block.w} × ${block.h}`} />
        <Row label="Paint" value={block.paint ? `${block.paint.kind} · ${block.paint.value}` : 'none'} />
        {/* P3: the plugin slot, from the registry the host actually carries; the piece paints its own fallback. */}
        <label style={{ ...rowLine, gap: 12 }}>
          <span style={rowLabel}>Plugin block</span>
          <select
            data-cover-plugin=""
            value={pluginSlot ? `${pluginSlot.plugin}|${pluginSlot.block}` : ''}
            onChange={(event) => {
              const [plugin, contributed] = event.target.value.split('|')
              onPlugin?.(plugin && contributed ? { plugin, block: contributed } : null)
            }}
            style={select}
          >
            <option value="">None</option>
            {COVER_PLUGIN_BLOCKS.map((entry) => (
              <option key={`${entry.plugin}|${entry.block}`} value={`${entry.plugin}|${entry.block}`}>
                {pluginBlockName(entry)}
              </option>
            ))}
          </select>
        </label>
        {pluginSlot ? (
          <p style={note}>The face paints a labelled slot here: this build does not run the plugin block’s output.</p>
        ) : null}
        <div data-cover-paint-section="" style={{ display: 'contents' }}>
          <label style={{ ...rowLine, gap: 12 }}>
            <span style={rowLabel}>Fill</span>
            <select
              data-cover-paint-kind=""
              value={fillKind}
              onChange={(event) => onPaint({ kind: event.target.value as CoverPaintKind })}
              style={select}
            >
              {COVER_PAINT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {PAINT_KIND_NAMES[kind]}
                </option>
              ))}
            </select>
          </label>
          <label style={{ ...rowLine, gap: 12 }}>
            <span style={rowLabel}>Colour</span>
            <select data-cover-paint-value="" value={fillValue} onChange={(event) => onPaint({ value: event.target.value })} style={select}>
              {colourChoices(fillValue, PAINT_COLOURS).map((colour) => (
                <option key={colour.value} value={colour.value}>
                  {colour.name}
                </option>
              ))}
            </select>
          </label>
          {(fillKind === 'gradient' || fillKind === 'mesh') && (
            <label style={{ ...rowLine, gap: 12 }}>
              <span style={rowLabel}>With</span>
              <select data-cover-paint-to="" value={fillTo} onChange={(event) => onPaint({ to: event.target.value })} style={select}>
                {colourChoices(fillTo, PARTNER_COLOURS).map((colour) => (
                  <option key={colour.value} value={colour.value}>
                    {colour.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(fillKind === 'gradient' || fillKind === 'thermal') && (
            <label style={{ ...rowLine, gap: 12 }}>
              <span style={rowLabel}>Angle</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={359}
                step={1}
                data-cover-paint-angle=""
                value={block.paint?.angle ?? 135}
                onChange={(event) => onPaint({ angle: Number(event.target.value) })}
                style={select}
              />
            </label>
          )}
          {fillKind === 'noise' && (
            <label style={{ ...rowLine, gap: 12 }}>
              <span style={rowLabel}>Grain</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                data-cover-paint-grain=""
                value={block.paint?.grain ?? 40}
                onChange={(event) => onPaint({ grain: Number(event.target.value) })}
                style={select}
              />
            </label>
          )}
          <label style={{ ...rowLine, gap: 12 }}>
            <span style={rowLabel}>Surface</span>
            <select data-cover-surface="" value={fillDepth} onChange={(event) => onPaint({ depth: event.target.value as CoverDepth })} style={select}>
              {COVER_DEPTHS.map((depth) => (
                <option key={depth} value={depth}>
                  {DEPTH_NAMES[depth]}
                </option>
              ))}
            </select>
          </label>
          {fillDepth !== 'flat' && (
            <>
              <label style={{ ...rowLine, gap: 12 }}>
                <span style={rowLabel}>Depth</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={COVER_PAINT_LIMITS.amount}
                  step={1}
                  data-cover-depth-amount=""
                  value={block.paint?.amount ?? 6}
                  onChange={(event) => onPaint({ amount: Number(event.target.value) })}
                  style={select}
                />
              </label>
              <label style={{ ...rowLine, gap: 12 }}>
                <span style={rowLabel}>Softness</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={COVER_PAINT_LIMITS.softness}
                  step={1}
                  data-cover-depth-softness=""
                  value={block.paint?.softness ?? 12}
                  onChange={(event) => onPaint({ softness: Number(event.target.value) })}
                  style={select}
                />
              </label>
              <label style={{ ...rowLine, gap: 12 }}>
                <span style={rowLabel}>Light</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={359}
                  step={1}
                  data-cover-depth-light=""
                  value={block.paint?.light ?? 135}
                  onChange={(event) => onPaint({ light: Number(event.target.value) })}
                  style={select}
                />
              </label>
            </>
          )}
          {(block.type === 'text' || block.type === 'ring' || block.type === 'dots') && (
            <p data-cover-paint-note="" style={note}>
              This piece draws with the fill’s base colour: a gradient, mesh or noise shows that colour alone.
            </p>
          )}
          <details data-cover-more="" style={moreBox}>
            <summary style={moreSummary}>More</summary>
            <label style={{ ...rowLine, gap: 12, marginTop: 8 }}>
              <span style={rowLabel}>Corners</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={COVER_RADIUS_MAX}
                step={1}
                data-cover-more-corners=""
                value={block.radius ?? defaultRadius}
                onChange={(event) => onStyle({ radius: Number(event.target.value) })}
                style={select}
              />
            </label>
            <label style={{ ...rowLine, gap: 12, marginTop: 8 }}>
              <span style={rowLabel}>Opacity</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                data-cover-more-opacity=""
                value={Math.round((block.opacity ?? 1) * 100)}
                onChange={(event) => onStyle({ opacity: Number(event.target.value) / 100 })}
                style={select}
              />
            </label>
          </details>
        </div>
        {fields.length ? (
          <div data-cover-fields="" style={{ display: 'contents' }}>
            {fields.map((field) => (
              <label key={field.key} style={{ ...rowLine, gap: 12 }}>
                <span style={rowLabel}>{field.label}</span>
                {field.kind === 'choice' ? (
                  <select
                    data-cover-prop={field.key}
                    value={String(block.props[field.key] ?? field.default)}
                    onChange={(event) => onProp(field.key, event.target.value)}
                    style={select}
                  >
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                ) : field.kind === 'text' ? (
                  <input
                    type="text"
                    data-cover-prop={field.key}
                    value={String(block.props[field.key] ?? field.default)}
                    onChange={(event) => onProp(field.key, event.target.value)}
                    style={select}
                  />
                ) : field.kind === 'bool' ? (
                  <select
                    data-cover-prop={field.key}
                    value={block.props[field.key] === false ? 'off' : 'on'}
                    onChange={(event) => onProp(field.key, event.target.value === 'on')}
                    style={select}
                  >
                    <option value="on">On</option>
                    <option value="off">Off</option>
                  </select>
                ) : (
                  <input
                    type="number"
                    inputMode="numeric"
                    data-cover-prop={field.key}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={Number(block.props[field.key] ?? field.default)}
                    onChange={(event) => onProp(field.key, Number(event.target.value))}
                    style={select}
                  />
                )}
              </label>
            ))}
          </div>
        ) : null}
        <label style={{ ...rowLine, gap: 12 }}>
          <span style={rowLabel}>Opens</span>
          <select
            data-cover-tap=""
            value={block.tap ?? ''}
            onChange={(event) => onLink(event.target.value)}
            style={select}
          >
            <option value="">No app</option>
            {apps.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <GestureRows block={block} apps={apps} pieces={pieces} onAct={onAct} />
      <MotionPicker block={block} pieces={pieces} onMotion={onMotion} onTiming={onTiming} />
      <div data-cover-shows="" style={rows}>
        <div style={rowLine}>
          <span style={rowLabel}>Shows</span>
          <span style={rowValue}>{block.bind ? `${boundSource?.name ?? block.bind}${reading ? ` · ${reading}` : ''}` : 'fixed'}</span>
        </div>
        <div style={bindRow}>
          <button
            type="button"
            data-cover-bind="fixed"
            aria-pressed={!block.bind}
            onClick={() => onBind('')}
            style={block.bind ? bindChip : bindChipOn}
          >
            Fixed
          </button>
          {sources.map((source) => (
            <button
              key={source.id}
              type="button"
              data-cover-bind={source.id}
              data-cover-bind-option={source.id}
              aria-pressed={block.bind === source.id}
              onClick={() => onBind(source.id)}
              style={block.bind === source.id ? bindChipOn : bindChip}
            >
              {source.name}
            </button>
          ))}
        </div>
        {boundSource?.raw ? (
          <label style={{ ...rowLine, gap: 12 }}>
            <span style={rowLabel}>Full at</span>
            <input
              type="number"
              min={1}
              max={COVER_FULL_AT_MAX}
              step={1}
              data-cover-fullat=""
              value={fullAtFor(block)}
              onChange={(event) => onFullAt(Number(event.target.value))}
              style={select}
            />
          </label>
        ) : null}
        {!sources.length && <p style={note}>No live source fits this piece, so it keeps its own paint.</p>}
      </div>
      <button type="button" data-cover-remove="" onClick={onRemove} style={dangerButton}>
        Remove piece
      </button>
    </>
  )
}

/**
 * The gestures a piece listens to: one effect per gesture, and the app or the piece that effect names.
 * A piece with no act is still the plain piece it was; nothing is written until a gesture is set, and a
 * gesture set back to Nothing drops the field instead of storing an effect that does nothing.
 */
function GestureRows({
  block,
  apps,
  pieces,
  onAct,
}: {
  block: CoverBlockDoc
  apps: readonly CoverAppRef[]
  pieces: readonly string[]
  onAct: (gesture: CoverGesture, step: CoverActStep | null) => void
}) {
  /* Opening an app is offered only when the shell has apps to open; a picker with no options would write
     an effect whose target is empty, which the editor refuses. */
  const effects = COVER_ACT_EFFECTS.filter((eff) => eff !== 'openApp' || apps.length > 0)
  const set = block.act ? Object.keys(block.act).length : 0
  return (
    <div data-cover-gestures="" style={rows}>
      <div style={rowLine}>
        <span style={rowLabel}>On tap, hold or swipe</span>
        <span style={rowValue}>{set ? `${set} set` : 'nothing yet'}</span>
      </div>
      {COVER_GESTURES.map((gesture) => {
        const step = block.act?.[gesture]
        const target = step ? COVER_ACT_TARGET[step.eff] : 'none'
        return (
          <div key={gesture} data-cover-gesture={gesture} style={gestureLine}>
            <span style={rowLabel}>{GESTURE_NAMES[gesture]}</span>
            <select
              data-cover-gesture-effect={gesture}
              value={step?.eff ?? ''}
              onChange={(event) => {
                const eff = event.target.value as CoverActEffect | ''
                if (!eff) return onAct(gesture, null)
                const kind = COVER_ACT_TARGET[eff]
                const to = kind === 'app' ? apps[0]?.id : kind === 'piece' ? pieces[0] ?? block.id : undefined
                onAct(gesture, to ? { eff, to } : { eff })
              }}
              style={select}
              aria-label={`${GESTURE_NAMES[gesture]} does`}
            >
              <option value="">Nothing</option>
              {effects.map((eff) => (
                <option key={eff} value={eff}>
                  {COVER_ACT_NAMES[eff]}
                </option>
              ))}
            </select>
            {step && target !== 'none' && (
              <select
                data-cover-gesture-target={gesture}
                value={step.to ?? ''}
                onChange={(event) => onAct(gesture, { eff: step.eff, to: event.target.value })}
                style={select}
                aria-label={target === 'app' ? 'App to open' : 'Piece to act on'}
              >
                {target === 'app'
                  ? apps.map((app) => (
                      <option key={app.id} value={app.id}>
                        {app.name}
                      </option>
                    ))
                  : pieces.map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
              </select>
            )}
          </div>
        )
      })}
    </div>
  )
}

/**
 * The piece's motion, as six chips, and the tween that move runs on: how long it settles for, when it starts, how it
 * eases, and which piece it moves. Follow is offered only when the piece shows a reading: it is the reading that moves
 * it, so on a fixed piece the option would be a control with nothing behind it.
 */
function MotionPicker({
  block,
  pieces,
  onMotion,
  onTiming,
}: {
  block: CoverBlockDoc
  /** Every piece id on the face: what the move can be aimed at. */
  pieces: readonly string[]
  onMotion: (motion: CoverMotionId) => void
  onTiming: (patch: Partial<CoverMotionSpec>) => void
}) {
  const follows = Boolean(block.bind && sourceById(block.bind)?.raw)
  const current = block.motion ?? 'still'
  const spec = block.motionSpec ?? {}
  return (
    <div data-cover-motion-picker="" style={rows}>
      <div style={rowLine}>
        <span style={rowLabel}>Motion</span>
        <span style={rowValue}>{MOTION_NAMES[current]}</span>
      </div>
      <div style={bindRow}>
        {COVER_MOTIONS.map((id) => {
          if (id === 'follow' && !follows) return null
          return (
            <button
              key={id}
              type="button"
              data-cover-motion-option={id}
              aria-pressed={current === id}
              onClick={() => onMotion(id)}
              style={current === id ? bindChipOn : bindChip}
            >
              {MOTION_NAMES[id]}
            </button>
          )
        })}
      </div>
      {!follows && (
        <p style={note}>Follow needs a piece that shows a reading, because the reading is what moves it.</p>
      )}
      <label style={rowLine}>
        <span style={rowLabel}>Settle (ms)</span>
        <input
          type="number"
          data-cover-motion-dur=""
          min={COVER_MOTION_TWEEN.durMin}
          max={COVER_MOTION_TWEEN.durMax}
          step={COVER_MOTION_TWEEN.step}
          value={spec.dur ?? (COVER_MOTION_DUR[current] || COVER_MOTION_DUR.fade)}
          onChange={(event) => onTiming({ dur: Number(event.target.value) })}
          style={select}
        />
      </label>
      <label style={rowLine}>
        <span style={rowLabel}>Start (ms)</span>
        <input
          type="number"
          data-cover-motion-delay=""
          min={0}
          max={COVER_MOTION_TWEEN.delayMax}
          step={COVER_MOTION_TWEEN.step}
          value={spec.delay ?? 0}
          onChange={(event) => onTiming({ delay: Number(event.target.value) })}
          style={select}
        />
      </label>
      <label style={rowLine}>
        <span style={rowLabel}>Ease</span>
        <select
          data-cover-motion-ease=""
          value={spec.ease ?? 'ease-in-out'}
          onChange={(event) => onTiming({ ease: event.target.value as CoverMotionEase })}
          style={select}
        >
          {COVER_MOTION_EASES.map((ease) => (
            <option key={ease} value={ease}>
              {ease}
            </option>
          ))}
        </select>
      </label>
      <label style={rowLine}>
        <span style={rowLabel}>Moves</span>
        <select
          data-cover-motion-target=""
          value={spec.target ?? block.id}
          onChange={(event) => onTiming({ target: event.target.value })}
          style={select}
        >
          {pieces.map((id) => (
            <option key={id} value={id}>
              {id === block.id ? 'This piece' : id}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

/** The `+` tab: one picture tile per block the library offers, so every built piece is placeable. */
function AddPanel({ onAdd, columns }: { onAdd: (piece: string) => void; columns: number }) {
  return (
    <>
      <div style={panelHead}>
        <h2 style={{ ...themeName, margin: 0 }}>Block library</h2>
        <span style={mutedText}>{ADD_TILES.length} of 40</span>
      </div>
      <div style={{ ...pieceGrid, gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
        {ADD_TILES.map((piece) => (
          <button key={piece.id} type="button" data-cover-piece={piece.id} onClick={() => onAdd(piece.id)} style={pieceTile}>
            <span aria-hidden style={pieceArt}>
              <PieceArt id={piece.id} />
            </span>
            <span style={pieceName}>{piece.label}</span>
          </button>
        ))}
      </div>
      <p style={note}>The other {40 - ADD_TILES.length} pieces come with the next passes.</p>
    </>
  )
}

/** A piece's own look at 52 px: the shape the face paints, not a generic glyph. */
function PieceArt({ id }: { id: string }) {
  switch (id) {
    case 'pill':
      return <span style={{ display: 'block', width: 52, height: 24, borderRadius: 999, background: COVER_COLOURS.paper }} />
    case 'text':
      return <span style={{ fontFamily: 'var(--cover-sans)', fontSize: 22, fontWeight: 600, color: COVER_COLOURS.paper }}>Aa</span>
    case 'ring':
      return (
        <span
          style={{
            display: 'block',
            width: 46,
            height: 46,
            borderRadius: '50%',
            background: `conic-gradient(${COVER_COLOURS.orange} 230.4deg, rgba(237,234,228,.16) 0)`,
          }}
        />
      )
    case 'dots':
      return <span style={{ fontFamily: 'var(--cover-mono)', fontSize: 10, color: COVER_COLOURS.paper }}>8:38</span>
    case 'number':
      return <span style={{ fontFamily: 'var(--cover-sans)', fontSize: 22, fontWeight: 700, color: COVER_COLOURS.paper }}>42</span>
    case 'progress':
      return (
        <span style={{ display: 'block', width: 52, height: 10, borderRadius: 999, background: 'rgba(237,234,228,.16)' }}>
          <span style={{ display: 'block', width: 34, height: 10, borderRadius: 999, background: COVER_COLOURS.orange }} />
        </span>
      )
    case 'barmeter':
      return (
        <span style={{ display: 'flex', gap: 3, alignItems: 'flex-end', height: 34 }}>
          {[0, 1, 2, 3, 4].map((index) => (
            <span
              key={index}
              style={{ display: 'block', width: 6, height: 34, borderRadius: 2, background: index < 3 ? COVER_COLOURS.orange : 'rgba(237,234,228,.16)' }}
            />
          ))}
        </span>
      )
    case 'ruler':
      return (
        <span
          style={{
            display: 'block',
            width: 52,
            height: 22,
            background: `repeating-linear-gradient(90deg, ${COVER_COLOURS.paper} 0 2px, transparent 2px 8px)`,
            borderBottom: `2px solid ${COVER_COLOURS.paper}`,
          }}
        />
      )
    case 'graph':
      return (
        <span style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 34 }}>
          {[0.4, 0.62, 0.5, 0.85, 0.7, 1].map((height, index) => (
            <span key={index} style={{ display: 'block', width: 6, height: 34 * height, borderRadius: 1, background: COVER_COLOURS.orange }} />
          ))}
        </span>
      )
    case 'compass':
      return (
        <span
          style={{
            display: 'block',
            position: 'relative',
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: `conic-gradient(${COVER_COLOURS.orange} 230.4deg, rgba(237,234,228,.16) 0)`,
            mask: 'radial-gradient(circle, transparent 62%, #000 63%)',
            WebkitMask: 'radial-gradient(circle, transparent 62%, #000 63%)',
          }}
        />
      )
    case 'level':
      return (
        <span style={{ position: 'relative', display: 'block', width: 52, height: 12, borderRadius: 999, background: 'rgba(237,234,228,.16)' }}>
          <span style={{ position: 'absolute', left: 26, top: 0, width: 20, height: 12, borderRadius: 999, background: COVER_COLOURS.orange }} />
        </span>
      )
    case 'knob':
      return (
        <span
          style={{
            display: 'block',
            width: 44,
            height: 44,
            borderRadius: '50%',
            background: `repeating-conic-gradient(from 225deg, ${COVER_COLOURS.orange} 0 6deg, rgba(237,234,228,.16) 6deg 14deg)`,
            mask: 'radial-gradient(circle, transparent 52%, #000 53%)',
            WebkitMask: 'radial-gradient(circle, transparent 52%, #000 53%)',
          }}
        />
      )
    case 'chips':
      return (
        <span style={{ display: 'flex', gap: 4 }}>
          {[0, 1, 2, 3].map((index) => (
            <span
              key={index}
              style={{ display: 'block', width: 11, height: 22, borderRadius: 999, background: index < 3 ? COVER_COLOURS.orange : 'rgba(237,234,228,.16)' }}
            />
          ))}
        </span>
      )
    case 'stepper':
      return (
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--cover-mono)', fontSize: 12, color: COVER_COLOURS.paper }}>
          <span style={{ display: 'block', width: 16, height: 16, borderRadius: 5, background: COVER_COLOURS.orange, textAlign: 'center', lineHeight: '15px', color: COVER_COLOURS.ink }}>−</span>
          <span>64</span>
          <span style={{ display: 'block', width: 16, height: 16, borderRadius: 5, background: COVER_COLOURS.orange, textAlign: 'center', lineHeight: '15px', color: COVER_COLOURS.ink }}>+</span>
        </span>
      )
    case 'image': {
      const src = coverImageUrl(COVER_IMAGE_FALLBACK)
      return <span style={{ display: 'block', width: 46, height: 46, borderRadius: 8, background: src ? `center / cover no-repeat url(${src})` : COVER_COLOURS.paper }} />
    }
    case 'toggle':
      return (
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            boxSizing: 'border-box',
            width: 46,
            height: 24,
            padding: 3,
            borderRadius: 999,
            background: COVER_COLOURS.orange,
          }}
        >
          <span style={{ display: 'block', width: 18, height: 18, borderRadius: '50%', background: COVER_COLOURS.paper }} />
        </span>
      )
    case 'slider':
      return (
        <span style={{ position: 'relative', display: 'block', width: 52, height: 8, borderRadius: 999, background: 'rgba(237,234,228,.16)' }}>
          <span style={{ position: 'absolute', left: 0, top: 0, width: 34, height: 8, borderRadius: 999, background: COVER_COLOURS.orange }} />
          <span style={{ position: 'absolute', left: 28, top: -5, width: 18, height: 18, borderRadius: '50%', background: COVER_COLOURS.paper }} />
        </span>
      )
    case 'button':
      return (
        <span style={{ display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: '50%', background: COVER_COLOURS.paper }}>
          <span style={{ display: 'block', width: 12, height: 12, borderRadius: '50%', background: COVER_COLOURS.ink }} />
        </span>
      )
    default:
      return <span style={{ display: 'block', width: 52, height: 34, borderRadius: 7, background: COVER_COLOURS.paper }} />
  }
}

/** A label/value line, the sheet's read-only vocabulary. */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={rowLine}>
      <span style={rowLabel}>{label}</span>
      <span style={rowValue}>{value}</span>
    </div>
  )
}

const root: CSSProperties = {
  position: 'relative',
  width: '100%',
  height: '100%',
  overflow: 'hidden',
  background: COVER_COLOURS.ink,
  color: COVER_COLOURS.ui,
  display: 'flex',
  flexDirection: 'column',
  fontFamily: 'var(--cover-sans)',
}

const topbar: CSSProperties = {
  flex: 'none',
  height: TOP,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  borderBottom: `1px solid ${COVER_COLOURS.line}`,
}

const ghost: CSSProperties = {
  height: TOUCH_FLOOR,
  padding: '0 16px',
  border: '1px solid rgba(237,234,228,.16)',
  borderRadius: coverRadius('small'),
  background: 'transparent',
  color: COVER_COLOURS.ui,
  fontFamily: 'inherit',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
}

const switchBox: CSSProperties = {
  display: 'flex',
  gap: 2,
  padding: 3,
  border: '1px solid rgba(237,234,228,.14)',
  borderRadius: coverRadius('pill'),
  background: 'rgba(237,234,228,.04)',
}

const switchBase: CSSProperties = {
  height: 38,
  padding: '0 18px',
  border: 0,
  borderRadius: coverRadius('pill'),
  fontFamily: 'inherit',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
}

const switchOn: CSSProperties = { ...switchBase, background: 'rgba(237,234,228,.12)', color: COVER_COLOURS.ui }
const switchOffLive: CSSProperties = { ...switchBase, background: 'transparent', color: COVER_COLOURS.ui, opacity: 0.72 }
const switchOff: CSSProperties = { ...switchBase, background: 'transparent', color: COVER_COLOURS.muted, opacity: 0.4, cursor: 'default' }

/* Play is a preview, not the screen's action: the dot carries the accent, the button stays neutral. */
const play: CSSProperties = {
  height: TOUCH_FLOOR,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 9,
  padding: '0 18px',
  border: '1px solid rgba(237,234,228,.16)',
  borderRadius: coverRadius('pill'),
  background: 'transparent',
  color: COVER_COLOURS.ui,
  fontFamily: 'inherit',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
}

const playDot: CSSProperties = {
  width: 0,
  height: 0,
  borderTop: '6px solid transparent',
  borderBottom: '6px solid transparent',
  borderLeft: `9px solid ${COVER_COLOURS.orange}`,
}

const stage: CSSProperties = { flex: 1, minHeight: 0, display: 'grid', placeItems: 'center' }

const previewBox: CSSProperties = {
  position: 'relative',
  overflow: 'hidden',
  boxShadow: '0 24px 60px -30px #000',
}

const scaled: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  width: FACE.width,
  height: FACE.height,
  transformOrigin: 'top left',
  pointerEvents: 'none',
}

/** The 36 px safe margin, drawn where it falls on the preview. */
const safeLine: CSSProperties = {
  position: 'absolute',
  border: `1px dashed ${COVER_COLOURS.orange}`,
  /* The brief keeps this line orange; a third of the way up keeps it from reading as a second selection. */
  opacity: 0.35,
  borderRadius: 4,
  pointerEvents: 'none',
}

const handle: CSSProperties = {
  position: 'absolute',
  transform: 'translate(-50%, -50%)',
  width: 24,
  height: 24,
  borderRadius: coverRadius('pill'),
  background: COVER_COLOURS.orange,
  border: `2px solid ${COVER_COLOURS.ink}`,
  cursor: 'nwse-resize',
  touchAction: 'none',
}

const sheetBox: CSSProperties = {
  flex: 'none',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  background: COVER_COLOURS.sheet,
  borderTop: `1px solid ${COVER_COLOURS.line}`,
  borderRadius: '20px 20px 0 0',
}

const grabRow: CSSProperties = {
  flex: 'none',
  position: 'relative',
  height: GRAB,
  display: 'flex',
  alignItems: 'center',
}

const grabHit: CSSProperties = {
  flex: 1,
  height: '100%',
  display: 'grid',
  placeItems: 'center',
  border: 0,
  background: 'transparent',
  cursor: 'grab',
}

const grabBar: CSSProperties = { width: 38, height: 4, borderRadius: 2, background: 'rgba(237,234,228,.28)', display: 'block' }

const tabRow: CSSProperties = {
  flex: 'none',
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr) 46px',
  borderBottom: `1px solid ${COVER_COLOURS.line}`,
  padding: '0 6px',
}

const tabBase: CSSProperties = {
  minHeight: 46,
  border: 0,
  background: 'transparent',
  color: COVER_COLOURS.muted,
  fontFamily: 'inherit',
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
}

const tabOn: CSSProperties = { ...tabBase, color: COVER_COLOURS.ui, boxShadow: `inset 0 -2px 0 ${COVER_COLOURS.orange}` }
const plusOn: CSSProperties = { ...tabBase, fontSize: 22, fontWeight: 400, padding: 0, color: COVER_COLOURS.ui, boxShadow: `inset 0 -2px 0 ${COVER_COLOURS.orange}` }
const plusOff: CSSProperties = { ...tabBase, fontSize: 22, fontWeight: 400, padding: 0 }

const sheetBody: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  /* Two px at the foot, not four: six tiles and the line under them come to 347 of the body's 348, so the
     panel does not open behind a scrollbar it does not need. */
  padding: '14px 22px 2px',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
}

/** The save line, in the grab strip's right end; the strip's own button stays full width underneath. */
const statusLine: CSSProperties = {
  position: 'absolute',
  right: 12,
  top: 0,
  height: GRAB,
  lineHeight: `${GRAB}px`,
  maxWidth: '58%',
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  letterSpacing: '.06em',
  textTransform: 'uppercase',
  color: COVER_COLOURS.mutedDeep,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  pointerEvents: 'none',
}

const bottombar: CSSProperties = {
  flex: 'none',
  height: BOTTOM,
  display: 'grid',
  alignItems: 'center',
  gap: 10,
  borderTop: `1px solid ${COVER_COLOURS.line}`,
}

const barBase: CSSProperties = {
  height: TOUCH_FLOOR,
  border: '1px solid rgba(237,234,228,.16)',
  borderRadius: coverRadius('small'),
  background: 'rgba(237,234,228,.05)',
  color: COVER_COLOURS.ui,
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
}

const doneButton: CSSProperties = { ...barBase, background: COVER_COLOURS.orange, borderColor: COVER_COLOURS.orange, color: COVER_COLOURS.ink }

const themeCard: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 14,
  padding: '12px 14px',
  borderRadius: coverRadius('medium'),
  border: `1px solid ${COVER_COLOURS.lineStrong}`,
  background: 'rgba(237,234,228,.04)',
  color: 'inherit',
  fontFamily: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
}

/* More: the piece's remaining appearance, folded away so the fill stays the thing in front of you. */
const moreBox: CSSProperties = { display: 'flex', flexDirection: 'column' }
const moreSummary: CSSProperties = {
  minHeight: TOUCH_FLOOR,
  padding: '0 12px',
  border: '1px solid rgba(237,234,228,.2)',
  borderRadius: coverRadius('small'),
  background: 'rgba(237,234,228,.04)',
  color: COVER_COLOURS.muted,
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  letterSpacing: '.06em',
  textTransform: 'uppercase',
  cursor: 'pointer',
}

/**
 * The names the editor gives the inks a theme carries, so a card can say what it previews instead of leaving its
 * three dots to the eye. Keyed by the colour a theme resolves to; a later theme's unnamed ink is spoken as its hex.
 */
const INK_NAMES: Record<string, string> = {
  '#ECEAE2': 'light paper',
  '#3A3A3C': 'charcoal',
  '#FF5C30': 'orange',
  '#B83418': 'brick',
}

function inkName(colour: string): string {
  return INK_NAMES[colour.toUpperCase()] ?? colour
}

/** The background as the Background row names it: a theme's own face, or the colour a face was painted. */
function backgroundName(bg: string): string {
  const named = COVER_THEME_IDS.map((id) => COVER_THEMES[id]).find(
    (entry) => entry.face.toLowerCase() === bg.toLowerCase(),
  )
  return named ? `${named.name} background` : `${bg} background`
}

/** The face's background fills, in the order the Face tab offers them; Solid is the flat colour. */
const FILL_KINDS = ['solid', ...COVER_BG_FILL_KINDS] as const
const FILL_NAMES: Record<(typeof FILL_KINDS)[number], string> = {
  solid: 'Solid',
  gradient: 'Gradient',
  mesh: 'Mesh',
  noise: 'Noise',
  thermal: 'Thermal',
}

const fillChip: CSSProperties = {
  minHeight: TOUCH_FLOOR,
  padding: '0 12px',
  borderRadius: coverRadius('pill'),
  border: '2px solid rgba(237,234,228,.18)',
  background: 'rgba(237,234,228,.04)',
  color: COVER_COLOURS.ui,
  fontFamily: 'inherit',
  fontSize: 12,
  cursor: 'pointer',
}

const fillChipOn: CSSProperties = { ...fillChip, borderColor: COVER_COLOURS.orange }

const swatches: CSSProperties = { display: 'flex', gap: 6 }

const swatch: CSSProperties = { width: 22, height: 22, borderRadius: coverRadius('pill'), border: '1px solid rgba(237,234,228,.18)' }

const themeText: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2 }
const themeName: CSSProperties = { fontSize: 15, fontWeight: 600 }
const mutedText: CSSProperties = { fontSize: 12, color: COVER_COLOURS.muted }

const rows: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 }

/** The background row: a name, one swatch per theme face, and the value it currently holds. */
const bgRow: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  padding: '9px 12px',
  borderRadius: coverRadius('small'),
  background: 'rgba(237,234,228,.04)',
}
const bgChoices: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 }
const bgOption: CSSProperties = {
  width: TOUCH_FLOOR,
  height: TOUCH_FLOOR,
  padding: 0,
  borderRadius: coverRadius('pill'),
  border: '2px solid rgba(237,234,228,.18)',
  cursor: 'pointer',
}

const rowLine: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  padding: '9px 12px',
  borderRadius: coverRadius('small'),
  background: 'rgba(237,234,228,.04)',
}

/** Five fill chips wrap at 390 px, so the row's label sits with the first line, not centred between two. */
const fillRow: CSSProperties = { ...rowLine, alignItems: 'flex-start' }
const fillChips: CSSProperties = { ...bgChoices, flexWrap: 'wrap', justifyContent: 'flex-end' }

/** The motion row is a block: five chips wrap at phone width, and the speed rides its label line. */
const fillMotionRow: CSSProperties = { ...rowLine, flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '8px 12px' }
const fillMotionHead: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }
const fillSpeedGroup: CSSProperties = { display: 'flex', alignItems: 'center', gap: 6 }
const fillMotionChips: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 6 }


const rowLabel: CSSProperties = { fontSize: 12, color: COVER_COLOURS.muted }
const rowValue: CSSProperties = { fontFamily: 'var(--cover-mono)', fontSize: 12, color: COVER_COLOURS.ui }

const note: CSSProperties = { margin: 0, fontSize: 12, color: COVER_COLOURS.mutedDeep, lineHeight: 1.5 }

/** One stored finding: the piece in mono, then what it missed by, wrapping under it on a narrow sheet. */
const findingList: CSSProperties = { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }
const findingLine: CSSProperties = { display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.5 }
const findingPiece: CSSProperties = { flex: 'none', fontFamily: 'var(--cover-mono)', color: COVER_COLOURS.ui }
const findingDetail: CSSProperties = { color: COVER_COLOURS.mutedDeep }

const layerRow: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 12px',
  borderRadius: coverRadius('small'),
  border: '1px solid transparent',
  background: 'rgba(237,234,228,.04)',
  color: COVER_COLOURS.ui,
  fontFamily: 'inherit',
  cursor: 'pointer',
  textAlign: 'left',
}

const layerName: CSSProperties = { fontSize: 13, fontWeight: 600, minWidth: 90 }
const layerId: CSSProperties = { marginLeft: 'auto', fontFamily: 'var(--cover-mono)', fontSize: 11, color: COVER_COLOURS.mutedDeep }

const editHead: CSSProperties = { display: 'flex', alignItems: 'baseline', gap: 10 }

const select: CSSProperties = {
  height: TOUCH_FLOOR,
  padding: '0 8px',
  border: '1px solid rgba(237,234,228,.2)',
  borderRadius: coverRadius('small'),
  background: 'rgba(237,234,228,.06)',
  color: COVER_COLOURS.ui,
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  colorScheme: 'dark',
}

const sheetButton: CSSProperties = { ...barBase, alignSelf: 'flex-start', padding: '0 16px' }

/* The one destructive control: orange text is enough, an orange border made it a second primary. */
const dangerButton: CSSProperties = {
  ...barBase,
  alignSelf: 'flex-start',
  padding: '0 16px',
  color: COVER_COLOURS.orange,
}

const panelHead: CSSProperties = { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }

const pieceGrid: CSSProperties = { display: 'grid', gap: 12 }

const pieceTile: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 10,
  /* 128, not 132: at 390 x 844 and on the desktop mock the six tiles and the line under them fit the body
     (348 of 348) instead of opening behind a scrollbar. A 360 x 751 phone is still tall enough to scroll. */
  minHeight: 128,
  padding: '12px 8px',
  border: '1px solid rgba(237,234,228,.12)',
  borderRadius: coverRadius('medium'),
  background: 'rgba(237,234,228,.04)',
  color: COVER_COLOURS.ui,
  fontFamily: 'inherit',
  cursor: 'pointer',
}

const pieceArt: CSSProperties = { display: 'grid', placeItems: 'center', width: 52, height: 52 }
const pieceName: CSSProperties = { fontSize: 12, color: COVER_COLOURS.muted }

/** The Shows chips: wrapped, 44 px tall, one pressed at a time. */
const bindRow: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 }
const bindChip: CSSProperties = {
  height: TOUCH_FLOOR,
  padding: '0 12px',
  border: '1px solid rgba(237,234,228,.2)',
  borderRadius: coverRadius('pill'),
  background: 'transparent',
  color: COVER_COLOURS.muted,
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  cursor: 'pointer',
}
const bindChipOn: CSSProperties = {
  ...bindChip,
  borderColor: COVER_COLOURS.orange,
  background: 'rgba(255,92,48,.16)',
  color: COVER_COLOURS.ui,
}

/** One gesture's row: the name, then the effect and the thing it acts on, wrapping on a narrow phone. */
const gestureLine: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  flexWrap: 'wrap',
}

/** A written rule: the sentence the sheet shows, and the one control that removes it. */
const ruleLine: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  padding: '8px 10px',
  border: '1px solid rgba(237,234,228,.12)',
  borderRadius: coverRadius('small'),
  background: 'rgba(237,234,228,.03)',
}
const ruleText: CSSProperties = {
  fontFamily: 'var(--cover-mono)',
  fontSize: 11,
  lineHeight: 1.4,
  color: COVER_COLOURS.ui,
}
const problemText: CSSProperties = { margin: 0, fontSize: 11, lineHeight: 1.45, color: COVER_COLOURS.orange }
const tinyGhost: CSSProperties = {
  height: 32,
  padding: '0 10px',
  border: '1px solid rgba(237,234,228,.16)',
  borderRadius: coverRadius('small'),
  background: 'transparent',
  color: COVER_COLOURS.muted,
  fontFamily: 'inherit',
  fontSize: 11,
  cursor: 'pointer',
}
const slider: CSSProperties = { flex: 1, minWidth: 120, accentColor: COVER_COLOURS.orange, height: 24 }
const fieldInput: CSSProperties = { ...select, width: 88 }
