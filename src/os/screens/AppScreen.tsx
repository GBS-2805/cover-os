import { GestureBar } from '../components/chrome'
import { StatusBar } from '../components/StatusBar'
import { useOS } from '../store'

export function AppScreen({ appId, onClose }: { appId: string; onClose?: () => void }) {
  const { apps, back } = useOS()
  const app = apps.find((candidate) => candidate.id === appId)
  if (!app) return null
  const Component = app.component
  if (!Component) return null
  const close = onClose ?? back

  return (
    <div className={`screen app-host app-${app.id}`}>
      <StatusBar />
      <Component close={close} />
      <GestureBar onHome={close} />
    </div>
  )
}
