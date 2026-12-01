/**
 * L2 data: turning a binding into display text with honest states.
 *
 * A widget layer renders from its document; the document never contains a
 * value, only a binding. `resolveBinding` is the one place that decides what a
 * binding shows when the source is loading, empty, broken or simply missing the
 * field — the four states the L2 exit requires, each observable in the DOM.
 */
import type { Binding } from '../contracts/documents'

export type WidgetState = 'loading' | 'empty' | 'error' | 'ready'

export interface WidgetSnapshot {
  state: WidgetState
  /** Flat values keyed by binding field, e.g. `{ tempC: 18 }`. */
  values: Readonly<Record<string, unknown>>
  /** Row sets for list/chart bindings. */
  rows?: readonly Readonly<Record<string, unknown>>[]
  /** Shown for `empty` and `error`; never invented for `ready`. */
  message?: string
}

export const READY: WidgetState = 'ready'

export function snapshot(state: WidgetState, values: WidgetSnapshot['values'] = {}, extra: Partial<WidgetSnapshot> = {}): WidgetSnapshot {
  return { state, values, ...extra }
}

function aggregateValue(binding: Binding, snapshotValue: WidgetSnapshot): unknown {
  const rows = snapshotValue.rows ?? []
  switch (binding.aggregate) {
    case 'count':
      return rows.length
    case 'sum':
      return rows.reduce((total, row) => total + Number(row[binding.field] ?? 0), 0)
    case 'next':
      return rows[0]?.[binding.field]
    case 'latest':
      return rows[rows.length - 1]?.[binding.field]
    case 'top':
      return rows.reduce<unknown>((best, row) => (Number(row[binding.field] ?? 0) > Number(best ?? 0) ? row[binding.field] : best), undefined)
    default:
      return snapshotValue.values[binding.field]
  }
}

function formatNumber(value: number, decimals: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/** Formatting never guesses: an unparseable value falls back to the binding. */
export function formatValue(binding: Binding, raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return binding.fallback ?? '—'
  const decimals = binding.decimals ?? 0
  const number = typeof raw === 'number' ? raw : Number(raw)
  let body: string
  switch (binding.format) {
    case 'percent':
      body = Number.isFinite(number) ? `${formatNumber(number * 100, decimals)}%` : String(raw)
      break
    case 'number':
      body = Number.isFinite(number) ? formatNumber(number, decimals) : String(raw)
      break
    case 'time': {
      const date = raw instanceof Date ? raw : new Date(String(raw))
      body = Number.isNaN(date.getTime()) ? String(raw) : date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
      break
    }
    case 'relative': {
      const date = raw instanceof Date ? raw : new Date(String(raw))
      if (Number.isNaN(date.getTime())) body = String(raw)
      else {
        const minutes = Math.round((date.getTime() - Date.now()) / 60_000)
        body = Math.abs(minutes) < 60 ? `${minutes}m` : `${Math.round(minutes / 60)}h`
      }
      break
    }
    case 'duration':
      body = Number.isFinite(number) ? `${Math.floor(number / 60)}:${String(Math.floor(number % 60)).padStart(2, '0')}` : String(raw)
      break
    default:
      body = String(raw)
  }
  return `${binding.prefix ?? ''}${body}${binding.suffix ?? ''}`
}

export function resolveBinding(binding: Binding, snapshotValue: WidgetSnapshot): string {
  const value = aggregateValue(binding, snapshotValue)
  return formatValue(binding, value)
}

/** Rows a list block can draw, already trimmed to its row count. */
export function resolveRows(_binding: Binding, snapshotValue: WidgetSnapshot, rows: number): readonly Readonly<Record<string, unknown>>[] {
  return (snapshotValue.rows ?? []).slice(0, rows)
}

/** A binding is hidden only when its `visibleWhen` rule fails. */
export function bindingVisible(binding: Binding, snapshotValue: WidgetSnapshot): boolean {
  const when = binding.visibleWhen
  if (!when) return true
  const actual = snapshotValue.values[when.field]
  switch (when.op) {
    case 'eq':
      return actual === when.value
    case 'neq':
      return actual !== when.value
    case 'gt':
      return Number(actual) > Number(when.value)
    case 'lt':
      return Number(actual) < Number(when.value)
    default:
      return true
  }
}
