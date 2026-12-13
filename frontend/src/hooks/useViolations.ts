import { useCallback } from 'react'
import { api } from '../lib/api'
import type { ViolationQuery } from '../types/api'
import { usePolling } from './usePolling'

export function useViolations({ limit, offset, camera_id, status, q }: ViolationQuery, intervalMs: number | null = null) {
  const fetcher = useCallback(
    (signal: AbortSignal) => api.listViolations({ limit, offset, camera_id, status, q }, signal),
    [limit, offset, camera_id, status, q],
  )
  return usePolling(fetcher, intervalMs)
}
