import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, errorMessage } from '../lib/api'
import type { DetectResult } from '../types/api'
import type { DetectError } from '../types/ui'

export function useDetect() {
  const [result, setResult] = useState<DetectResult | null>(null)
  const [error, setError] = useState<DetectError | null>(null)
  const [running, setRunning] = useState(false)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  const detect = useCallback(async (target: File) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setRunning(true)
    setError(null)
    setResult(null)
    try {
      const response = await api.detect(target, target.name, controller.signal)
      if (!controller.signal.aborted) setResult(response)
    } catch (err) {
      if (controller.signal.aborted) return
      setError({ message: errorMessage(err), network: err instanceof ApiError && err.isNetwork })
    } finally {
      if (!controller.signal.aborted) setRunning(false)
    }
  }, [])

  return { result, error, running, detect, setError }
}
