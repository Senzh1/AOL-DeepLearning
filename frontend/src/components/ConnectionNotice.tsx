import { useHealth } from '../hooks/useHealth'
import { useLive } from '../hooks/useLive'
import { connectionProblem } from '../lib/connection'

export function ConnectionNotice() {
  const health = useHealth()
  const live = useLive()
  const problem = connectionProblem({
    serverDown: Boolean(health.error) && !health.loading,
    modelLoaded: health.data ? health.data.model_loaded : null,
    socketClosed: live.socketStatus === 'closed',
  })

  if (!problem) return null

  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-waspada-line pb-3 text-sm text-ink-soft">
      <span className="font-medium text-waspada-strong">{problem.title}</span>
      <span>{problem.detail}</span>
      {problem.canReconnect ? (
        <button
          type="button"
          onClick={() => {
            health.refresh()
            live.reconnect()
          }}
          className="rounded-control px-1 font-medium text-primary underline underline-offset-3 hover:bg-sunken"
        >
          Hubungkan ulang
        </button>
      ) : null}
    </div>
  )
}
