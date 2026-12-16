import { useCallback, useEffect } from 'react'
import { engine } from '../engine/engine'
import type { LiveMessage } from '../types/api'
import type { ReconnectingSocket } from './useReconnectingWebSocket'

export function useEngineMessages(onMessage: (message: LiveMessage) => void): ReconnectingSocket {
  useEffect(() => {
    if (!engine) return
    const unsubscribe = engine.subscribe(onMessage)
    void engine.start()
    return unsubscribe
  }, [onMessage])

  const reconnectNow = useCallback(() => window.location.reload(), [])

  return { status: 'open', attempt: 0, nextRetryAt: null, reconnectNow }
}
