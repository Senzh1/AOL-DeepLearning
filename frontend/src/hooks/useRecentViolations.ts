import { useEffect } from 'react'
import { mergeViolation } from '../lib/violations'
import { useLive } from './useLive'
import { useViolations } from './useViolations'

export function useRecentViolations(limit = 8) {
  const recent = useViolations({ limit }, 60000)
  const { subscribeViolation } = useLive()
  const setData = recent.setData

  useEffect(
    () =>
      subscribeViolation((violation) =>
        setData((current) => {
          if (!current) return { items: [violation], total: 1 }
          const items = mergeViolation(current.items, violation, limit)
          return items === current.items ? current : { items, total: current.total + 1 }
        }),
      ),
    [subscribeViolation, setData, limit],
  )

  return recent
}
