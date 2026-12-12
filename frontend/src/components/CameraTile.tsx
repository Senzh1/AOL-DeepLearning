import type { LiveCameraStatus } from '../context/live-context'
import { formatFps, formatTime } from '../lib/format'
import { buttonClass } from '../lib/ui'
import type { Camera } from '../types/api'
import { CameraStream } from './CameraStream'
import { LevelIndicator } from './LevelIndicator'

interface CameraTileProps {
  camera: Camera
  live?: LiveCameraStatus
  onRemove: (camera: Camera) => void
}

const frame: Record<Camera['level'], string> = {
  aman: 'border-line',
  waspada: 'border-waspada-500',
  alarm: 'border-alarm-500 animate-alarm-pulse',
}

export function CameraTile({ camera, live, onRemove }: CameraTileProps) {
  const level = live?.level ?? camera.level
  const hits = live?.hits ?? camera.hits
  const lastSeen = live?.ts ?? camera.last_frame_at
  const activeDetections = live?.detections.length ?? 0

  return (
    <article
      aria-label={`Kamera ${camera.name}`}
      className={`flex flex-col overflow-hidden rounded-panel border-2 bg-surface shadow-raised transition-colors duration-200 ${frame[level]}`}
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
        {level === 'alarm' ? (
          <p className="text-sm font-medium text-alarm-700">
            Asap atau api terdeteksi berulang. Segera periksa lokasi.
          </p>
        ) : null}
        <dl className="grid grid-cols-4 gap-2 border-t border-line pt-3 text-xs">
          <div>
            <dt className="text-muted">Asap</dt>
            <dd className="font-mono text-sm text-ink">{hits.smoke}</dd>
          </div>
          <div>
            <dt className="text-muted">Api</dt>
            <dd className="font-mono text-sm text-ink">{hits.fire}</dd>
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
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted">
            {activeDetections > 0 ? `${activeDetections} objek di frame terakhir` : 'Tidak ada objek di frame terakhir'}
          </span>
          <button type="button" className={buttonClass('ghost', 'h-8 px-2 text-alarm-700 hover:text-alarm-700')} onClick={() => onRemove(camera)}>
            Hapus
          </button>
        </div>
      </div>
    </article>
  )
}
