export type PersistSurface = 'cover' | 'main'
export type PersistKind = 'theme' | 'layout' | 'widgets' | 'motion' | 'cover' | 'background'

export const DOCUMENT_KEYS = {
  cover: {
    theme: 'lumen.theme.v1',
    layout: 'lumen.layout.v1',
    widgets: 'lumen.widgets.v1',
    motion: 'lumen.motion.v1',
    cover: 'lumen.cover.v1',
    background: 'lumen.background.v1',
  },
  main: {
    theme: 'lumen.theme.main.v1',
    layout: 'lumen.layout.main.v1',
    widgets: 'lumen.widgets.main.v1',
    motion: 'lumen.motion.main.v1',
    background: 'lumen.background.main.v1',
  },
} as const

export function documentKey(surface: PersistSurface, kind: PersistKind): string {
  const table = DOCUMENT_KEYS[surface] as Record<string, string | undefined>
  const key = table[kind]
  if (!key) throw new Error(`no document key for ${kind} on the ${surface} surface`)
  return key
}

export interface StorageDriver {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
}

export interface DocumentEnvelope<T> {
  v: number
  kind: PersistKind
  surface: PersistSurface
  updatedAt: string
  doc: T
}

export interface DocumentStore {
  read<T>(kind: PersistKind, surface: PersistSurface): T | null
  write<T>(kind: PersistKind, surface: PersistSurface, doc: T): void
  remove(kind: PersistKind, surface: PersistSurface): void
  backup(kind: PersistKind, surface: PersistSurface): string
  restore(backupId: string): void
  listBackups(): readonly BackupRecord[]
}

export interface Migration<T> {
  from: number
  to: number
  migrate(input: unknown): T
}

export interface BackupRecord {
  id: string
  kind: PersistKind
  surface: PersistSurface
  at: string
  bytes: number
}

export type CorruptionPolicy = 'keep-original' | 'restore-backup' | 'reset-with-notice'
