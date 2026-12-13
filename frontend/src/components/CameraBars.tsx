import { Link } from 'react-router'
import { barPercent, share, sortCameras } from '../lib/stats'
import type { CameraBarsProps } from '../types/ui'

export function CameraBars({ data, total }: CameraBarsProps) {
  const rows = sortCameras(data)
  const max = rows[0]?.count ?? 0

  if (rows.length === 0) {
    return <p className="py-6 text-sm text-muted">Belum ada kamera yang mencatat pelanggaran.</p>
  }

  return (
    <ol className="flex flex-col gap-3.5">
      {rows.map((row, index) => (
        <li key={String(row.camera_id)}>
          <Link
            to={`/pelanggaran?kamera=${encodeURIComponent(String(row.camera_id))}`}
            className="group flex flex-col gap-1.5 rounded-control"
            aria-label={`${row.camera_name}, ${row.count} pelanggaran. Buka riwayat kamera ini`}
          >
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium text-ink group-hover:underline group-hover:underline-offset-3">{row.camera_name || `Kamera ${row.camera_id}`}</span>
              <span className="shrink-0 font-mono text-ink-soft tabular-nums">
                {row.count} <span className="text-xs text-muted">{share(row.count, total)}</span>
              </span>
            </span>
            <span className="block h-2 w-full overflow-hidden rounded-xs bg-sunken" aria-hidden="true">
              <span className={`block h-full rounded-xs ${index === 0 ? 'bg-primary' : 'bg-line-strong'}`} style={{ width: `${barPercent(row.count, max)}%` }} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}
