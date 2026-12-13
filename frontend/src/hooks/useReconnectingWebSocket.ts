import { useCallback, useEffect, useRef, useState } from 'react'
import { backoffDelay } from '../lib/live'

export type SocketStatus = 'connecting' | 'open' | 'closed'

export interface ReconnectOptions {
  baseDelayMs?: number
  maxDelayMs?: number
  enabled?: boolean
}

export interface ReconnectingSocket {
  status: SocketStatus
  attempt: number
  nextRetryAt: number | null
  reconnectNow: () => void
}

export function useReconnectingWebSocket(
  url: string,
  onMessage: (data: unknown) => void,
  { baseDelayMs = 1000, maxDelayMs = 30000, enabled = true }: ReconnectOptions = {},
): ReconnectingSocket {
  const [status, setStatus] = useState<SocketStatus>('connecting')
  const [attempt, setAttempt] = useState(0)
  const [nextRetryAt, setNextRetryAt] = useState<number | null>(null)
  const [generation, setGeneration] = useState(0)
  const handlerRef = useRef(onMessage)

  useEffect(() => {
    handlerRef.current = onMessage
  }, [onMessage])

  useEffect(() => {
    if (!enabled) return
    let socket: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout> | null = null
    let failures = 0
    let disposed = false

    const connect = () => {
      if (disposed) return
      setStatus('connecting')
      setNextRetryAt(null)
      try {
        socket = new WebSocket(url)
      } catch {
        scheduleRetry()
        return
      }
      socket.onopen = () => {
        failures = 0
        setAttempt(0)
        setStatus('open')
      }
      socket.onmessage = (event: MessageEvent) => {
        handlerRef.current(event.data)
      }
      socket.onerror = () => {
        socket?.close()
      }
      socket.onclose = () => {
        socket = null
        if (!disposed) scheduleRetry()
      }
    }

    const scheduleRetry = () => {
      if (disposed || timer) return
      const delay = backoffDelay(failures, baseDelayMs, maxDelayMs)
      failures += 1
      setAttempt(failures)
      setStatus('closed')
      setNextRetryAt(Date.now() + delay)
      timer = setTimeout(() => {
        timer = null
        connect()
      }, delay)
    }

    connect()

    return () => {
      disposed = true
      if (timer) clearTimeout(timer)
      if (socket) {
        socket.onopen = null
        socket.onmessage = null
        socket.onerror = null
        socket.onclose = null
        socket.close()
      }
    }
  }, [url, baseDelayMs, maxDelayMs, enabled, generation])

  const reconnectNow = useCallback(() => {
    setGeneration((value) => value + 1)
  }, [])

  return { status, attempt, nextRetryAt, reconnectNow }
}
