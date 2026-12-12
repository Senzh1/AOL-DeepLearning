import { useContext } from 'react'
import { ToastContext } from '../context/toast-context'

export function useToast() {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast harus dipakai di dalam ToastProvider')
  return value
}
