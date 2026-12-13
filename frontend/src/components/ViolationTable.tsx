import { formatConfidence } from '../lib/boxes'
import { formatDateTime } from '../lib/format'
import { buttonClass } from '../lib/ui'
import type { Violation } from '../types/api'
import { Skeleton } from './Skeleton'
import { SnapshotThumb } from './SnapshotThumb'
import { ViolationStatusLabel } from './ViolationStatusLabel'

interface ViolationTableProps {
  items: Violation[]
  loading: boolean
  skeletonRows: number
  assetUrl: (path: string) => string
  onOpen: (violation: Violation) => void
}

const cell = 'px-4 py-3'
const head = 'px-4 py-2.5 font-medium'

export function ViolationTable({ items, loading, skeletonRows, assetUrl, onOpen }: ViolationTableProps) {
  return (
    <div
      className="overflow-x-auto rounded-panel border border-line bg-surface shadow-raised"
      tabIndex={0}
      role="region"
      aria-label="Tabel riwayat pelanggaran"
      aria-busy={loading}
    >
      <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
        <thead className="sticky top-0 bg-sunken/70 text-xs text-muted">
          <tr>
            <th scope="col" className={head}>Bukti</th>
            <th scope="col" className={head}>Waktu</th>
            <th scope="col" className={head}>Kamera</th>
            <th scope="col" className={head}>Nomor polisi</th>
            <th scope="col" className={`${head} text-right`}>Keyakinan</th>
            <th scope="col" className={head}>Status</th>
            <th scope="col" className={head}>
              <span className="sr-only">Aksi</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: skeletonRows }, (_, index) => (
                <tr key={index} className="border-t border-line">
                  <td className="px-4 py-2"><Skeleton className="h-14 w-14" /></td>
                  <td className={cell}><Skeleton className="h-4 w-40" /></td>
                  <td className={cell}><Skeleton className="h-4 w-28" /></td>
                  <td className={cell}><Skeleton className="h-4 w-24" /></td>
                  <td className={cell}><Skeleton className="ml-auto h-4 w-10" /></td>
                  <td className={cell}><Skeleton className="h-4 w-36" /></td>
                  <td className={cell}><Skeleton className="h-8 w-20" /></td>
                </tr>
              ))
            : items.map((violation) => (
                <tr key={violation.id} className="border-t border-line hover:bg-canvas/60">
                  <td className="px-4 py-2">
                    <SnapshotThumb
                      src={violation.evidence_url ? assetUrl(violation.evidence_url) : null}
                      alt={`bukti pelanggaran nomor ${violation.id}`}
                      onOpen={() => onOpen(violation)}
                    />
                  </td>
                  <td className={`${cell} whitespace-nowrap font-mono text-xs text-ink-soft`}>{formatDateTime(violation.created_at)}</td>
                  <td className={`${cell} font-medium text-ink`}>{violation.camera_name || `Kamera ${violation.camera_id}`}</td>
                  <td className={`${cell} font-mono whitespace-nowrap ${violation.plate ? 'text-ink' : 'text-muted'}`}>
                    {violation.plate || 'Belum diisi'}
                  </td>
                  <td className={`${cell} text-right font-mono text-ink`}>{formatConfidence(violation.conf)}</td>
                  <td className={cell}>
                    <ViolationStatusLabel status={violation.status} />
                  </td>
                  <td className={`${cell} text-right`}>
                    <button type="button" className={buttonClass('secondary', 'h-8')} onClick={() => onOpen(violation)}>
                      {violation.status === 'baru' ? 'Verifikasi' : 'Detail'}
                    </button>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
