import { WALL_GRID } from '../lib/monitor'
import type { CameraWallProps } from '../types/ui'
import { CameraTile } from './CameraTile'

export function CameraWall({ cameras, statuses, columns, onOpen, onRemove }: CameraWallProps) {
  return (
    <section aria-label="Dinding kamera" className="rounded-panel bg-wall p-2 sm:p-3">
      <div className={`grid gap-2 sm:gap-3 ${WALL_GRID[columns]}`}>
        {cameras.map((camera) => (
          <CameraTile key={String(camera.id)} camera={camera} live={statuses[String(camera.id)]} onOpen={onOpen} onRemove={onRemove} />
        ))}
      </div>
    </section>
  )
}
