import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LiveContext, type LiveCameraStatus, type LiveContextValue } from '../context/live-context'
import { useReconnectingWebSocket } from '../hooks/useReconnectingWebSocket'
import { useStoredBoolean } from '../hooks/useStoredBoolean'
import { useToast } from '../hooks/useToast'
import { formatConfidence } from '../lib/boxes'
import { WS_URL } from '../lib/config'
import { toLevel } from '../lib/levels'
import { parseLiveMessage } from '../lib/live'
import { playViolationTone, unlockAudio } from '../lib/sound'
import type { Violation } from '../types/api'

const EMPTY_COUNTS = { riders: 0, helm: 0, no_helm: 0 }

export function LiveProvider({ children, url = WS_URL }: { children: ReactNode; url?: string }) {
  const [statuses, setStatuses] = useState<Record<string, LiveCameraStatus>>({})
  const [violatedAt, setViolatedAt] = useState<Record<string, number>>({})
  const [soundEnabled, setSoundStored] = useStoredBoolean('tilang-helm:suara', false)
  const listeners = useRef(new Set<(violation: Violation) => void>())
  const soundRef = useRef(soundEnabled)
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
      push({
        tone: 'alarm',
        title: `Pengendara tanpa helm di ${violation.camera_name || `kamera ${violation.camera_id}`}`,
        description: `Keyakinan ${formatConfidence(violation.conf)}. Buka Riwayat Pelanggaran untuk verifikasi.`,
      })
      if (soundRef.current) playViolationTone()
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
