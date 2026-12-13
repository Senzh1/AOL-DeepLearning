import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToastContext, type Toast, type ToastInput, type ToastTone } from '../context/toast-context'
import type { GlyphShape, ProviderProps } from '../types/ui'
import { StatusGlyph } from './StatusGlyph'

const toneGlyph: Record<ToastTone, { shape: GlyphShape; color: string }> = {
  info: { shape: 'dash', color: 'text-muted' },
  success: { shape: 'square', color: 'text-aman-strong' },
  error: { shape: 'diamond', color: 'text-waspada-strong' },
  alarm: { shape: 'ring', color: 'text-alarm-strong' },
}

const MAX_TOASTS = 1

export function ToastProvider({ children }: ProviderProps) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const counter = useRef(0)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id))
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  const push = useCallback(
    (input: ToastInput) => {
      counter.current += 1
      const id = counter.current
      const toast: Toast = {
        id,
        title: input.title,
        description: input.description,
        tone: input.tone ?? 'info',
        durationMs: input.durationMs ?? (input.tone === 'alarm' ? 10000 : 5000),
      }
      setToasts((list) => [...list, toast].slice(-MAX_TOASTS))
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), toast.durationMs),
      )
      return id
    },
    [dismiss],
  )

  useEffect(() => {
    const map = timers.current
    return () => {
      map.forEach((timer) => clearTimeout(timer))
      map.clear()
    }
  }, [])

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-16 z-50 flex flex-col items-center gap-2 p-4 sm:items-end md:bottom-0"
        aria-live="polite"
        aria-relevant="additions"
      >
        {toasts.map((toast) => (
          <div
            key={toast.tone}
            role={toast.tone === 'alarm' ? 'alert' : 'status'}
            className={`pointer-events-auto flex w-fit min-w-[min(20rem,calc(100vw-2rem))] max-w-[min(26rem,calc(100vw-2rem))] animate-rise-in items-start gap-3 rounded-panel border px-4 py-3 shadow-overlay ${toast.tone === 'alarm' ? 'border-alarm-line bg-alarm-tint' : 'border-line bg-surface'}`}
          >
            <StatusGlyph shape={toneGlyph[toast.tone].shape} className={`mt-1.5 ${toneGlyph[toast.tone].color}`} />
            <div className="flex flex-1 items-start gap-3">
              <div className="flex-1">
                <p className={`text-sm font-semibold ${toast.tone === 'alarm' ? 'text-alarm-strong' : 'text-ink'}`}>
                  {toast.title}
                </p>
                {toast.description ? <p className="mt-0.5 text-sm text-ink-soft">{toast.description}</p> : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="-my-0.5 -mr-1.5 rounded-control px-1.5 py-0.5 text-sm font-medium text-muted hover:bg-sunken hover:text-ink"
                aria-label="Tutup notifikasi"
              >
                Tutup
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
