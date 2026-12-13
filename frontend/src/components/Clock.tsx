import { useClock } from '../hooks/useClock'
import { formatClock, formatDay } from '../lib/format'

export function Clock() {
  const now = useClock()
  return (
    <p className="hidden flex-col items-end leading-tight sm:flex">
      <time dateTime={now.toISOString()} className="font-mono text-sm font-medium text-band-ink tabular-nums">
        {formatClock(now)}
      </time>
      <span className="text-xs text-band-muted">{formatDay(now)}</span>
    </p>
  )
}
