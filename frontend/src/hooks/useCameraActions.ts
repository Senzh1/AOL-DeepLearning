import { useCallback, useState } from 'react'
import { api } from '../lib/api'
import type { Camera, NewCamera } from '../types/api'

export function useCreateCamera() {
  const [submitting, setSubmitting] = useState(false)

  const create = useCallback(async (input: NewCamera): Promise<Camera> => {
    setSubmitting(true)
    try {
      return await api.createCamera(input)
    } finally {
      setSubmitting(false)
    }
  }, [])

  return { submitting, create }
}

export function useDeleteCamera() {
  const [deleting, setDeleting] = useState(false)

  const remove = useCallback(async (camera: Camera) => {
    setDeleting(true)
    try {
      await api.deleteCamera(camera.id)
    } finally {
      setDeleting(false)
    }
  }, [])

  return { deleting, remove }
}
