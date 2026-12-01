/** The data surface is local-first. Network sources are not part of v1. */
export type DataSourceId =
  | 'battery'
  | 'clock'
  | 'media'
  | 'notifications'
  | 'device'
  | 'apps'
  | 'usage'
  | 'calendar'
  | 'batteryHealth'
  | 'worldclock'
  | 'weather'
  | 'static'
  | `plugin:${string}`

export type DataPermission =
  | 'READ_CALENDAR'
  | 'PACKAGE_USAGE_STATS'
  | 'NOTIFICATION_LISTENER'
  | 'ACCESS_NETWORK_STATE'
  | 'BLUETOOTH_CONNECT'
  | 'POLICY_ACCESS'
  | 'USAGE_ACCESS'

export type DataFailure = 'denied' | 'unavailable' | 'error'

export interface DataValue<T> {
  /** null is a real unknown state; it must never become a plausible number. */
  value: T | null
  at: number
  error?: string
}

export interface DataSource<T = unknown> {
  id: DataSourceId
  permission: DataPermission | null
  refreshMs?: number
  read(): Promise<DataValue<T>>
  subscribe?(onChange: (value: DataValue<T>) => void): () => void
  fallback(reason: DataFailure): DataValue<T>
}

export interface DataRegistry {
  register<T>(source: DataSource<T>): void
  get<T = unknown>(id: DataSourceId): DataSource<T> | null
  list(): readonly DataSourceId[]
}

export interface DataBindingRequest {
  source: DataSourceId
  field: string
  aggregate?: 'count' | 'next' | 'sum' | 'latest' | 'top'
  format?: 'number' | 'percent' | 'time' | 'relative' | 'duration' | 'text'
  decimals?: number
  prefix?: string
  suffix?: string
}

export interface RefreshPolicy {
  intervalMs: number
  onResume: boolean
  onVisibility: boolean
}

export interface DataSubscription {
  unsubscribe(): void
}
