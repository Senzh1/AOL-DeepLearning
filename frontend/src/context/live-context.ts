import { createContext } from 'react'
import type { SocketStatus } from '../hooks/useReconnectingWebSocket'
import type { Counts, Detection, Level, Violation } from '../types/api'

export interface LiveCameraStatus {
  level: Level
  counts: Counts
  totalViolations: number
  detections: Detection[]
  ts: string | number
  receivedAt: number
}

export interface LiveContextValue {
  socketStatus: SocketStatus
  nextRetryAt: number | null
  reconnect: () => void
  statuses: Record<string, LiveCameraStatus>
  violatedAt: Record<string, number>
  soundEnabled: boolean
  setSoundEnabled: (value: boolean) => void
  subscribeViolation: (listener: (violation: Violation) => void) => () => void
}

export const LiveContext = createContext<LiveContextValue | null>(null)
