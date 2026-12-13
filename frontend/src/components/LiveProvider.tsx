import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LiveContext, type LiveCameraStatus, type LiveContextValue } from '../context/live-context'
import { useReconnectingWebSocket } from '../hooks/useReconnectingWebSocket'
import { useStoredBoolean } from '../hooks/useStoredBoolean'
import { useToast } from '../hooks/useToast'
import { WS_URL } from '../lib/config'
import { SOUND_KEY } from '../lib/constants'
import { toLevel } from '../lib/levels'
import { burstToast, nextBurst, parseLiveMessage } from '../lib/live'
import { playViolationTone, unlockAudio } from '../lib/sound'
import type { Violation } from '../types/api'
import type { LiveProviderProps, ViolationBurst } from '../types/ui'

const EMPTY_COUNTS = { riders: 0, helm: 0, no_helm: 0 }

const ALARM_MS = 10000

export function LiveProvider({ children, url = WS_URL }: LiveProviderProps) {
  const [statuses, setStatuses] = useState<Record<string, LiveCameraStatus>>({})
  const [violatedAt, setViolatedAt] = useState<Record<string, number>>({})
  const [soundEnabled, setSoundStored] = useStoredBoolean(SOUND_KEY, false)
  const listeners = useRef(new Set<(violation: Violation) => void>())
  const soundRef = useRef(soundEnabled)
  const burstRef = useRef<ViolationBurst>({ count: 0, until: 0 })
  const { push } = useToast()

  useEffect(() => {
    soundRef.current = soundEnabled
  }, [soundEnabled])

  const handleMessage = useCallback(
    (raw: unknown) => {
      const message = parseLiveMessage(raw)
      if (!message) return
      if (message.type === 'status') {
        const key = String(message.camera_id)
        setStatuses((current) => ({
          ...current,
          [key]: {
            level: toLevel(message.level),
            counts: message.counts ?? EMPTY_COUNTS,
            totalViolations: message.total_violations ?? 0,
            detections: message.detections ?? [],
            ts: message.ts,
            receivedAt: Date.now(),
          },
        }))
        return
      }
      const violation = message.violation
      setViolatedAt((current) => ({ ...current, [String(violation.camera_id)]: Date.now() }))
      const burst = nextBurst(burstRef.current, Date.now(), ALARM_MS)
      burstRef.current = burst
      push({ tone: 'alarm', durationMs: ALARM_MS, ...burstToast(burst, violation) })
      if (soundRef.current && burst.count === 1) playViolationTone()
      listeners.current.forEach((listener) => listener(violation))
    },
    [push],
  )

  const socket = useReconnectingWebSocket(url, handleMessage)

  const setSoundEnabled = useCallback(
    (value: boolean) => {
      if (value) unlockAudio()
      setSoundStored(value)
    },
    [setSoundStored],
  )

  const subscribeViolation = useCallback((listener: (violation: Violation) => void) => {
    listeners.current.add(listener)
    return () => {
      listeners.current.delete(listener)
    }
  }, [])

  const value = useMemo<LiveContextValue>(
    () => ({
      socketStatus: socket.status,
      nextRetryAt: socket.nextRetryAt,
      reconnect: socket.reconnectNow,
      statuses,
      violatedAt,
      soundEnabled,
      setSoundEnabled,
      subscribeViolation,
    }),
    [socket.status, socket.nextRetryAt, socket.reconnectNow, statuses, violatedAt, soundEnabled, setSoundEnabled, subscribeViolation],
  )

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}
