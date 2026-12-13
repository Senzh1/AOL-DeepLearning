import type { LiveCameraStatus } from '../context/live-context'
import { formatFps, formatTime } from '../lib/format'
import { LEVEL_FRAME } from '../lib/levels'
import { buttonClass } from '../lib/ui'
import type { Camera } from '../types/api'
import { CameraStream } from './CameraStream'
import { LevelIndicator } from './LevelIndicator'

interface CameraTileProps {
  camera: Camera
  live?: LiveCameraStatus
  onRemove: (camera: Camera) => void
}

export function CameraTile({ camera, live, onRemove }: CameraTileProps) {
  const level = live?.level ?? camera.level
  const counts = live?.counts ?? camera.counts
  const totalViolations = live?.totalViolations ?? camera.total_violations
  const lastSeen = live?.ts ?? camera.last_frame_at

  return (
    <article
      aria-label={`Kamera ${camera.name}`}
      className={`flex flex-col overflow-hidden rounded-panel border-2 bg-surface shadow-raised transition-colors duration-200 ${LEVEL_FRAME[level]}`}
    >
      <CameraStream id={camera.id} name={camera.name} running={camera.running} />
      <div className="flex flex-col gap-3 px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-ink">{camera.name}</h2>
            <p className="truncate font-mono text-xs text-muted">{camera.source}</p>
          </div>
          <div aria-live="polite">
            <LevelIndicator level={level} />
          </div>
        </div>
        {level === 'pelanggaran' ? (
          <p className="text-sm font-medium text-alarm-700">Pengendara tanpa helm terlihat di frame ini. Bukti sedang direkam.</p>
        ) : null}
        <dl className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
          <div>
            <dt className="text-muted">Pengendara</dt>
            <dd className="font-mono text-sm text-ink">{counts.riders}</dd>
          </div>
          <div>
            <dt className="text-muted">Pakai helm</dt>
            <dd className="font-mono text-sm text-aman-700">{counts.helm}</dd>
          </div>
          <div>
            <dt className="text-muted">Tanpa helm</dt>
            <dd className={`font-mono text-sm ${counts.no_helm > 0 ? 'font-semibold text-alarm-700' : 'text-ink'}`}>{counts.no_helm}</dd>
          </div>
        </dl>
        <dl className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <dt className="text-muted">Total pelanggaran</dt>
            <dd className="font-mono text-sm font-semibold text-ink">{totalViolations}</dd>
          </div>
          <div>
            <dt className="text-muted">FPS</dt>
            <dd className="font-mono text-sm text-ink">{formatFps(camera.fps)}</dd>
          </div>
          <div>
            <dt className="text-muted">Frame</dt>
            <dd className="font-mono text-sm text-ink">{formatTime(lastSeen)}</dd>
          </div>
        </dl>
        <div className="flex justify-end">
          <button type="button" className={buttonClass('ghost', 'h-8 px-2 text-alarm-700 hover:text-alarm-700')} onClick={() => onRemove(camera)}>
            Hapus kamera
          </button>
        </div>
      </div>
    </article>
  )
}
