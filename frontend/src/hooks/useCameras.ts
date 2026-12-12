import { useCallback } from 'react'
import { api } from '../lib/api'
import { usePolling } from './usePolling'

export function useCameras(intervalMs: number | null = 5000) {
  const fetcher = useCallback((signal: AbortSignal) => api.listCameras(signal), [])
  return usePolling(fetcher, intervalMs)
}
