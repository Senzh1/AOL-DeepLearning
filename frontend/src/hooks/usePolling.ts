import { useCallback, useEffect, useState } from 'react'

export interface PollingState<T> {
  data: T | undefined
  error: unknown
  loading: boolean
  refresh: () => void
  setData: (updater: (current: T | undefined) => T | undefined) => void
}

type Fetcher<T> = (signal: AbortSignal) => Promise<T>

export function usePolling<T>(fetcher: Fetcher<T>, intervalMs: number | null): PollingState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined)
  const [error, setError] = useState<unknown>(null)
  const [tick, setTick] = useState(0)
  const [settled, setSettled] = useState<{ fetcher: Fetcher<T>; tick: number } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | null = null
    let active = true

    const run = async () => {
      try {
        const result = await fetcher(controller.signal)
        if (!active) return
        setDataState(result)
        setError(null)
      } catch (err) {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return
        setError(err)
      } finally {
        if (active) {
          setSettled({ fetcher, tick })
          if (intervalMs != null) timer = setTimeout(run, intervalMs)
        }
      }
    }

    void run()

    return () => {
      active = false
      controller.abort()
      if (timer) clearTimeout(timer)
    }
  }, [fetcher, intervalMs, tick])

  const loading = settled === null || settled.fetcher !== fetcher || settled.tick !== tick
  const refresh = useCallback(() => setTick((value) => value + 1), [])
  const setData = useCallback((updater: (current: T | undefined) => T | undefined) => {
    setDataState((current) => updater(current))
  }, [])

  return { data, error, loading, refresh, setData }
}
