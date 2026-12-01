import type { Settings } from '../types'

/** The existing settings object remains the v1 compatibility surface. */
export type SettingsV1 = Readonly<Settings>

export const SETTINGS_V1_VERSION = 1 as const

export const SETTINGS_V1_STORAGE = {
  cover: 'lumen.settings.v1',
  main: 'lumen.settings.main.v1',
} as const

/**
 * Every key the v1 loader must preserve. The compile-time assertion below
 * fails if `Settings` gains a key without an explicit decision here.
 */
export const SETTINGS_V1_KEYS = [
  'theme',
  'themePreset',
  'themeUpgrade',
  'monoEra',
  'accent',
  'accent2',
  'wallpaper',
  'customWallpaper',
  'wallDim',
  'clockFace',
  'clockSeconds',
  'corner',
  'font',
  'iconStyle',
  'iconShape',
  'motion',
  'haptics',
  'time24',
  'gridCols',
  'gridGap',
  'appLabelScale',
  'iconSize',
  'appLabels',
  'showBatteryPct',
  'suggestions',
  'notifStyle',
  'contrast',
  'fontScale',
  'pinHash',
  'pinSalt',
  'lockedApps',
  'privacyGuard',
  'splitLeft',
  'splitRight',
  'splitRatio',
  'splitTarget',
  'gestureUp',
  'gestureDown',
  'groupNotifications',
  'aod',
  'dock',
  'home',
  'hidden',
  'categoryNames',
  'disabledCategories',
  'lockWidgets',
  'homeWidgets',
  'folders',
  'quickTiles',
] as const satisfies readonly (keyof Settings)[]

export type SettingsV1Key = (typeof SETTINGS_V1_KEYS)[number]

type MissingSettingsKey = Exclude<keyof Settings, SettingsV1Key>
const assertAllSettingsKeys: MissingSettingsKey extends never ? true : MissingSettingsKey = true
export { assertAllSettingsKeys }
