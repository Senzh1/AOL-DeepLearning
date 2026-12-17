import { formatFps, formatTime } from '../lib/format'
import { LEVEL_LABEL } from '../lib/levels'
import { cameraView } from '../lib/monitor'
import type { Level } from '../types/api'
import type { CameraTileProps } from '../types/ui'
import { CameraStream } from './CameraStream'
import { LevelIndicator } from './LevelIndicator'

const frame: Record<Level, string> = {
  aman: 'outline-transparent',
  waspada: 'outline-waspada-line',
  pelanggaran: 'outline-alarm-fill',
}

const osd = 'rounded-xs bg-wall/80 px-2 py-1 text-xs leading-none text-wall-ink'

export function CameraTile({ camera, live, onOpen, onRemove }: CameraTileProps) {
  const { level, counts, total, lastSeen } = cameraView(camera, live)
  const facts = [
    { label: 'Pengendara', value: counts.riders, tone: 'text-ink' },
    { label: 'Helm', value: counts.helm, tone: 'text-aman-strong' },
    { label: 'Tanpa helm', value: counts.no_helm, tone: counts.no_helm > 0 ? 'text-alarm-strong' : 'text-ink' },
    { label: 'Tercatat', value: total, tone: 'text-ink' },
  ]

  return (
    <article
      aria-label={`Kamera ${camera.name}, status ${LEVEL_LABEL[level]}`}
      className={`flex flex-col overflow-hidden rounded-panel bg-surface shadow-raised outline-2 ${frame[level]}`}
    >
      <div className="relative aspect-video w-full bg-wall">
        <CameraStream id={camera.id} name={camera.name} running={camera.running} />
        <button
          type="button"
          onClick={() => onOpen(camera)}
          className="group absolute inset-0 block cursor-zoom-in text-left focus-visible:outline-white focus-visible:-outline-offset-4"
          aria-label={`Buka siaran besar ${camera.name}`}
        >
          {camera.running ? (
            <span className="pointer-events-none absolute inset-x-2 bottom-2 flex items-end justify-between gap-2 tabular-nums">
              <span className={osd}>{formatTime(lastSeen)}</span>
              <span className={osd}>{formatFps(camera.fps)} fps</span>
            </span>
          ) : null}
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
            <span className={`${osd} px-3 py-2 text-sm font-semibold`}>Perbesar siaran</span>
          </span>
        </button>
      </div>
      <div className="px-4 pt-3.5 pb-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="truncate text-base font-bold text-ink">{camera.name}</h3>
          <LevelIndicator level={level} />
        </div>
        <div className="mt-3 flex items-end justify-between gap-2">
          <dl className="flex flex-wrap gap-x-4 gap-y-1 sm:gap-x-5">
            {facts.map((fact) => (
              <div key={fact.label} className="flex flex-col-reverse">
                <dt className="text-xs text-muted">{fact.label}</dt>
                <dd className={`text-base font-bold tabular-nums ${fact.tone}`}>{fact.value}</dd>
              </div>
            ))}
          </dl>
          <button
            type="button"
            className="rounded-control px-2 py-1 text-xs font-semibold text-muted hover:bg-alarm-tint hover:text-alarm-strong"
            onClick={() => onRemove(camera)}
            aria-label={`Hapus kamera ${camera.name}`}
          >
            Hapus
          </button>
        </div>
      </div>
    </article>
  )
}
