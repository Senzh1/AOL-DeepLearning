import { Link } from 'react-router'
import { api, errorMessage } from '../lib/api'
import { formatConfidence } from '../lib/boxes'
import { formatTime } from '../lib/format'
import { linkClass, panelClass } from '../lib/ui'
import type { VerificationQueueProps } from '../types/ui'
import { Skeleton } from './Skeleton'
import { SnapshotThumb } from './SnapshotThumb'

function QueueSkeleton() {
  return (
    <ul className="divide-y divide-line" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <li key={index} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="h-16 w-16" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function VerificationQueue({ data, loading, error, onOpen }: VerificationQueueProps) {
  const items = data?.items ?? []
  const waiting = loading && data === undefined
  const hidden = data ? Math.max(0, data.total - items.length) : 0

  return (
    <section className={`${panelClass} flex flex-col`} aria-labelledby="queue-title">
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3">
        <h2 id="queue-title" className="font-display text-lg font-semibold text-ink">
          Antrean verifikasi
        </h2>
        {data ? (
          <span className="font-mono text-sm font-semibold text-waspada-strong tabular-nums">{data.total} menunggu</span>
        ) : null}
      </div>
      {waiting ? <QueueSkeleton /> : null}
      {!waiting && error && items.length === 0 ? <p className="border-t border-line px-4 py-6 text-sm text-muted">{errorMessage(error)}</p> : null}
      {!waiting && !error && items.length === 0 ? (
        <p className="border-t border-line px-4 py-6 text-sm text-muted">
          Antrean kosong. Pengendara tanpa helm yang baru terekam akan langsung muncul di sini.
        </p>
      ) : null}
      {items.length > 0 ? (
        <ul className="divide-y divide-line border-t border-line" aria-live="polite">
          {items.map((violation) => (
            <li key={violation.id}>
              <button
                type="button"
                onClick={() => onOpen(violation)}
                className="group flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-sunken focus-visible:-outline-offset-2"
                aria-label={`Periksa pelanggaran di ${violation.camera_name || `kamera ${violation.camera_id}`} pukul ${formatTime(violation.created_at)}`}
              >
                <SnapshotThumb src={api.assetUrl(violation.evidence_url)} alt="" size="md" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium text-ink">{violation.camera_name || `Kamera ${violation.camera_id}`}</span>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {formatTime(violation.created_at)} &middot; {formatConfidence(violation.conf)}
                  </span>
                </span>
                <span className="text-sm font-medium text-primary group-hover:underline group-hover:underline-offset-3">Periksa</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-auto border-t border-line px-4 py-3 text-sm">
        <Link to="/pelanggaran?status=baru" className={linkClass}>
          {hidden > 0 ? `Lihat ${hidden} lainnya di tabel pelanggaran` : 'Buka tabel pelanggaran'}
        </Link>
      </div>
    </section>
  )
}
