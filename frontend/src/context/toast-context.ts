import { createContext } from 'react'

export type ToastTone = 'info' | 'success' | 'error' | 'alarm'

export interface ToastInput {
  title: string
  description?: string
  tone?: ToastTone
  durationMs?: number
}

export interface Toast extends Required<Omit<ToastInput, 'description'>> {
  id: number
  description?: string
}

export interface ToastContextValue {
  push: (toast: ToastInput) => number
  dismiss: (id: number) => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)
