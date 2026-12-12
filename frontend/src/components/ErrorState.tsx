import { buttonClass } from '../lib/ui'

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  retrying?: boolean
  compact?: boolean
}

export function ErrorState({
  title = 'Server tidak terhubung',
  message,
  onRetry,
  retrying = false,
  compact = false,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`rounded-panel border border-waspada-500/40 bg-waspada-50 ${compact ? 'px-4 py-3' : 'px-6 py-8'}`}
    >
      <div className={`flex gap-4 ${compact ? 'items-center justify-between' : 'flex-col items-start'}`}>
        <div>
          <p className="text-sm font-semibold text-waspada-700">{title}</p>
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
