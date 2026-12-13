import { useHealth } from '../hooks/useHealth'
import { useLive } from '../hooks/useLive'

function Dot({ tone }: { tone: 'ok' | 'warn' | 'down' }) {
  const color = tone === 'ok' ? 'bg-aman-500' : tone === 'warn' ? 'bg-waspada-500' : 'bg-alarm-500'
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${color}`} aria-hidden="true" />
}

export function ServerStatus() {
  const health = useHealth()
  const live = useLive()
  const down = Boolean(health.error) && !health.loading
  const serverTone = down ? 'down' : health.data ? 'ok' : 'warn'
  const modelLoaded = health.data?.model_loaded ?? false
  const modelText = health.data
    ? modelLoaded
      ? `Model ${health.data.model ?? 'siap'}`
      : 'Model belum dimuat'
    : down
      ? 'Model tidak diketahui'
      : 'Memeriksa model'
  const liveTone = live.socketStatus === 'open' ? 'ok' : live.socketStatus === 'connecting' ? 'warn' : 'down'
  const liveText =
    live.socketStatus === 'open' ? 'Siaran langsung aktif' : live.socketStatus === 'connecting' ? 'Menyambung siaran' : 'Siaran terputus'

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft" aria-live="polite">
      <span className="inline-flex items-center gap-1.5">
        <Dot tone={serverTone} />
        {down ? 'Server tidak terhubung' : health.data ? 'Server terhubung' : 'Memeriksa server'}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Dot tone={health.data ? (modelLoaded ? 'ok' : 'warn') : down ? 'down' : 'warn'} />
        <span className="max-w-48 truncate">{modelText}</span>
      </span>
      {health.data ? (
        <span className="inline-flex items-center gap-1.5">
          <Dot tone={health.data.rider_filter ? 'ok' : 'warn'} />
          {health.data.rider_filter ? 'Filter pengendara aktif' : 'Filter pengendara mati'}
        </span>
      ) : null}
      <span className="inline-flex items-center gap-1.5">
        <Dot tone={liveTone} />
        {liveText}
      </span>
      {down || live.socketStatus === 'closed' ? (
        <button
          type="button"
          onClick={() => {
            health.refresh()
            live.reconnect()
          }}
          className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover"
        >
          Hubungkan ulang
        </button>
      ) : null}
    </div>
  )
}
