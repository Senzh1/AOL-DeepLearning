import { createContext } from 'react'
import type { SocketStatus } from '../hooks/useReconnectingWebSocket'
import type { Detection, DetectionEvent, Hits, Level } from '../types/api'

export interface LiveCameraStatus {
  level: Level
  hits: Hits
  detections: Detection[]
  ts: string | number
  receivedAt: number
}

export interface LiveContextValue {
  socketStatus: SocketStatus
  nextRetryAt: number | null
  reconnect: () => void
  statuses: Record<string, LiveCameraStatus>
  alarmedAt: Record<string, number>
  soundEnabled: boolean
  setSoundEnabled: (value: boolean) => void
  subscribeAlarm: (listener: (event: DetectionEvent) => void) => () => void
}

export const LiveContext = createContext<LiveContextValue | null>(null)
