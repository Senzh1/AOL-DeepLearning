import { Link } from 'react-router'
import type { HighlightCardProps, HighlightTone } from '../types/ui'

const TONES: Record<HighlightTone, { fill: string; shape: string }> = {
  biru: { fill: 'bg-vivid-biru', shape: 'bg-vivid-biru-deep' },
  ungu: { fill: 'bg-vivid-ungu', shape: 'bg-vivid-ungu-deep' },
  hijau: { fill: 'bg-vivid-hijau', shape: 'bg-vivid-hijau-deep' },
}

export function HighlightCard({ tone, value, title, detail, progress, start, end, to, art }: HighlightCardProps) {
  const body = (
    <>
      <span className="absolute inset-0 overflow-hidden rounded-panel" aria-hidden="true">
        <span className={`absolute -right-10 -bottom-24 h-56 w-56 rotate-45 ${TONES[tone].shape}`} />
      </span>
      <span className="pointer-events-none absolute -top-7 right-3 transition-transform duration-200 ease-out group-hover:-translate-y-1">{art}</span>
      <span className="relative block max-w-[62%] md:max-w-[70%] 2xl:max-w-[62%]">
        <span className="block text-4xl font-extrabold tabular-nums">{value}</span>
        <span className="mt-1.5 block text-base leading-tight font-bold">{title}</span>
        <span className="mt-1 block text-sm">{detail}</span>
      </span>
      <span className="relative mt-auto block pt-4">
        <span className="block h-1.5 overflow-hidden rounded-xs bg-black/25" aria-hidden="true">
          <span className="block h-full rounded-xs bg-white transition-[width] duration-300 ease-out" style={{ width: `${Math.round(progress * 100)}%` }} />
        </span>
        <span className="mt-2 flex justify-between gap-3 text-xs font-semibold">
          <span>{start}</span>
          <span>{end}</span>
        </span>
      </span>
    </>
  )
  const className = `on-dark group relative flex min-h-40 md:min-h-48 flex-col rounded-panel p-5 text-white shadow-raised ${TONES[tone].fill}`
  return to ? (
    <Link to={to} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}
