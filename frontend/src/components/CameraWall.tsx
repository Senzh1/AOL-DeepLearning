import { WALL_GRID } from '../lib/monitor'
import type { CameraWallProps } from '../types/ui'
import { CameraTile } from './CameraTile'

export function CameraWall({ cameras, statuses, columns, onOpen, onRemove }: CameraWallProps) {
  return (
    <section aria-labelledby="wall-title">
      <h2 id="wall-title" className="mb-4 text-lg font-bold text-ink">
        Siaran kamera
      </h2>
      <div className={`grid gap-5 ${WALL_GRID[columns]}`}>
        {cameras.map((camera) => (
          <CameraTile key={String(camera.id)} camera={camera} live={statuses[String(camera.id)]} onOpen={onOpen} onRemove={onRemove} />
        ))}
      </div>
    </section>
  )
}
