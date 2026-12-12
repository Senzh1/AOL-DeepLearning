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
