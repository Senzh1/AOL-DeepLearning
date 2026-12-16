import { createBrowserApi } from '../engine/browser-api'
import { engine } from '../engine/engine'
import { joinUrl, API_URL } from './config'
import type {
  Camera,
  CameraId,
  DetectResult,
  Health,
  NewCamera,
  Stats,
  Violation,
  ViolationPage,
  ViolationQuery,
  ViolationUpdate,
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

export function violationSearch(query: ViolationQuery): string {
  const params = new URLSearchParams()
  if (query.limit != null) params.set('limit', String(query.limit))
  if (query.offset != null && query.offset > 0) params.set('offset', String(query.offset))
  if (query.camera_id != null && query.camera_id !== '') params.set('camera_id', String(query.camera_id))
  if (query.status) params.set('status', query.status)
  const q = query.q?.trim()
  if (q) params.set('q', q)
  const search = params.toString()
  return search ? `?${search}` : ''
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

  const cameraPath = (id: CameraId) => `/cameras/${encodeURIComponent(String(id))}`

  return {
    baseUrl,
    health: (signal?: AbortSignal) => request<Health>('/health', { signal }),
    listCameras: (signal?: AbortSignal) => request<Camera[]>('/cameras', { signal }),
    createCamera: (input: NewCamera) =>
      request<Camera>('/cameras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: input.name, source: input.source }),
      }),
    deleteCamera: (id: CameraId) => request<void>(cameraPath(id), { method: 'DELETE' }),
    streamUrl: (id: CameraId) => joinUrl(baseUrl, `${cameraPath(id)}/stream`),
    snapshotUrl: (id: CameraId) => joinUrl(baseUrl, `${cameraPath(id)}/snapshot`),
    detect: (image: Blob, filename = 'gambar.jpg', signal?: AbortSignal) => {
      const form = new FormData()
      form.append('image', image, filename)
      return request<DetectResult>('/detect', { method: 'POST', body: form, signal })
    },
    listViolations: (query: ViolationQuery = {}, signal?: AbortSignal) =>
      request<ViolationPage>(`/violations${violationSearch(query)}`, { signal }),
    updateViolation: (id: Violation['id'], patch: ViolationUpdate) =>
      request<Violation>(`/violations/${encodeURIComponent(String(id))}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      }),
    stats: (signal?: AbortSignal) => request<Stats>('/stats', { signal }),
    assetUrl: (path: string) => joinUrl(baseUrl, path),
  }
}

export type ApiClient = ReturnType<typeof createApiClient>

export const api: ApiClient = engine ? createBrowserApi(engine) : createApiClient()

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return 'Terjadi kesalahan yang tidak diketahui.'
}
