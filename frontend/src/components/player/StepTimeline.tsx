import { type MouseEvent, memo, useMemo } from 'react'

import type { EventType, TraceEvent } from '../../api/types'
import { EVENT_STYLES } from '../../lib/eventStyles'

/** One coloured cell per event. Memoised: it only changes when the trace does. */
const EventStrip = memo(function EventStrip({ events }: { events: TraceEvent[] }) {
  return (
    <>
      {events.map((event, k) => (
        <rect key={k} x={k} y={0} width={1} height={12} className={EVENT_STYLES[event.event_type].fill} />
      ))}
    </>
  )
})

interface StepTimelineProps {
  events: TraceEvent[]
  position: number
  onSeek: (position: number) => void
}

export function StepTimeline({ events, position, onSeek }: StepTimelineProps) {
  const total = events.length
  const counts = useMemo(() => {
    const byType = new Map<EventType, number>()
    for (const e of events) byType.set(e.event_type, (byType.get(e.event_type) ?? 0) + 1)
    return [...byType]
  }, [events])

  const seekFromStrip = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width === 0) return
    onSeek(Math.round(((e.clientX - rect.left) / rect.width) * total))
  }

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${Math.max(total, 1)} 12`}
        preserveAspectRatio="none"
        className="h-5 w-full cursor-pointer overflow-hidden rounded bg-slate-800"
        onClick={seekFromStrip}
        aria-hidden="true"
      >
        <EventStrip events={events} />
        {/* Events not yet applied are dimmed. */}
        <rect x={position} y={0} width={Math.max(total - position, 0)} height={12} className="fill-slate-950/70" />
      </svg>
      <input
        type="range"
        min={0}
        max={total}
        value={position}
        disabled={total === 0}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Timeline position"
        aria-valuetext={`Step ${position} of ${total}`}
        className="w-full accent-sky-400"
      />
      <ul aria-label="Events by type" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
        {counts.map(([type, count]) => (
          <li key={type} className="flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden="true">
              <rect width="10" height="10" rx="2" className={EVENT_STYLES[type].fill} />
            </svg>
            {EVENT_STYLES[type].label}: <span className="tabular-nums text-slate-200">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
