import { WALL_GRID } from '../lib/monitor'
import type { CameraWallSkeletonProps } from '../types/ui'

export function CameraWallSkeleton({ columns }: CameraWallSkeletonProps) {
  return (
    <div className="rounded-panel bg-wall p-2 sm:p-3" aria-busy="true" aria-label="Memuat kamera">
      <div className={`grid gap-2 sm:gap-3 ${WALL_GRID[columns]}`}>
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-panel border-2 border-wall-line bg-wall-raised" aria-hidden="true">
            <span className="block aspect-video w-full animate-skeleton bg-wall" />
            <div className="flex gap-5 px-3 py-3">
              <span className="block h-4 w-20 animate-skeleton rounded-xs bg-wall-line" />
              <span className="block h-4 w-14 animate-skeleton rounded-xs bg-wall-line" />
              <span className="block h-4 w-20 animate-skeleton rounded-xs bg-wall-line" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
