/**
 * Chart colour resolution.
 *
 * Three sequence types, because sequential, categorical and divergent data
 * need different things from colour:
 *
 *   sequential  one hue, steps away from the surface as the value rises
 *   categorical fixed hue order, alternating hue and step so siblings differ
 *               in lightness as well as hue
 *   divergent   cool to warm around a neutral centre
 *
 * Every step comes from `DATA_VIZ`, which the design gate checks for 3:1
 * against both widget surfaces. This module only chooses steps; it never
 * invents a colour.
 */
import {
  DATA_VIZ,
  DATA_VIZ_CENTRE,
  DATA_VIZ_HUE_ORDER,
  DATA_VIZ_STATUS,
  type DataHue,
  type DataStep,
} from '../contracts/data-viz'

export type ChartMode = 'light' | 'dark'
export type DataSequenceKind = 'sequential' | 'categorical' | 'divergent'

/** Steps that clear 3:1 on the surface of each mode, surface-first. */
const MODE_STEPS: Record<ChartMode, readonly DataStep[]> = {
  light: [500, 600, 700, 800, 900, 950],
  dark: [500, 400, 300, 200, 100, 50],
}

const CATEGORICAL_STEPS: Record<ChartMode, readonly DataStep[]> = {
  light: [500, 600, 700, 800],
  dark: [500, 400, 300, 200],
}

const DIVERGENT_STEPS: Record<ChartMode, readonly DataStep[]> = {
  light: [500, 700, 800, 900],
  dark: [500, 300, 200, 100],
}

export interface DivergentStep {
  fill: string
  /** Present on the neutral centre, whose fill is intentionally low-contrast. */
  border?: string
}

function pick(count: number, steps: readonly DataStep[], min: number, max: number, label: string): DataStep[] {
  if (!Number.isInteger(count) || count < min || count > max) {
    throw new Error(`${label} needs ${min}–${max} steps, received ${count}`)
  }
  if (count === 1) return [steps[0] as DataStep]
  return Array.from({ length: count }, (_, index) => {
    const position = Math.round((index * (steps.length - 1)) / (count - 1))
    return steps[position] as DataStep
  })
}

/** One series, rising from the base step towards the far end of the ramp. */
export function sequentialSequence(count: number, hue: DataHue, mode: ChartMode): string[] {
  return pick(count, MODE_STEPS[mode], 1, 6, 'sequentialSequence').map((step) => DATA_VIZ[hue][step])
}

/**
 * Sibling categories. Hue advances every step; after five categories the
 * step advances too, so the sixth colour is a different lightness of blue
 * rather than a repeat.
 */
export function categoricalSequence(count: number, mode: ChartMode): string[] {
  if (!Number.isInteger(count) || count < 1 || count > DATA_VIZ_HUE_ORDER.length * CATEGORICAL_STEPS[mode].length) {
    throw new Error(`categoricalSequence needs 1–${DATA_VIZ_HUE_ORDER.length * CATEGORICAL_STEPS[mode].length} steps, received ${count}`)
  }
  // Hue advances every step; the step itself alternates too (chevron-skipping),
  // so two neighbouring categories differ in lightness as well as hue.
  // The step advances with every category and wraps every four, so adjacent
  // siblings always differ in lightness; hue and step cycle at 5 and 4, which
  // keeps all 20 combinations distinct.
  return Array.from({ length: count }, (_, index) => {
    const hue = DATA_VIZ_HUE_ORDER[index % DATA_VIZ_HUE_ORDER.length] as DataHue
    const step = CATEGORICAL_STEPS[mode][index % CATEGORICAL_STEPS[mode].length] as DataStep
    return DATA_VIZ[hue][step]
  })
}

/**
 * A range around a centre: orange for positive, blue for negative, neutral in
 * the middle with its 3:1 border, since the centre fill is close to the surface.
 */
export function divergentSequence(count: number, mode: ChartMode): DivergentStep[] {
  if (!Number.isInteger(count) || count < 2 || count > 9) {
    throw new Error(`divergentSequence needs 2–9 steps, received ${count}`)
  }
  const centre = Math.floor(count / 2)
  const steps = DIVERGENT_STEPS[mode]
  const neutral = DATA_VIZ_CENTRE[mode]
  const odd = count % 2 === 1
  return Array.from({ length: count }, (_, index) => {
    if (odd && index === centre) return { fill: neutral.fill, border: neutral.border }
    const distance = Math.max(1, Math.abs(index - centre + (odd ? 0 : 1)))
    const step = steps[Math.min(distance, steps.length - 1)] as DataStep
    const hue: DataHue = index < centre ? 'blue' : 'orange'
    return { fill: DATA_VIZ[hue][step] }
  })
}

/** The three sequences in the order the diagnostics page renders them. */
export function sequencePreview(mode: ChartMode): { kind: DataSequenceKind; label: string; steps: DivergentStep[] }[] {
  return [
    { kind: 'sequential', label: 'Sequential', steps: sequentialSequence(5, 'blue', mode).map((fill) => ({ fill })) },
    { kind: 'categorical', label: 'Categorical', steps: categoricalSequence(5, mode).map((fill) => ({ fill })) },
    { kind: 'divergent', label: 'Divergent', steps: divergentSequence(5, mode) },
  ]
}

/**
 * The `--chart-*` properties OsRoot writes on `.os`, so widgets and future
 * chart renderers read the data palette instead of the signal accent.
 */
export function chartCssVars(mode: ChartMode): Record<string, string> {
  const series = DATA_VIZ_HUE_ORDER.map((hue) => DATA_VIZ[hue][500])
  return {
    '--chart-series-1': series[0] as string,
    '--chart-series-2': series[1] as string,
    '--chart-series-3': series[2] as string,
    '--chart-series-4': series[3] as string,
    '--chart-series-5': series[4] as string,
    '--chart-status-good': DATA_VIZ[DATA_VIZ_STATUS.good][500],
    '--chart-status-danger': DATA_VIZ[DATA_VIZ_STATUS.danger][500],
    '--chart-track': mode === 'light' ? '#dcd9d2' : '#2a2b34',
    '--chart-centre-border': DATA_VIZ_CENTRE[mode].border,
  }
}
