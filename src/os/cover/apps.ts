/**
 * The apps a cover control may open, as the shell hands them down.
 *
 * Only an id, a label and an optional icon — never the app component. The face and its gate import
 * this module, so it must stay free of the registry's components and stylesheets; `OsRoot` maps the
 * live `apps` list onto it, and `resolveCoverApp` is the one rule both the dock and a block link use.
 */
import type { ReactNode } from 'react'

export interface CoverAppRef {
  id: string
  name: string
  /** The app's icon, already sized; absent falls back to the label's first letter. */
  icon?: ReactNode
}

/** The app a dock slot or a block link names: its id or its label, case-insensitive. */
export function resolveCoverApp(name: string, apps: readonly CoverAppRef[] = []): CoverAppRef | undefined {
  const wanted = name.trim().toLowerCase()
  if (!wanted) return undefined
  return apps.find((app) => app.id.toLowerCase() === wanted || app.name.toLowerCase() === wanted)
}
