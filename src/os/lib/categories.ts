import type { AppDef, Settings } from '../types'

/** Display order for the drawer. Anything unknown sorts alphabetically after
 * the known groups, and “Other” always stays last. */
export const CATEGORY_ORDER = [
  'Essentials',
  'Communication',
  'People',
  'Social',
  'Media',
  'Capture',
  'Sound',
  'Games',
  'Productivity',
  'Tools',
  'Finance',
  'Shopping',
  'Travel',
  'Health',
  'Wellbeing',
  'Utilities',
  'Personalize',
  'System',
  'Other',
]

const RULES: { category: string; match: RegExp }[] = [
  { category: 'System', match: /(settings|system ui|launcher|sim toolkit|software update|security|permission|play services|com\.android\.(settings|systemui|permissioncontroller))/ },
  { category: 'Communication', match: /(messag|whatsapp|telegram|signal|discord|slack|teams|mail|gmail|outlook|phone|dialer|contacts|sms)/ },
  { category: 'Social', match: /(instagram|facebook|twitter|tiktok|snapchat|reddit|linkedin|threads|mastodon|pinterest|social|com\.x\.android)/ },
  { category: 'Capture', match: /(camera|photos|gallery|scanner)/ },
  { category: 'Media', match: /(youtube|netflix|spotify|music|video|podcast|twitch|hulu|disney|prime video|player|cinema|\btv\b|radio)/ },
  { category: 'Games', match: /(game|gaming|unity|minecraft|pubg|fortnite|candy crush|play games)/ },
  { category: 'Finance', match: /(bank|wallet|paypal|venmo|revolut|monzo|stripe|\bpay\b|finance|credit|com\.google\.android\.apps\.wallet)/ },
  { category: 'Shopping', match: /(amazon|ebay|shop|store|etsy|temu|shein|marketplace|cart)/ },
  { category: 'Travel', match: /(maps|uber|lyft|airbnb|booking|flight|airline|transit|travel|hotel|train)/ },
  { category: 'Productivity', match: /(docs|drive|calendar|notes|keep|notion|office|word|excel|powerpoint|pdf|files|dropbox|todo|tasks|productiv)/ },
  { category: 'Health', match: /(health|fitness|\bfit\b|sleep|workout|strava|medical|step)/ },
  { category: 'Utilities', match: /(calculator|clock|weather|file manager|vpn|browser|chrome|firefox|edge|compass|flashlight|measure|utility|tool|cleaner)/ },
]

/** Categorize an installed app from its label and package, with no user setup.
 * Built-in Lumen and demo apps keep the category declared in their registry. */
export function autoCategory(label: string, packageName = ''): string {
  const haystack = `${label} ${packageName}`.toLowerCase().replace(/[._]/g, ' ')
  for (const rule of RULES) {
    if (rule.match.test(haystack)) return rule.category
  }
  return 'Other'
}

export function categoryOf(app: AppDef): string {
  if (app.packageName) return autoCategory(app.name, app.packageName)
  return app.category || 'Other'
}

export function categoryLabel(key: string, s: Pick<Settings, 'categoryNames'>): string {
  return s.categoryNames?.[key]?.trim() || key
}

export interface CategoryGroup {
  key: string
  label: string
  apps: AppDef[]
  disabled: boolean
}

/** Visible apps grouped into categories. A disabled category does not make its
 * apps unreachable: they fold into Other, so the drawer always lists everything. */
export function groupApps(apps: AppDef[], s: Pick<Settings, 'hidden' | 'categoryNames' | 'disabledCategories'>): CategoryGroup[] {
  const buckets = new Map<string, AppDef[]>()
  for (const app of apps) {
    if (s.hidden.includes(app.id)) continue
    const raw = categoryOf(app)
    const key = raw !== 'Other' && s.disabledCategories?.includes(raw) ? 'Other' : raw
    buckets.set(key, [...(buckets.get(key) ?? []), app])
  }
  return [...buckets.entries()]
    .map(([key, categoryApps]) => ({
      key,
      label: categoryLabel(key, s),
      apps: categoryApps.sort((a, b) => a.name.localeCompare(b.name)),
      disabled: s.disabledCategories?.includes(key) ?? false,
    }))
    .sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a.key)
      const bi = CATEGORY_ORDER.indexOf(b.key)
      if (ai === -1 && bi === -1) return a.label.localeCompare(b.label)
      if (ai === -1) return 1
      if (bi === -1) return -1
      return ai - bi
    })
}

export interface CategorySummary {
  key: string
  label: string
  count: number
  disabled: boolean
}

/** Every category represented by an installed app, including a zero count for
 * groups whose apps are all hidden, so the user can always re-enable them. */
export function categorySummary(
  apps: AppDef[],
  s: Pick<Settings, 'hidden' | 'categoryNames' | 'disabledCategories'>,
): CategorySummary[] {
  const counts = new Map<string, number>()
  for (const app of apps) {
    const key = categoryOf(app)
    if (!counts.has(key)) counts.set(key, 0)
    if (!s.hidden.includes(app.id)) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([key, count]) => ({
      key,
      label: categoryLabel(key, s),
      count,
      disabled: s.disabledCategories?.includes(key) ?? false,
    }))
    .sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a.key)
      const bi = CATEGORY_ORDER.indexOf(b.key)
      if (ai === -1 && bi === -1) return a.label.localeCompare(b.label)
      if (ai === -1) return 1
      if (bi === -1) return -1
      return ai - bi
    })
}
