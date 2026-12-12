import { CLASS_LABEL, formatConfidence } from '../lib/boxes'
import { formatDateTime } from '../lib/format'
import type { DetectionEvent } from '../types/api'
import { Skeleton } from './Skeleton'
import { SnapshotThumb } from './SnapshotThumb'

interface EventTableProps {
  events: DetectionEvent[]
  loading: boolean
  snapshotUrl: (event: DetectionEvent) => string | null
  onOpenSnapshot: (event: DetectionEvent) => void
}

const classText = {
  smoke: 'text-ink-soft',
  fire: 'text-alarm-700',
}

export function EventTable({ events, loading, snapshotUrl, onOpenSnapshot }: EventTableProps) {
  return (
    <div className="overflow-x-auto rounded-panel border border-line bg-surface shadow-raised" tabIndex={0} role="region" aria-label="Tabel riwayat alarm">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <thead className="sticky top-0 bg-sunken/70 text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Waktu</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Kamera</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Kelas</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">Keyakinan</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Snapshot</th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 6 }, (_, index) => (
                <tr key={index} className="border-t border-line">
                  <td className="px-4 py-3"><Skeleton className="h-4 w-40" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-28" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-12" /></td>
                  <td className="px-4 py-3"><Skeleton className="ml-auto h-4 w-10" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-14 w-24" /></td>
                </tr>
              ))
            : events.map((event) => (
                <tr key={String(event.id)} className="border-t border-line hover:bg-canvas/60">
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-ink-soft">{formatDateTime(event.created_at)}</td>
                  <td className="px-4 py-3 font-medium text-ink">{event.camera_name || `Kamera ${event.camera_id}`}</td>
                  <td className={`px-4 py-3 font-medium ${classText[event.cls] ?? 'text-ink'}`}>{CLASS_LABEL[event.cls] ?? event.cls}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink">{formatConfidence(event.conf)}</td>
                  <td className="px-4 py-2">
                    <SnapshotThumb
                      src={snapshotUrl(event)}
                      alt={`snapshot ${CLASS_LABEL[event.cls] ?? event.cls} di ${event.camera_name}`}
                      onOpen={() => onOpenSnapshot(event)}
                    />
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
