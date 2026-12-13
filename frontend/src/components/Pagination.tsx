import { pageRange } from '../lib/violations'
import { buttonClass } from '../lib/ui'

interface PaginationProps {
  offset: number
  count: number
  total: number
  pageSize: number
  disabled?: boolean
  onChange: (offset: number) => void
}

export function Pagination({ offset, count, total, pageSize, disabled = false, onChange }: PaginationProps) {
  const page = Math.floor(offset / pageSize) + 1
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const hasPrev = offset > 0
  const hasNext = offset + count < total

  return (
    <nav aria-label="Halaman tabel" className="mt-4 flex flex-col items-center justify-between gap-3 text-sm text-muted sm:flex-row">
      <p aria-live="polite">Menampilkan {pageRange(offset, count, total)} pelanggaran</p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={buttonClass('secondary')}
          onClick={() => onChange(Math.max(0, offset - pageSize))}
          disabled={disabled || !hasPrev}
        >
          Sebelumnya
        </button>
        <span className="min-w-24 text-center font-mono text-xs text-ink-soft">
          Hal. {page} dari {pages}
        </span>
        <button type="button" className={buttonClass('secondary')} onClick={() => onChange(offset + pageSize)} disabled={disabled || !hasNext}>
          Berikutnya
        </button>
      </div>
    </nav>
  )
}
