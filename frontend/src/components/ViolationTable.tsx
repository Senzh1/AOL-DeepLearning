import { api } from '../lib/api'
import { formatConfidence } from '../lib/boxes'
import { formatShortDate, formatTime } from '../lib/format'
import { buttonClass } from '../lib/ui'
import type { ViolationTableProps } from '../types/ui'
import { PlateMark } from './PlateMark'
import { Skeleton } from './Skeleton'
import { SnapshotThumb } from './SnapshotThumb'
import { ViolationStatusLabel } from './ViolationStatusLabel'

const cell = 'px-4 py-2.5 align-middle'
const head = 'px-4 pt-3 pb-1.5 text-left text-xs font-semibold text-ink-soft whitespace-nowrap'
const filterCell = 'px-4 pb-3 align-top font-normal'
const stickyCol = 'sticky left-0 z-[1] bg-surface'

export function ViolationTable({ items, loading, skeletonRows, cameraFilter, statusFilter, onOpen }: ViolationTableProps) {
  return (
    <div
      className="max-h-[max(24rem,calc(100dvh-17rem))] overflow-auto overscroll-contain"
      tabIndex={0}
      role="region"
      aria-label="Tabel pelanggaran"
      aria-busy={loading}
    >
      <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-sm">
        <thead className="sticky top-0 z-10">
          <tr className="bg-sunken">
            <th scope="col" className={`${head} sticky left-0 z-20 bg-sunken`}>
              Kamera dan bukti
            </th>
            <th scope="col" className={head} aria-sort="descending">
              Waktu <span className="font-normal text-muted">terbaru dulu</span>
            </th>
            <th scope="col" className={head}>
              Nomor polisi
            </th>
            <th scope="col" className={`${head} text-right`}>
              Keyakinan
            </th>
            <th scope="col" className={head}>
              Status
            </th>
            <th scope="col" className={head}>
              <span className="sr-only">Tindakan</span>
            </th>
          </tr>
          <tr className="hidden bg-sunken md:table-row">
            <td className={`${filterCell} sticky left-0 z-20 w-64 bg-sunken border-b border-line`}>{cameraFilter}</td>
            <td className={`${filterCell} border-b border-line`} />
            <td className={`${filterCell} border-b border-line pt-2 text-xs text-muted`}>Cari lewat kotak pencarian</td>
            <td className={`${filterCell} border-b border-line`} />
            <td className={`${filterCell} w-56 border-b border-line`}>{statusFilter}</td>
            <td className={`${filterCell} border-b border-line`} />
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: skeletonRows }, (_, index) => (
                <tr key={index}>
                  <td className={`${cell} ${stickyCol} border-b border-line`}>
                    <span className="flex items-center gap-3">
                      <Skeleton className="h-12 w-12" />
                      <Skeleton className="h-4 w-28" />
                    </span>
                  </td>
                  <td className={`${cell} border-b border-line`}><Skeleton className="h-4 w-24" /></td>
                  <td className={`${cell} border-b border-line`}><Skeleton className="h-5 w-24" /></td>
                  <td className={`${cell} border-b border-line`}><Skeleton className="ml-auto h-4 w-10" /></td>
                  <td className={`${cell} border-b border-line`}><Skeleton className="h-4 w-36" /></td>
                  <td className={`${cell} border-b border-line`}><Skeleton className="ml-auto h-8 w-20" /></td>
                </tr>
              ))
            : items.map((violation) => {
                const camera = violation.camera_name || `Kamera ${violation.camera_id}`
                return (
                  <tr key={violation.id} className="group">
                    <td className={`${cell} ${stickyCol} border-b border-line group-hover:bg-canvas`}>
                      <span className="flex items-center gap-3">
                        <SnapshotThumb src={violation.evidence_url ? api.assetUrl(violation.evidence_url) : null} alt={`Bukti pelanggaran nomor ${violation.id}`} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium text-ink">{camera}</span>
                          <span className="font-mono text-xs text-muted">Nomor {violation.id}</span>
                        </span>
                      </span>
                    </td>
                    <td className={`${cell} border-b border-line whitespace-nowrap group-hover:bg-canvas`}>
                      <span className="block font-mono text-ink tabular-nums">{formatTime(violation.created_at)}</span>
                      <span className="block text-xs text-muted">{formatShortDate(violation.created_at)}</span>
                    </td>
                    <td className={`${cell} border-b border-line group-hover:bg-canvas`}>
                      <PlateMark plate={violation.plate} />
                    </td>
                    <td className={`${cell} border-b border-line text-right font-mono text-ink tabular-nums group-hover:bg-canvas`}>
                      {formatConfidence(violation.conf)}
                    </td>
                    <td className={`${cell} border-b border-line group-hover:bg-canvas`}>
                      <ViolationStatusLabel status={violation.status} />
                    </td>
                    <td className={`${cell} border-b border-line text-right group-hover:bg-canvas`}>
                      <button
                        type="button"
                        className={buttonClass(violation.status === 'baru' ? 'primary' : 'secondary', 'h-8')}
                        onClick={() => onOpen(violation)}
                        aria-label={`${violation.status === 'baru' ? 'Verifikasi' : 'Lihat'} pelanggaran nomor ${violation.id}`}
                      >
                        {violation.status === 'baru' ? 'Verifikasi' : 'Lihat'}
                      </button>
                    </td>
                  </tr>
                )
              })}
        </tbody>
      </table>
    </div>
  )
}
