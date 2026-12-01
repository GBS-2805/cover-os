import { Sparkles } from 'lucide-react'
import { useState } from 'react'

import { AppHeader } from '../components/ui'
import { CanvasEditor } from '../layout/CanvasEditor'
import { useOS } from '../store'
import type { AppProps } from '../types'

/**
 * L1: Layout is an entry surface, not an editor.
 *
 * It has one job — hand the user to the canvas editor, which owns the layout
 * document, its drag/resize gestures and its persistence. The old widget-stack
 * editor lives in L2 now, so nothing here reorders, adds or removes widgets.
 */
export function LayoutApp({ close }: AppProps) {
  const { surface } = useOS()
  const [canvasOpen, setCanvasOpen] = useState(false)

  return (
    <div className="app layout-app" data-layout-entry={canvasOpen ? 'canvas' : 'idle'}>
      <AppHeader
        title={surface === 'main' ? 'Inner layout' : 'Cover layout'}
        subtitle={`Compose the ${surface === 'main' ? 'foldable display' : 'FlexWindow'}`}
        onBack={close}
        right={
          <button type="button" className="layout-done" onClick={close}>
            Done
          </button>
        }
      />
      <div className="app-scroll layout-scroll">
        {canvasOpen ? (
          <CanvasEditor surface={surface} onClose={() => setCanvasOpen(false)} />
        ) : (
          <section className="layout-section" data-edit-layout-entry>
            <header className="layout-section-head">
              <div>
                <h2>Edit layout</h2>
                <p>The home screen is a document. Open the canvas to move and resize its layers.</p>
              </div>
            </header>
            <button type="button" className="layout-edit-entry" data-edit-layout onClick={() => setCanvasOpen(true)}>
              <Sparkles size={22} />
              <span>Edit layout</span>
              <small>Drag and resize on the canvas</small>
            </button>
          </section>
        )}
      </div>
    </div>
  )
}
