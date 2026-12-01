import { AnimatePresence, motion } from 'motion/react'

import { motionTransition } from '../lib/motion'
import { useOS } from '../store'
import { MediaPanel, NotificationPanel, QuickPanel } from './panels'

export function PanelLayer() {
  const { panel, setPanel } = useOS()

  return (
    <AnimatePresence>
      {panel !== 'none' && (
        <motion.div
          className="panel-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={motionTransition('panel')}
        >
          <button type="button" className="panel-scrim" onClick={() => setPanel('none')} aria-label="Close panel" />
          <motion.div
            className="panel-holder"
            initial={{ y: '-7%', opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '-8%', opacity: 0 }}
            transition={motionTransition('panel')}
          >
            {panel === 'quick' ? <QuickPanel /> : panel === 'media' ? <MediaPanel /> : <NotificationPanel />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
