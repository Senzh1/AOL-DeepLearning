import { useContext } from 'react'
import { LiveContext } from '../context/live-context'

export function useLive() {
  const value = useContext(LiveContext)
  if (!value) throw new Error('useLive harus dipakai di dalam LiveProvider')
  return value
}
