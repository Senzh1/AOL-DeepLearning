import { barPercent, fillHours, hourLabel, peakHour } from '../lib/stats'
import type { HourChartProps } from '../types/ui'

const SLOT = 20
const BAR = 14
const CHART_HEIGHT = 140
const TOP = 16
const BOTTOM = 20
const WIDTH = SLOT * 24
const HEIGHT = TOP + CHART_HEIGHT + BOTTOM

export function HourChart({ data }: HourChartProps) {
  const hours = fillHours(data)
  const max = Math.max(0, ...hours.map((entry) => entry.count))
  const peak = peakHour(hours)

  return (
    <figure className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-labelledby="hour-chart-caption">
        <line x1={0} x2={WIDTH} y1={TOP + CHART_HEIGHT} y2={TOP + CHART_HEIGHT} stroke="var(--color-line-strong)" strokeWidth={1} />
        {[0.5, 1].map((step) => (
          <line key={step} x1={0} x2={WIDTH} y1={TOP + CHART_HEIGHT * (1 - step)} y2={TOP + CHART_HEIGHT * (1 - step)} stroke="var(--color-line)" strokeWidth={1} strokeDasharray="2 3" />
        ))}
        {hours.map((entry) => {
          const height = Math.max((barPercent(entry.count, max) / 100) * CHART_HEIGHT, entry.count > 0 ? 2 : 0)
          const x = entry.hour * SLOT + (SLOT - BAR) / 2
          const y = TOP + CHART_HEIGHT - height
          const isPeak = peak?.hour === entry.hour
          return (
            <g key={entry.hour}>
              {entry.count > 0 ? (
                <rect
                  x={x}
                  y={y}
                  width={BAR}
                  height={height}
                  rx={2}
                  fill={isPeak ? 'var(--color-alarm-fill)' : 'var(--color-primary)'}
                />
              ) : null}
              {entry.count > 0 ? (
                <text x={x + BAR / 2} y={y - 4} textAnchor="middle" fontSize={9} fill="var(--color-ink-soft)" fontFamily="var(--font-mono)">
                  {entry.count}
                </text>
              ) : null}
              {entry.hour % 3 === 0 ? (
                <text
                  x={entry.hour * SLOT + SLOT / 2}
                  y={HEIGHT - 6}
                  textAnchor="middle"
                  fontSize={10}
                  fill="var(--color-muted)"
                  fontFamily="var(--font-mono)"
                >
                  {String(entry.hour).padStart(2, '0')}
                </text>
              ) : null}
            </g>
          )
        })}
      </svg>
      <figcaption id="hour-chart-caption" className="text-sm text-ink-soft">
        {peak
          ? `Paling banyak pelanggaran pada pukul ${hourLabel(peak.hour)} sampai ${hourLabel((peak.hour + 1) % 24)} dengan ${peak.count} kejadian.`
          : 'Belum ada pelanggaran untuk dipetakan per jam.'}
      </figcaption>
      <table className="sr-only">
        <caption>Jumlah pelanggaran per jam</caption>
        <thead>
          <tr>
            <th scope="col">Jam</th>
            <th scope="col">Jumlah</th>
          </tr>
        </thead>
        <tbody>
          {hours.map((entry) => (
            <tr key={entry.hour}>
              <td>{hourLabel(entry.hour)}</td>
              <td>{entry.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
