import { buttonClass } from '../lib/ui'
import type { ErrorStateProps } from '../types/ui'
import { StatusGlyph } from './StatusGlyph'

export function ErrorState({ title = 'Server tidak terhubung', message, onRetry, retrying = false, compact = false }: ErrorStateProps) {
  return (
    <div role="alert" className={`rounded-panel border border-waspada-line bg-waspada-tint ${compact ? 'px-4 py-3' : 'px-6 py-7'}`}>
      <div className={`flex gap-4 ${compact ? 'flex-col sm:flex-row sm:items-center sm:justify-between' : 'flex-col items-start'}`}>
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-waspada-strong">
            <StatusGlyph shape="diamond" />
            {title}
          </p>
          <p className="mt-1 max-w-prose text-sm text-ink-soft">{message}</p>
        </div>
        {onRetry ? (
          <button type="button" className={buttonClass('secondary')} onClick={onRetry} disabled={retrying}>
            {retrying ? 'Menghubungkan...' : 'Coba lagi'}
          </button>
        ) : null}
      </div>
    </div>
  )
}
