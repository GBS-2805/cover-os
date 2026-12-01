import type { AppDef, OSNotification } from '../types'

/** Resolve the app chrome for a notification. Native notifications come from
 * packages that may not be launchable rows, so fall back to the real icon and
 * app label reported by Android rather than dropping them. */
export function appForNotification(notification: OSNotification, apps: AppDef[]): AppDef {
  const found = apps.find((app) => app.id === notification.appId)
  if (found) return found
  return {
    id: notification.appId,
    name: notification.appName ?? notification.packageName ?? 'Notification',
    iconUrl: notification.iconUrl ?? null,
    gradient: ['#3A4151', '#141821'],
    category: 'Notifications',
  }
}
