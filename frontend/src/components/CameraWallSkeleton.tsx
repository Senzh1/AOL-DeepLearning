import { WALL_GRID } from '../lib/monitor'
import type { CameraWallSkeletonProps } from '../types/ui'
import { Skeleton } from './Skeleton'

export function CameraWallSkeleton({ columns }: CameraWallSkeletonProps) {
  return (
    <div aria-busy="true" aria-label="Memuat kamera">
      <Skeleton className="mb-4 h-7 w-40" />
      <div className={`grid gap-5 ${WALL_GRID[columns]}`}>
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-panel bg-surface shadow-raised" aria-hidden="true">
            <Skeleton className="aspect-video w-full" />
            <div className="flex flex-col gap-3 p-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
