import type { ReactNode } from 'react'

interface PanelProps {
  title: string
  /** Optional richer heading content; `title` is still used as the accessible name. */
  heading?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function Panel({ title, heading, actions, children, className = '' }: PanelProps) {
  return (
    <section aria-label={title} className={`min-w-0 rounded-xl border border-slate-800 bg-slate-900/60 ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-100">{heading ?? title}</h2>
        {actions}
      </header>
      <div className="p-4">{children}</div>
    </section>
  )
}
