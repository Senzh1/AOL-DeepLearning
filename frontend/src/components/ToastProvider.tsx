import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type Toast, type ToastInput, type ToastTone } from '../context/toast-context'

const toneBar: Record<ToastTone, string> = {
  info: 'bg-ink-soft',
  success: 'bg-aman-500',
  error: 'bg-waspada-500',
  alarm: 'bg-alarm-500',
}

const MAX_TOASTS = 4

export function ToastProvider({ children }: { children: ReactNode }) {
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
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end"
        aria-live="polite"
        aria-relevant="additions"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'alarm' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-fit min-w-[min(20rem,calc(100vw-2rem))] max-w-[min(26rem,calc(100vw-2rem))] animate-toast-in overflow-hidden rounded-panel border border-line bg-surface shadow-overlay"
          >
            <span className={`w-1 shrink-0 ${toneBar[toast.tone]}`} aria-hidden="true" />
            <div className="flex flex-1 items-start gap-3 px-4 py-3">
              <div className="flex-1">
                <p className={`text-sm font-semibold ${toast.tone === 'alarm' ? 'text-alarm-700' : 'text-ink'}`}>
                  {toast.title}
                </p>
                {toast.description ? <p className="mt-0.5 text-sm text-muted">{toast.description}</p> : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="-mr-1 rounded-control px-1.5 text-sm text-muted hover:bg-sunken hover:text-ink"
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
