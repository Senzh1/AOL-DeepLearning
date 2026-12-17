import type { SourceKind } from '../types/api'

export interface CameraFieldErrors {
  name?: string
  source?: string
}

export function validateCamera(name: string, source: string): CameraFieldErrors {
  const errors: CameraFieldErrors = {}
  if (name.trim() === '') errors.name = 'Nama kamera wajib diisi.'
  if (source.trim() === '') errors.source = 'Sumber video wajib diisi.'
  return errors
}

export function validateBrowserCamera(name: string, kind: SourceKind, file: File | null): CameraFieldErrors {
  const errors: CameraFieldErrors = {}
  if (kind !== 'cctv' && name.trim() === '') errors.name = 'Nama kamera wajib diisi.'
  if (kind === 'file' && !file) errors.source = 'Pilih file video dulu.'
  return errors
}
