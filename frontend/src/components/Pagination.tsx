import { buttonClass } from '../lib/ui'
import { pageRange } from '../lib/violations'
import type { PaginationProps } from '../types/ui'

export function Pagination({ offset, count, total, pageSize, disabled = false, onChange }: PaginationProps) {
  const page = Math.floor(offset / pageSize) + 1
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const hasPrev = offset > 0
  const hasNext = offset + count < total

  return (
    <nav aria-label="Halaman tabel" className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted sm:flex-row">
      <p aria-live="polite">
        <span className="font-mono text-ink-soft tabular-nums">{pageRange(offset, count, total)}</span> pelanggaran
      </p>
      <div className="flex items-center gap-2">
        <button type="button" className={buttonClass('secondary', 'h-8')} onClick={() => onChange(Math.max(0, offset - pageSize))} disabled={disabled || !hasPrev}>
          Sebelumnya
        </button>
        <span className="min-w-28 text-center font-mono text-xs text-ink-soft tabular-nums">
          Halaman {page} dari {pages}
        </span>
        <button type="button" className={buttonClass('secondary', 'h-8')} onClick={() => onChange(offset + pageSize)} disabled={disabled || !hasNext}>
          Berikutnya
        </button>
      </div>
    </nav>
  )
}
