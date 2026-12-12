import { useCallback } from 'react'
import { api } from '../lib/api'
import type { CameraId } from '../types/api'
import { usePolling } from './usePolling'

export function useEvents(limit: number, cameraId: CameraId | null) {
  const fetcher = useCallback(
    (signal: AbortSignal) => api.listEvents({ limit, camera_id: cameraId ?? undefined }, signal),
    [limit, cameraId],
  )
  return usePolling(fetcher, null)
}
