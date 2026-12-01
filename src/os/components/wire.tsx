export function WireCircle() {
  return (
    <>
      <svg viewBox="0 0 100 100" className="wire-circle" aria-hidden>
        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="0.6" />
        <circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="0.6" />
        <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="0.6" />
        <path d="M50 4 A46 46 0 0 1 96 50" fill="none" stroke="currentColor" strokeOpacity="0.8" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span className="wire-dot" />
    </>
  )
}
