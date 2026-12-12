import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LiveContext, type LiveCameraStatus, type LiveContextValue } from '../context/live-context'
import { useReconnectingWebSocket } from '../hooks/useReconnectingWebSocket'
import { useStoredBoolean } from '../hooks/useStoredBoolean'
import { useToast } from '../hooks/useToast'
import { CLASS_LABEL, formatConfidence } from '../lib/boxes'
import { WS_URL } from '../lib/config'
import { parseLiveMessage } from '../lib/live'
import { playAlarmTone, unlockAudio } from '../lib/sound'
import type { DetectionEvent } from '../types/api'

export function LiveProvider({ children, url = WS_URL }: { children: ReactNode; url?: string }) {
  const [statuses, setStatuses] = useState<Record<string, LiveCameraStatus>>({})
  const [alarmedAt, setAlarmedAt] = useState<Record<string, number>>({})
  const [soundEnabled, setSoundStored] = useStoredBoolean('deteksi-asap:suara', false)
  const listeners = useRef(new Set<(event: DetectionEvent) => void>())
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
            level: message.level,
            hits: message.hits,
            detections: message.detections ?? [],
            ts: message.ts,
            receivedAt: Date.now(),
          },
        }))
        return
      }
      const event = message.event
      setAlarmedAt((current) => ({ ...current, [String(event.camera_id)]: Date.now() }))
      push({
        tone: 'alarm',
        title: `Alarm di ${event.camera_name || `kamera ${event.camera_id}`}`,
        description: `${CLASS_LABEL[event.cls] ?? event.cls} terdeteksi dengan keyakinan ${formatConfidence(event.conf)}`,
      })
      if (soundRef.current) playAlarmTone()
      listeners.current.forEach((listener) => listener(event))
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

  const subscribeAlarm = useCallback((listener: (event: DetectionEvent) => void) => {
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
      alarmedAt,
      soundEnabled,
      setSoundEnabled,
      subscribeAlarm,
    }),
    [socket.status, socket.nextRetryAt, socket.reconnectNow, statuses, alarmedAt, soundEnabled, setSoundEnabled, subscribeAlarm],
  )

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>
}
