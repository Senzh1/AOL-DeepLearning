import { Link } from 'react-router'
import { api, errorMessage } from '../lib/api'
import { formatConfidence } from '../lib/boxes'
import { formatTime } from '../lib/format'
import { panelClass } from '../lib/ui'
import type { Violation, ViolationPage } from '../types/api'
import { Skeleton } from './Skeleton'
import { SnapshotThumb } from './SnapshotThumb'
import { ViolationStatusLabel } from './ViolationStatusLabel'

interface RecentViolationsProps {
  data: ViolationPage | undefined
  loading: boolean
  error: unknown
  onOpen: (violation: Violation) => void
}

function FeedSkeleton() {
  return (
    <ul className="divide-y divide-line" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <li key={index} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="h-14 w-14" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function RecentViolations({ data, loading, error, onOpen }: RecentViolationsProps) {
  const items = data?.items ?? []
  const waiting = loading && data === undefined

  return (
    <section className={`${panelClass} flex flex-col`} aria-labelledby="recent-violations-title">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <h2 id="recent-violations-title" className="text-sm font-semibold text-ink">
          Pelanggaran terbaru
        </h2>
        <Link to="/pelanggaran" className="text-xs font-medium text-primary underline underline-offset-2 hover:text-primary-hover">
          Lihat semua{data ? ` (${data.total})` : ''}
        </Link>
      </div>
      {waiting ? <FeedSkeleton /> : null}
      {!waiting && error && items.length === 0 ? <p className="px-4 py-6 text-sm text-muted">{errorMessage(error)}</p> : null}
      {!waiting && !error && items.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted">
          Belum ada pelanggaran. Pengendara tanpa helm yang terdeteksi akan muncul di sini secara langsung.
        </p>
      ) : null}
      {items.length > 0 ? (
        <ul className="divide-y divide-line" aria-live="polite">
          {items.map((violation) => (
            <li key={violation.id}>
              <button
                type="button"
                onClick={() => onOpen(violation)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas/60"
              >
                <SnapshotThumb src={api.assetUrl(violation.evidence_url)} alt={`bukti pelanggaran nomor ${violation.id}`} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-sm font-medium text-ink">
                    {violation.camera_name || `Kamera ${violation.camera_id}`}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {formatTime(violation.created_at)} · {formatConfidence(violation.conf)}
                    {violation.plate ? ` · ${violation.plate}` : ''}
                  </span>
                  <ViolationStatusLabel status={violation.status} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
