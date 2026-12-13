import { useEffect } from 'react'
import { VIOLATION_UPDATED_EVENT } from '../lib/constants'
import { useLive } from './useLive'
import { useViolations } from './useViolations'

export function usePendingCount(): number | undefined {
  const pending = useViolations({ limit: 1, status: 'baru' }, 30000)
  const { subscribeViolation } = useLive()
  const refresh = pending.refresh

  useEffect(() => subscribeViolation(() => refresh()), [subscribeViolation, refresh])

  useEffect(() => {
    window.addEventListener(VIOLATION_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(VIOLATION_UPDATED_EVENT, refresh)
  }, [refresh])

  return pending.data?.total
}
