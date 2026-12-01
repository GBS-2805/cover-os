import { categoryLabel, categoryOf } from './categories'
import type { AppDef, Settings } from '../types'

export interface SettingsAction {
  id: string
  label: string
  detail: string
  section: string
  keywords: string
}

/** Settings destinations that can be found and opened from global search. */
export const SETTINGS_ACTIONS: SettingsAction[] = [
  {
    id: 'appearance',
    label: 'Theme, accent & wallpaper',
    detail: 'Settings · Appearance',
    section: 'settings-customization',
    keywords: 'theme accent colour color wallpaper background dim dark light image',
  },
  {
    id: 'home-grid',
    label: 'Home grid, icons & labels',
    detail: 'Settings · Home screen',
    section: 'settings-home',
    keywords: 'grid columns density icon size labels dock folders home screen',
  },
  {
    id: 'drawer',
    label: 'Drawer categories & hidden apps',
    detail: 'Settings · App drawer',
    section: 'settings-home',
    keywords: 'drawer category categories auto group rename disable hide hidden restore apps',
  },
  {
    id: 'lock',
    label: 'Lock screen & clock',
    detail: 'Settings · Lock screen',
    section: 'settings-lock',
    keywords: 'lock clock seconds 24 hour always on aod widgets',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    detail: 'Settings · Notifications',
    section: 'settings-notifications',
    keywords: 'notification notifications style cards compact clear do not disturb',
  },
  {
    id: 'quick',
    label: 'Quick settings & connectivity',
    detail: 'Settings · Quick settings',
    section: 'settings-quick',
    keywords: 'quick settings tiles wifi wi-fi bluetooth dnd airplane battery flashlight network',
  },
  {
    id: 'device',
    label: 'Default launcher & permissions',
    detail: 'Settings · Device access',
    section: 'settings-device',
    keywords: 'default launcher home app notification access bluetooth permission android',
  },
  {
    id: 'about',
    label: 'About Lumen',
    detail: 'Settings · About',
    section: 'settings-about',
    keywords: 'about version build canvas device display',
  },
]

export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function score(text: string, query: string): number {
  const value = normalize(text)
  if (!value || !query) return 0
  if (value === query) return 100
  if (value.startsWith(query)) return 80
  if (value.split(/[^a-z0-9]+/).some((word) => word.startsWith(query))) return 60
  if (value.includes(query)) return 40
  return 0
}

export function searchApps(
  apps: AppDef[],
  s: Pick<Settings, 'hidden' | 'categoryNames'>,
  rawQuery: string,
): AppDef[] {
  const query = normalize(rawQuery)
  if (!query) return []
  return apps
    .filter((app) => !s.hidden.includes(app.id))
    .map((app) => {
      const category = categoryOf(app)
      const appScore = Math.max(score(app.name, query), score(categoryLabel(category, s), query) - 10)
      return { app, score: appScore }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.app.name.localeCompare(b.app.name))
    .map((entry) => entry.app)
}

export function searchSettings(rawQuery: string): SettingsAction[] {
  const query = normalize(rawQuery)
  if (!query) return []
  return SETTINGS_ACTIONS.map((action) => ({
    action,
    score: Math.max(score(action.label, query), score(action.keywords, query) - 10),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.action.label.localeCompare(b.action.label))
    .map((entry) => entry.action)
}
