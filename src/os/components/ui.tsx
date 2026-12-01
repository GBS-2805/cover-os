import type { CSSProperties, ReactNode } from 'react'

import type { AppDef } from '../types'

export function AppIcon({ app, size = 'md', badge = 0 }: { app: AppDef; size?: 'sm' | 'md' | 'lg'; badge?: number }) {
  const Icon = app.icon
  const glyph = size === 'lg' ? 42 : size === 'sm' ? 22 : 32
  return (
    <span
      className={`app-icon app-icon-${size} ${app.iconUrl ? 'has-image' : ''}`}
      style={{ '--icon-a': app.gradient[0], '--icon-b': app.gradient[1] } as CSSProperties}
      aria-hidden
    >
      {app.iconUrl ? (
        <img className="app-icon-img" src={app.iconUrl} alt="" draggable={false} />
      ) : Icon ? (
        <Icon size={glyph} strokeWidth={1.7} />
      ) : (
        <span className="app-icon-letter">{app.name.slice(0, 1).toUpperCase()}</span>
      )}
      {badge > 0 && <span className="app-badge">{badge > 9 ? '9+' : badge}</span>}
    </span>
  )
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`ui-row ${className}`}>{children}</div>
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  )
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  label,
  icon,
  valueLabel,
  disabled = false,
  step,
}: {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  label: string
  icon?: ReactNode
  valueLabel?: string
  disabled?: boolean
  step?: number
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <label className={`slider ${disabled ? 'is-disabled' : ''}`} style={{ '--fill': `${pct}%` } as CSSProperties}>
      <span className="slider-head">
        <span className="slider-label">
          {icon}
          {label}
        </span>
        {valueLabel && <span className="slider-value">{valueLabel}</span>}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={value === option.value}
          className={value === option.value ? 'is-on' : ''}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Section({
  title,
  hint,
  children,
  id,
  when = true,
}: {
  title: string
  hint?: string
  children: ReactNode
  id?: string
  when?: boolean
}) {
  if (!when) return null
  return (
    <section className="ui-section" id={id}>
      <header>
        <h3>{title}</h3>
        {hint && <p>{hint}</p>}
      </header>
      <div className="ui-section-body">{children}</div>
    </section>
  )
}

export function SettingsRow({
  title,
  detail,
  right,
  onClick,
  ariaLabel,
}: {
  title: string
  detail?: string
  right?: ReactNode
  onClick?: () => void
  ariaLabel?: string
}) {
  const content = (
    <>
      <span className="settings-row-text">
        <span className="settings-row-title">{title}</span>
        {detail && <span className="settings-row-detail">{detail}</span>}
      </span>
      {right}
    </>
  )
  if (!onClick) return <div className="settings-row">{content}</div>
  return (
    <button type="button" className="settings-row is-button" onClick={onClick} aria-label={ariaLabel}>
      {content}
    </button>
  )
}

export function AppHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string
  subtitle?: string
  onBack: () => void
  right?: ReactNode
}) {
  return (
    <header className="app-head">
      <button type="button" className="round-button" onClick={onBack} aria-label="Back">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <div className="app-head-text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {right}
    </header>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="sheet-layer">
      <button type="button" className="sheet-scrim" aria-label="Close" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="sheet-grip" />
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="round-button" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function Ring({
  value,
  size = 120,
  stroke = 10,
  color = 'var(--accent)',
  track = 'rgba(255,255,255,.14)',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  track?: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="lumen-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * Math.max(0, Math.min(1, value))} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  )
}

export function EmptyState({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <div className="empty">
      <span className="empty-icon">{icon}</span>
      <p className="empty-title">{title}</p>
      <p className="empty-detail">{detail}</p>
    </div>
  )
}
