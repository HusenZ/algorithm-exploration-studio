// Small inline icons (no icon library, so the app works fully offline).

const base = { width: 18, height: 18, viewBox: '0 0 24 24', 'aria-hidden': true } as const

export const PlayIcon = () => (
  <svg {...base} fill="currentColor">
    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
  </svg>
)

export const PauseIcon = () => (
  <svg {...base} fill="currentColor">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
)

export const StepForwardIcon = () => (
  <svg {...base} fill="currentColor">
    <path d="M6 6.5v11a1 1 0 0 0 1.5.86l8-5.5a1 1 0 0 0 0-1.72l-8-5.5A1 1 0 0 0 6 6.5Z" />
    <rect x="16.5" y="5.5" width="2.5" height="13" rx="1" />
  </svg>
)

export const StepBackIcon = () => (
  <svg {...base} fill="currentColor">
    <path d="M18 6.5v11a1 1 0 0 1-1.5.86l-8-5.5a1 1 0 0 1 0-1.72l8-5.5A1 1 0 0 1 18 6.5Z" />
    <rect x="5" y="5.5" width="2.5" height="13" rx="1" />
  </svg>
)

export const ResetIcon = () => (
  <svg {...base} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12a8 8 0 1 0 2.34-5.66" />
    <path d="M4 4v4h4" />
  </svg>
)

export const EndIcon = () => (
  <svg {...base} fill="currentColor">
    <path d="M4 6.5v11a1 1 0 0 0 1.5.86L12 13.9v3.6a1 1 0 0 0 1.5.86l6.5-5.5a1 1 0 0 0 0-1.72l-6.5-5.5A1 1 0 0 0 12 6.5v3.6L5.5 5.64A1 1 0 0 0 4 6.5Z" />
  </svg>
)

export const CheckIcon = () => (
  <svg {...base} width={14} height={14} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
    <path d="m5 12 5 5 9-10" />
  </svg>
)

export const LogoMark = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="7" className="fill-slate-800" />
    <rect x="6" y="18" width="4" height="8" rx="1" className="fill-slate-500" />
    <rect x="12" y="12" width="4" height="14" rx="1" className="fill-amber-400" />
    <rect x="18" y="8" width="4" height="18" rx="1" className="fill-amber-400" />
    <rect x="24" y="15" width="4" height="11" rx="1" className="fill-slate-500" />
  </svg>
)
