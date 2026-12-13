import { formatFps, formatTime } from '../lib/format'
import { LEVEL_GLYPH, LEVEL_LABEL, LEVEL_TEXT } from '../lib/levels'
import { cameraView } from '../lib/monitor'
import type { Level } from '../types/api'
import type { CameraTileProps } from '../types/ui'
import { CameraStream } from './CameraStream'
import { StatusGlyph } from './StatusGlyph'

const frame: Record<Level, string> = {
  aman: 'border-wall-line',
  waspada: 'border-waspada-line',
  pelanggaran: 'border-alarm-fill',
}

const osd = 'rounded-xs bg-wall/85 px-2 py-1 text-xs leading-none text-wall-ink'

export function CameraTile({ camera, live, onOpen, onRemove }: CameraTileProps) {
  const { level, counts, total, lastSeen } = cameraView(camera, live)

  return (
    <article
      aria-label={`Kamera ${camera.name}, status ${LEVEL_LABEL[level]}`}
      className={`flex flex-col overflow-hidden rounded-panel border-2 bg-wall-raised transition-colors duration-200 ${frame[level]}`}
    >
      <div className="relative aspect-video w-full bg-wall">
        <CameraStream id={camera.id} name={camera.name} running={camera.running} />
        <button
          type="button"
          onClick={() => onOpen(camera)}
          className="group absolute inset-0 block cursor-zoom-in text-left focus-visible:-outline-offset-4"
          aria-label={`Buka siaran besar ${camera.name}`}
        >
        <span className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <span className={`${osd} max-w-[65%] truncate font-display text-sm font-semibold`}>{camera.name}</span>
          <span className={`${osd} inline-flex items-center gap-1.5 font-semibold ${LEVEL_TEXT.dark[level]}`}>
            <StatusGlyph shape={LEVEL_GLYPH[level]} pulsing={level === 'pelanggaran'} />
            {LEVEL_LABEL[level]}
          </span>
        </span>
        {camera.running ? (
          <span className="pointer-events-none absolute inset-x-2 bottom-2 flex items-end justify-between gap-2 font-mono">
            <span className={osd}>{formatTime(lastSeen)}</span>
            <span className={osd}>{formatFps(camera.fps)} fps</span>
          </span>
        ) : null}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          <span className={`${osd} px-3 py-2 text-sm font-medium`}>Perbesar siaran</span>
        </span>
        </button>
      </div>
      {level === 'pelanggaran' ? (
        <p className="bg-alarm-fill px-3 py-1.5 text-sm font-medium text-surface">Pengendara tanpa helm di layar. Bukti sedang direkam.</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2.5 text-xs text-wall-muted">
        <span>
          Pengendara <span className="font-mono text-sm text-wall-ink tabular-nums">{counts.riders}</span>
        </span>
        <span>
          Helm <span className="font-mono text-sm text-aman-bright tabular-nums">{counts.helm}</span>
        </span>
        <span>
          Tanpa helm{' '}
          <span className={`font-mono text-sm tabular-nums ${counts.no_helm > 0 ? 'font-semibold text-alarm-bright' : 'text-wall-ink'}`}>{counts.no_helm}</span>
        </span>
        <span>
          Tercatat <span className="font-mono text-sm text-wall-ink tabular-nums">{total}</span>
        </span>
        <button
          type="button"
          className="ml-auto rounded-control px-2 py-1 font-medium text-wall-muted underline-offset-3 hover:bg-wall-line hover:text-wall-ink hover:underline"
          onClick={() => onRemove(camera)}
          aria-label={`Hapus kamera ${camera.name}`}
        >
          Hapus
        </button>
      </div>
    </article>
  )
}
