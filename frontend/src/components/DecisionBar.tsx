import { Link } from 'react-router'
import { share } from '../lib/stats'
import { STATUS_GLYPH, STATUS_LABEL, STATUS_TEXT } from '../lib/violations'
import type { ViolationStatus } from '../types/api'
import type { DecisionBarProps } from '../types/ui'
import { StatusGlyph } from './StatusGlyph'

const order: ViolationStatus[] = ['valid', 'ditolak', 'baru']

const fill: Record<ViolationStatus, string> = {
  valid: 'bg-alarm-fill',
  ditolak: 'bg-line-strong',
  baru: 'bg-waspada-line',
}

export function DecisionBar({ stats }: DecisionBarProps) {
  const total = stats.total

  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-3 w-full overflow-hidden rounded-xs bg-sunken" role="img" aria-label={order.map((status) => `${STATUS_LABEL[status]} ${stats.by_status[status]}`).join(', ')}>
        {order.map((status) =>
          stats.by_status[status] > 0 ? (
            <span key={status} className={`h-full ${fill[status]} border-r-2 border-surface last:border-r-0`} style={{ width: share(stats.by_status[status], total) }} />
          ) : null,
        )}
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {order.map((status) => (
          <li key={status}>
            <Link to={`/pelanggaran?status=${status}`} className="group flex items-center justify-between gap-3">
              <span className={`inline-flex items-center gap-2 font-medium group-hover:underline group-hover:underline-offset-3 ${STATUS_TEXT[status]}`}>
                <StatusGlyph shape={STATUS_GLYPH[status]} />
                {STATUS_LABEL[status]}
              </span>
              <span className="font-mono text-ink-soft tabular-nums">
                {stats.by_status[status]} <span className="text-xs text-muted">{share(stats.by_status[status], total)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
