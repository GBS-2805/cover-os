import type { ScreenId, Surface } from './documents'

export type Panel = 'quick' | 'notifications' | 'media'
export type ToggleTarget = 'wifi' | 'bluetooth' | 'dnd' | 'flashlight' | 'rotation'

export type Action =
  | { kind: 'open'; appId?: string; packageName?: string }
  | { kind: 'deeplink'; url: string }
  | { kind: 'panel'; panel: Panel }
  | { kind: 'toggle'; target: ToggleTarget }
  | { kind: 'intent'; action: string; data?: Record<string, string> }

export interface ActionContext {
  surface: Surface
  screen: ScreenId
  source: 'user' | 'plugin' | 'system'
}

export interface ActionResult {
  ok: boolean
  error?: string
}

export interface ActionDispatcher {
  dispatch(action: Action, context: ActionContext): Promise<ActionResult>
}
