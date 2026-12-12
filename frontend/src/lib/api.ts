import { joinUrl, API_URL } from './config'
import type {
  Camera,
  CameraId,
  DetectResult,
  DetectionEvent,
  EventQuery,
  Health,
  NewCamera,
} from '../types/api'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }

  get isNetwork(): boolean {
    return this.status === 0
  }
}

export const NETWORK_MESSAGE = 'Server tidak dapat dihubungi. Pastikan backend berjalan lalu coba lagi.'

type FetchLike = typeof fetch

async function readDetail(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object' && 'detail' in body) {
      const detail = (body as { detail: unknown }).detail
      if (typeof detail === 'string' && detail.trim() !== '') return detail
      if (detail != null) return JSON.stringify(detail)
    }
  } catch {
    return `Permintaan gagal (${response.status})`
  }
  return `Permintaan gagal (${response.status})`
}

export function createApiClient(baseUrl: string = API_URL, fetchImpl: FetchLike = (...args) => fetch(...args)) {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response
    try {
      response = await fetchImpl(joinUrl(baseUrl, path), init)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error
      throw new ApiError(0, NETWORK_MESSAGE)
    }
    if (!response.ok) {
      throw new ApiError(response.status, await readDetail(response))
    }
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  return {
    baseUrl,
    health: (signal?: AbortSignal) => request<Health>('/health', { signal }),
    listCameras: (signal?: AbortSignal) => request<Camera[]>('/cameras', { signal }),
    createCamera: (input: NewCamera) =>
      request<Camera>('/cameras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    deleteCamera: (id: CameraId) =>
      request<void>(`/cameras/${encodeURIComponent(String(id))}`, { method: 'DELETE' }),
    streamUrl: (id: CameraId) => joinUrl(baseUrl, `/cameras/${encodeURIComponent(String(id))}/stream`),
    detect: (image: Blob, filename = 'gambar.jpg', signal?: AbortSignal) => {
      const form = new FormData()
      form.append('image', image, filename)
      return request<DetectResult>('/detect', { method: 'POST', body: form, signal })
    },
    listEvents: (query: EventQuery = {}, signal?: AbortSignal) => {
      const params = new URLSearchParams()
      if (query.limit != null) params.set('limit', String(query.limit))
      if (query.camera_id != null && query.camera_id !== '') params.set('camera_id', String(query.camera_id))
      const search = params.toString()
      return request<DetectionEvent[]>(`/events${search ? `?${search}` : ''}`, { signal })
    },
    assetUrl: (path: string) => joinUrl(baseUrl, path),
  }
}

export type ApiClient = ReturnType<typeof createApiClient>

export const api = createApiClient()

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return 'Terjadi kesalahan yang tidak diketahui.'
}
