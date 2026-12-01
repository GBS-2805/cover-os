import { useOS } from '../store'
import { Wallpaper } from './Wallpaper'

const PREVIEW_APPS = ['Phone', 'Camera', 'Messages', 'Music', 'Maps', 'Clock', 'Notes', 'Photos']
const WIDGET_NAMES: Record<string, string> = {
  weather: 'Weather',
  music: 'Now playing',
  calendar: 'Calendar',
  fitness: 'Activity',
  battery: 'Battery',
  quick: 'Quick controls',
  world: 'World clock',
  note: 'Pinned note',
}

export function ThemePreview() {
  const { s, surface } = useOS()
  const radius =
    s.iconShape === 'circle' ? '50%' : s.iconShape === 'square' ? '8px' : s.iconShape === 'rounded' ? '16px' : 'var(--tile-radius)'
  const widgets = s.homeWidgets.length ? s.homeWidgets : ['weather']

  return (
    <section
      className="theme-preview-card"
      aria-label="Live theme preview"
      data-theme-preview
      data-preview-surface={surface}
      data-preview-accent={s.accent}
      data-preview-wallpaper={s.wallpaper}
      data-preview-icon-shape={s.iconShape}
      data-preview-cols={s.gridCols}
      data-preview-widgets={widgets.join('|')}
    >
      <header className="theme-preview-head">
        <div>
          <p className="settings-label">Live preview</p>
          <strong>{surface === 'main' ? 'Inner screen' : 'Cover screen'}</strong>
        </div>
        <span>{s.gridCols} × 2</span>
      </header>
      <div className="theme-preview-screen">
        <Wallpaper id={s.wallpaper} dim={s.wallDim} custom={s.customWallpaper} />
        <div className="theme-preview-status">
          <span>9:41</span>
          <span>5G · 78%</span>
        </div>
        <div className="theme-preview-widget">
          <span>{WIDGET_NAMES[widgets[0]] ?? widgets[0]}</span>
          <strong>{s.time24 ? '21:41' : '9:41'}</strong>
          <small>{widgets.length > 1 ? `1 of ${widgets.length} · swipe for ${WIDGET_NAMES[widgets[1]] ?? widgets[1]}` : 'Only widget'}</small>
        </div>
        <div className="theme-preview-grid" style={{ gridTemplateColumns: `repeat(${s.gridCols}, 1fr)` }}>
          {PREVIEW_APPS.slice(0, s.gridCols * 2).map((name) => (
            <div className="theme-preview-app" key={name}>
              <span className="theme-preview-icon" style={{ borderRadius: radius }}>
                {name.slice(0, 1)}
              </span>
              <small>{name}</small>
            </div>
          ))}
        </div>
        <div className="theme-preview-dock">
          {PREVIEW_APPS.slice(0, 4).map((name) => (
            <span className="theme-preview-dock-icon" key={name} style={{ borderRadius: radius }}>
              {name.slice(0, 1)}
            </span>
          ))}
        </div>
      </div>
      <p className="settings-hint">Every change below redraws this preview and the launcher immediately.</p>
    </section>
  )
}
