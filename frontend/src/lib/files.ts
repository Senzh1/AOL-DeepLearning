export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/bmp']

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'Berkas harus berupa gambar JPG, PNG, WEBP atau BMP.'
  if (file.size > MAX_IMAGE_BYTES) return 'Ukuran gambar maksimal 15 MB.'
  return null
}
