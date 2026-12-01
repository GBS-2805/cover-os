/**
 * P9: `a11y.targets` — the tap-target floor, measured at runtime.
 *
 * The row said "sizes are counted by verify:os, not checked at runtime": the gate counted 44 px in the source
 * and nothing ever measured a rendered surface. This module is that measurement, and it is the same one on
 * both screens — one selector, one floor, and the smaller edge of a target deciding it.
 *
 * Each surface carries its own floor in its own document (`ThemeDoc.a11y.targets` on main, `CoverDoc.targets`
 * on the cover) and mounts the audit on its own root. An element belongs to its nearest `[data-target-audit]`
 * ancestor, so the cover's face, which draws inside the main shell, reports its own controls exactly once.
 */

/** The floor this build ships, in px: the same 44 the cover's geometry and verify:os use. */
export const TARGET_FLOOR = 44

/** The range an editor may move the floor through: below 32 stops being a phone target, above 64 is a lie. */
export const TARGET_FLOOR_LIMITS = { min: 32, max: 64 } as const

/** What counts as a target: the elements a finger is asked to hit. */
export const TARGET_SELECTOR = [
  'a[href]',
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  '[role="button"]',
  '[role="tab"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="menuitem"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/** What one surface's audit found. `smallest` is 0 when there is nothing to measure. */
export interface TargetAudit {
  floor: number
  count: number
  smallest: number
  below: number
  /** The frame's rendered scale when the audit ran: 1 on the device, ~0.41 in a 390 px preview. */
  scale: number
}

/**
 * The frame's rendered scale.
 *
 * The OS lays itself out at its design width and then transforms that canvas to fit the window, so a 390 px preview
 * draws the same 948 px canvas at 0.41 and every box on screen shrinks with it. A target's size belongs to the
 * canvas, not to the window shape: a 44 px button is 44 px on the panel whether the preview shows it at 44 or 18.
 *
 * The layout width ignores transforms while the border box includes them, so their ratio is the scale — 1 when the
 * canvas is drawn at its own size, which is every case on the device itself.
 */
export function renderedScale(root: Element): number {
  const layout = (root as HTMLElement).offsetWidth
  const box = root.getBoundingClientRect().width
  if (!layout || !box) return 1
  const scale = box / layout
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}

/** The floor a document carries: a whole number inside the range, and 44 for an absent or unusable value. */
export function targetFloor(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return TARGET_FLOOR
  return Math.min(TARGET_FLOOR_LIMITS.max, Math.max(TARGET_FLOOR_LIMITS.min, Math.round(value)))
}

/**
 * Measure every target in a root on its smaller edge.
 *
 * Skipped: anything inside `[inert]` (the shell marks the screen inert while an editor is over it), anything
 * `aria-hidden`, anything with no painted box, and anything that belongs to a nested audit root.
 */
export function measureTargets(root: ParentNode, floor: number = TARGET_FLOOR): TargetAudit {
  const limit = targetFloor(floor)
  const scale = renderedScale(root as Element)
  const audit: TargetAudit = { floor: limit, count: 0, smallest: 0, below: 0, scale }
  for (const candidate of Array.from(root.querySelectorAll(TARGET_SELECTOR))) {
    if (candidate.closest('[inert]')) continue
    if (candidate.getAttribute('aria-hidden') === 'true') continue
    if (candidate.closest('[data-target-audit]') !== root) continue
    const box = candidate.getBoundingClientRect()
    if (box.width <= 0 || box.height <= 0) continue
    /* Device px: the canvas the frame was drawn at, whatever the preview scaled it to. */
    const edge = Math.round(Math.min(box.width, box.height) / scale)
    audit.count += 1
    if (audit.smallest === 0 || edge < audit.smallest) audit.smallest = edge
    if (edge < limit) audit.below += 1
  }
  return audit
}
