/**
 * The data-visualisation palette.
 *
 * Charts are the one place where colour carries data rather than brand, so
 * they get their own namespace instead of widening the single signal accent
 * (`color.accents`). The split — one UI palette, one data palette, never mixed
 * — follows GitLab Pajamas' data-visualisation guidance (MIT, see NOTICE.md).
 *
 * The values themselves are Lumen's own: five hues generated as OKLCH ramps
 * (11 steps, `500` tuned so it clears 3:1 on both widget surfaces), then
 * checked by `scripts/verify-design.mjs`. The step ranges mirror the rule that
 * matters:
 *
 *   - `50`–`500` clear 3:1 on the dark widget surface (`DATA_VIZ_SURFACES.dark`)
 *   - `600`–`950` clear 3:1 on the light widget surface (`DATA_VIZ_SURFACES.light`)
 *   - `500` clears 3:1 on both, so it is the base step for either mode
 *
 * Sequential data stays inside one hue; categorical data alternates hue and
 * step; divergent data runs cool to warm around a neutral centre that carries
 * a 3:1 border when its fill is too close to the surface (the 500-step border
 * trick from the same guidance).
 */
export const DATA_VIZ = {
  blue: {
    50: '#f3f7fe',
    100: '#e2ecff',
    200: '#c8daff',
    300: '#a0bffe',
    400: '#6a99fe',
    500: '#4a76da',
    600: '#345dba',
    700: '#25499d',
    800: '#19377e',
    900: '#0f265e',
    950: '#051848',
  },
  orange: {
    50: '#fef5ef',
    100: '#ffe6d6',
    200: '#fecfaf',
    300: '#fea86c',
    400: '#e97b13',
    500: '#ba6003',
    600: '#974c03',
    700: '#7b3d00',
    800: '#602e00',
    900: '#461f00',
    950: '#311400',
  },
  aqua: {
    50: '#dcfffe',
    100: '#9ffffe',
    200: '#7af0f0',
    300: '#46d7d7',
    400: '#06b3b3',
    500: '#008e8e',
    600: '#067272',
    700: '#035c5c',
    800: '#034747',
    900: '#013333',
    950: '#002323',
  },
  green: {
    50: '#e5ffe8',
    100: '#bcffc4',
    200: '#a0f1ab',
    300: '#7cd88b',
    400: '#52b566',
    500: '#289344',
    600: '#00782d',
    700: '#006123',
    800: '#004b1a',
    900: '#003610',
    950: '#002508',
  },
  magenta: {
    50: '#fef3f8',
    100: '#ffe2ee',
    200: '#ffc8e0',
    300: '#fe9bcb',
    400: '#df73aa',
    500: '#ba5088',
    600: '#9c386f',
    700: '#82285a',
    800: '#671b46',
    900: '#4c0f32',
    950: '#380423',
  },
} as const

export type DataHue = keyof typeof DATA_VIZ
export type DataStep = keyof (typeof DATA_VIZ)['blue']

/** Ascending lightness. Every lookup goes through this order. */
export const DATA_VIZ_STEPS: readonly DataStep[] = [950, 900, 800, 700, 600, 500, 400, 300, 200, 100, 50]

/** The two widget surfaces the palette is checked against (see the header). */
export const DATA_VIZ_SURFACES = { dark: '#14151c', light: '#f7f5f0' } as const

/**
 * The divergent centre. Its fill is deliberately close to the surface — zero
 * change should read as quiet — so it carries `centreBorder`, which does clear
 * 3:1 and is what the chart draws around the neutral step.
 */
export const DATA_VIZ_CENTRE = {
  light: { fill: '#d8d6d0', border: '#6f7076' },
  dark: { fill: '#3a3b44', border: '#8a8c94' },
} as const

/** Categorical order. Blue is always first; hue is never the only cue. */
export const DATA_VIZ_HUE_ORDER: readonly DataHue[] = ['blue', 'orange', 'aqua', 'green', 'magenta']

/**
 * Status meaning is carried by text first. Green/magenta is preferred over
 * green/red, which is ambiguous under the most common colour-vision variants.
 */
export const DATA_VIZ_STATUS = { good: 'green', danger: 'magenta' } as const
