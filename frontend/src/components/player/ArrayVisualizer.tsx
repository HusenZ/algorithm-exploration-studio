import { useElementWidth } from '../../hooks/useElementWidth'
import { ROLE_FILL } from '../../lib/eventStyles'
import type { StepView } from '../../lib/stepView'

// The SVG is drawn at the container's real pixel width, so font sizes below are
// actual pixels and stay legible however wide the column is.
const TOP = 36
const POINTER_ROW = 20

export function ArrayVisualizer({ view }: { view: StepView }) {
  const [containerRef, width] = useElementWidth<HTMLDivElement>(800)
  const { state, roles, dimmed, settled, range, pointers, target } = view
  const n = state.length

  if (n === 0) {
    return (
      <div
        role="img"
        aria-label="Empty array"
        className="flex h-48 items-center justify-center rounded-lg border border-dashed border-slate-700 text-sm text-slate-500"
      >
        Empty array: there is nothing to draw.
      </div>
    )
  }

  const chart = Math.round(Math.min(300, Math.max(180, width * 0.3)))
  const slot = width / n
  const barWidth = Math.max(Math.min(slot * 0.72, 64), 2)
  const showAllValues = slot >= 28
  const showIndices = slot >= 16
  const lo = Math.min(0, ...state, target ?? 0)
  const hi = Math.max(0, ...state, target ?? 0)
  const span = hi - lo || 1
  const y = (v: number) => TOP + ((hi - v) / span) * chart
  const zeroY = y(0)
  const belowChart = lo < 0 ? 18 : 0 // room for labels under negative bars
  const indexY = TOP + chart + belowChart + 16
  const height = indexY + POINTER_ROW + 6

  const pointerLabels = new Map<number, string[]>()
  for (const p of pointers) pointerLabels.set(p.index, [...(pointerLabels.get(p.index) ?? []), p.label])

  return (
    <div ref={containerRef} className="w-full">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block select-none"
        role="img"
        aria-label={`Array of ${n} values: ${state.join(', ')}`}
      >
        {range && (
          <g>
            <rect
              x={range.lo * slot + 1}
              y={TOP - 28}
              width={(range.hi - range.lo + 1) * slot - 2}
              height={chart + belowChart + 28}
              rx={6}
              className="fill-cyan-400/10 stroke-cyan-400/50"
              strokeWidth={1}
            />
            <text x={range.lo * slot + 6} y={TOP - 13} className="fill-cyan-300 text-[12px]">
              {range.label} a[{range.lo}..{range.hi}]
            </text>
          </g>
        )}

        <line x1={0} x2={width} y1={zeroY} y2={zeroY} className="stroke-slate-600" strokeWidth={1} />

        {state.map((value, i) => {
          const role = roles[i] ?? null
          const barTop = Math.min(y(value), zeroY)
          const barHeight = Math.max(Math.abs(y(value) - zeroY), 2)
          const center = i * slot + slot / 2
          const fill = role ? ROLE_FILL[role] : settled[i] ? 'fill-emerald-700' : 'fill-slate-500'
          const faded = dimmed[i] && role === null
          return (
            <g key={i} opacity={faded ? 0.22 : 1} data-index={i} data-role={role ?? (settled[i] ? 'settled' : 'idle')}>
              <rect
                x={center - barWidth / 2}
                y={barTop}
                width={barWidth}
                height={barHeight}
                rx={Math.min(4, barWidth / 4)}
                className={fill}
              />
              {(showAllValues || role) && (
                <text
                  x={center}
                  y={value >= 0 ? barTop - 6 : barTop + barHeight + 14}
                  textAnchor="middle"
                  className={`font-mono text-[13px] ${role ? 'fill-white font-semibold' : 'fill-slate-300'}`}
                >
                  {value}
                </text>
              )}
              {showIndices && (
                <text x={center} y={indexY} textAnchor="middle" className="fill-slate-500 font-mono text-[11px]">
                  {i}
                </text>
              )}
            </g>
          )
        })}

        {target !== null && (
          <g>
            <line
              x1={0}
              x2={width}
              y1={y(target)}
              y2={y(target)}
              className="stroke-emerald-300/70"
              strokeDasharray="6 5"
              strokeWidth={1.5}
            />
            {/* Backing plate so the label stays readable where it crosses bars (12px mono ≈ 7.3px per char). */}
            <rect
              x={width - (`target = ${target}`.length * 7.3 + 12) - 2}
              y={y(target) - 20}
              width={`target = ${target}`.length * 7.3 + 12}
              height={17}
              rx={3}
              className="fill-slate-950/85"
            />
            <text x={width - 8} y={y(target) - 7} textAnchor="end" className="fill-emerald-300 font-mono text-[12px]">
              target = {target}
            </text>
          </g>
        )}

        {[...pointerLabels].map(([index, labels]) => (
          <text
            key={index}
            x={index * slot + slot / 2}
            y={indexY + POINTER_ROW - 2}
            textAnchor="middle"
            className="fill-sky-300 font-mono text-[12px] font-semibold"
          >
            ↑ {labels.join(' ')}
          </text>
        ))}
      </svg>
    </div>
  )
}
