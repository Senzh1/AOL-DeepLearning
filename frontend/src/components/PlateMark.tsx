import type { PlateMarkProps } from '../types/ui'

export function PlateMark({ plate }: PlateMarkProps) {
  if (!plate) return <span className="text-sm text-muted">Belum diisi</span>
  return (
    <span className="inline-block rounded-xs border border-ink px-1.5 py-0.5 font-display text-sm leading-none font-bold tracking-[0.06em] whitespace-nowrap text-ink">
      {plate}
    </span>
  )
}
