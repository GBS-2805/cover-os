/**
 * Wire the L1 composition renderer into the shell's one entry point.
 *
 * Imported by `OsRoot` so the registration happens before any surface asks
 * `composeEntry`. The renderer declares the inner display only: the cover's
 * compose path is the ported face (`cover/register.ts`), which paints its own
 * document, so this renderer never claims the cover.
 */
import { registerCompositionRenderer } from '../compose'
import { layoutScreenNode } from './render'

export const LAYOUT_RENDERER_ID = 'layout-document'

registerCompositionRenderer(LAYOUT_RENDERER_ID, {
  surfaces: ['main'],
  render: (layout, screen) => layoutScreenNode(layout, screen),
})
