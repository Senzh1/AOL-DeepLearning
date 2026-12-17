import { useClock } from '../hooks/useClock'
import { formatClock, formatDay } from '../lib/format'

export function Clock() {
  const now = useClock()
  return (
    <p className="hidden flex-col items-end justify-center bg-vivid-biru pr-6 pl-2 leading-tight text-white sm:flex">
      <time dateTime={now.toISOString()} className="text-sm font-bold tabular-nums">
        {formatClock(now)}
      </time>
      <span className="text-xs">{formatDay(now)}</span>
    </p>
  )
}
