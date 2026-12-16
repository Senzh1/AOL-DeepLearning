import { useCallback } from 'react'
import { BROWSER_MODE } from '../lib/config'
import { parseLiveMessage } from '../lib/live'
import type { LiveMessage } from '../types/api'
import { useEngineMessages } from './useEngineMessages'
import { useReconnectingWebSocket, type ReconnectingSocket } from './useReconnectingWebSocket'

function useServerMessages(onMessage: (message: LiveMessage) => void, url: string): ReconnectingSocket {
  const handle = useCallback(
    (raw: unknown) => {
      const message = parseLiveMessage(raw)
      if (message) onMessage(message)
    },
    [onMessage],
  )
  return useReconnectingWebSocket(url, handle)
}

export const useLiveSource: typeof useServerMessages = BROWSER_MODE ? useEngineMessages : useServerMessages
