import type { EventType } from '../api/types'
import type { BarRole } from './stepView'

// Full class names are spelled out so Tailwind can find them when scanning sources.

export const EVENT_STYLES: Record<EventType, { label: string; badge: string; fill: string }> = {
  compare: { label: 'Compare', badge: 'bg-amber-400/15 text-amber-300 ring-amber-400/40', fill: 'fill-amber-400' },
  swap: { label: 'Swap', badge: 'bg-rose-400/15 text-rose-300 ring-rose-400/40', fill: 'fill-rose-400' },
  write: { label: 'Write', badge: 'bg-violet-400/15 text-violet-300 ring-violet-400/40', fill: 'fill-violet-400' },
  select: { label: 'Select', badge: 'bg-sky-400/15 text-sky-300 ring-sky-400/40', fill: 'fill-sky-400' },
  partition: { label: 'Partition', badge: 'bg-cyan-400/15 text-cyan-300 ring-cyan-400/40', fill: 'fill-cyan-500' },
  found: { label: 'Found', badge: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40', fill: 'fill-emerald-400' },
  not_found: { label: 'Not found', badge: 'bg-orange-400/15 text-orange-300 ring-orange-400/40', fill: 'fill-orange-400' },
  complete: { label: 'Complete', badge: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40', fill: 'fill-emerald-500' },
}

export const ROLE_FILL: Record<BarRole, string> = {
  compare: 'fill-amber-400',
  swap: 'fill-rose-400',
  write: 'fill-violet-400',
  select: 'fill-sky-400',
  found: 'fill-emerald-400',
  final: 'fill-emerald-500',
}

export const ROLE_CHIP: Record<BarRole, string> = {
  compare: 'bg-amber-400 text-slate-950',
  swap: 'bg-rose-400 text-slate-950',
  write: 'bg-violet-400 text-slate-950',
  select: 'bg-sky-400 text-slate-950',
  found: 'bg-emerald-400 text-slate-950',
  final: 'bg-emerald-500 text-slate-950',
}

export const LEGEND: { label: string; swatch: string }[] = [
  { label: 'Compared', swatch: 'bg-amber-400' },
  { label: 'Swapped', swatch: 'bg-rose-400' },
  { label: 'Written', swatch: 'bg-violet-400' },
  { label: 'Selected', swatch: 'bg-sky-400' },
  { label: 'Found / final', swatch: 'bg-emerald-400' },
  { label: 'In final position', swatch: 'bg-emerald-700' },
  { label: 'Active range', swatch: 'bg-cyan-400/30 ring-1 ring-cyan-400/60' },
]
