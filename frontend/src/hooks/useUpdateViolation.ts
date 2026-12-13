import { useCallback, useState } from 'react'
import { api } from '../lib/api'
import { VIOLATION_UPDATED_EVENT } from '../lib/constants'
import type { Violation, ViolationStatus, ViolationUpdate } from '../types/api'

export function useUpdateViolation() {
  const [saving, setSaving] = useState<ViolationStatus | null>(null)

  const update = useCallback(async (id: Violation['id'], patch: ViolationUpdate & { status: ViolationStatus }) => {
    setSaving(patch.status)
    try {
      const updated = await api.updateViolation(id, patch)
      window.dispatchEvent(new Event(VIOLATION_UPDATED_EVENT))
      return updated
    } finally {
      setSaving(null)
    }
  }, [])

  return { saving, update }
}
