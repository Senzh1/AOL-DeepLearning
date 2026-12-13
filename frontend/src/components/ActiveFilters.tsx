import type { ActiveFiltersProps } from '../types/ui'

export function ActiveFilters({ summary, filters, onClearAll }: ActiveFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" aria-live="polite">
      <p className="text-ink-soft">{summary}</p>
      {filters.map((filter) => (
        <button
          key={filter.key}
          type="button"
          onClick={filter.onClear}
          className="inline-flex h-7 items-center gap-1.5 rounded-xs border border-primary/60 px-2 text-sm text-ink transition-colors duration-150 hover:border-primary hover:bg-tint"
          aria-label={`Hapus filter ${filter.label}`}
        >
          {filter.label}
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="text-muted">
            <path d="m2 2 6 6M8 2 2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      ))}
      {filters.length > 1 ? (
        <button type="button" onClick={onClearAll} className="h-7 rounded-control px-1.5 text-sm font-medium text-primary underline underline-offset-3 hover:bg-sunken">
          Hapus semua filter
        </button>
      ) : null}
    </div>
  )
}
