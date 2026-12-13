import { useCallback } from 'react'
import { api } from '../lib/api'
import { usePolling } from './usePolling'

export function useStats(intervalMs: number | null = 30000) {
  const fetcher = useCallback((signal: AbortSignal) => api.stats(signal), [])
  return usePolling(fetcher, intervalMs)
}
