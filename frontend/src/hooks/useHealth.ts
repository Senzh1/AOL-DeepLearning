import { useCallback } from 'react'
import { api } from '../lib/api'
import { usePolling } from './usePolling'

export function useHealth(intervalMs = 10000) {
  const fetcher = useCallback((signal: AbortSignal) => api.health(signal), [])
  return usePolling(fetcher, intervalMs)
}
