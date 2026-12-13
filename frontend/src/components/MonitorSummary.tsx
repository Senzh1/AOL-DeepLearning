import { Link } from 'react-router'
import { summarizeWall, wallHeadline } from '../lib/monitor'
import type { MonitorSummaryProps } from '../types/ui'

export function MonitorSummary({ cameras, statuses, pending }: MonitorSummaryProps) {
  const wall = summarizeWall(cameras, statuses)
  const alarming = wall.levels.pelanggaran > 0

  return (
    <section aria-label="Ringkasan monitor" className="mb-5 flex flex-col gap-4 border-y border-line py-4 lg:flex-row lg:items-center lg:gap-10">
      <p aria-live="polite" className={`font-display text-xl leading-tight font-semibold ${alarming ? 'text-alarm-strong' : 'text-aman-strong'}`}>
        {wallHeadline(wall, cameras.length)}
      </p>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 lg:ml-auto">
        <div className="flex flex-col">
          <dt className="text-xs text-muted">Menunggu verifikasi</dt>
          <dd>
            <Link
              to="/pelanggaran?status=baru"
              className="font-mono text-lg font-semibold text-waspada-strong tabular-nums underline decoration-waspada-line/50 underline-offset-4 hover:decoration-waspada-strong"
            >
              {pending ?? '-'}
            </Link>
          </dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-xs text-muted">Pengendara di layar</dt>
          <dd className="font-mono text-lg text-ink tabular-nums">{wall.riders}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-xs text-muted">Tanpa helm di layar</dt>
          <dd className={`font-mono text-lg tabular-nums ${wall.noHelm > 0 ? 'font-semibold text-alarm-strong' : 'text-ink'}`}>{wall.noHelm}</dd>
        </div>
        <div className="flex flex-col">
          <dt className="text-xs text-muted">Kamera berjalan</dt>
          <dd className="font-mono text-lg text-ink tabular-nums">
            {wall.running}
            <span className="text-sm text-muted">/{cameras.length}</span>
          </dd>
        </div>
      </dl>
    </section>
  )
}
