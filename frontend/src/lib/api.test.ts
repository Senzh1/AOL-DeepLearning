import { describe, expect, it, vi } from 'vitest'
import { ApiError, NETWORK_MESSAGE, createApiClient, violationSearch } from './api'
import { joinUrl, normalizeBaseUrl, toWebSocketUrl } from './config'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const violation = {
  id: 7,
  camera_id: 'c1',
  camera_name: 'Simpang Lima',
  track_id: 12,
  conf: 0.83,
  created_at: '2026-12-13T02:00:00Z',
  status: 'valid',
  plate: 'B 1234 XYZ',
  note: null,
  snapshot_url: '/snapshots/7_full.jpg',
  evidence_url: '/snapshots/7_crop.jpg',
}

describe('config', () => {
  it('falls back to the default base url and strips trailing slashes', () => {
    expect(normalizeBaseUrl(undefined)).toBe('http://127.0.0.1:8000')
    expect(normalizeBaseUrl('  ')).toBe('http://127.0.0.1:8000')
    expect(normalizeBaseUrl('https://api.contoh.id/')).toBe('https://api.contoh.id')
  })

  it('derives websocket urls from the api base', () => {
    expect(toWebSocketUrl('http://127.0.0.1:8000')).toBe('ws://127.0.0.1:8000/ws')
    expect(toWebSocketUrl('https://api.contoh.id')).toBe('wss://api.contoh.id/ws')
    expect(toWebSocketUrl('https://api.contoh.id/v1')).toBe('wss://api.contoh.id/v1/ws')
  })

  it('joins relative snapshot paths and keeps absolute urls', () => {
    expect(joinUrl('http://x:8000', '/snapshots/a.jpg')).toBe('http://x:8000/snapshots/a.jpg')
    expect(joinUrl('http://x:8000', 'snapshots/a.jpg')).toBe('http://x:8000/snapshots/a.jpg')
    expect(joinUrl('http://x:8000', 'https://cdn.id/a.jpg')).toBe('https://cdn.id/a.jpg')
  })
})

describe('violationSearch', () => {
  it('only includes provided and meaningful params', () => {
    expect(violationSearch({})).toBe('')
    expect(violationSearch({ limit: 25, offset: 0 })).toBe('?limit=25')
    expect(violationSearch({ limit: 25, offset: 50, camera_id: 'c 1', status: 'baru', q: '  b 12 ' })).toBe(
      '?limit=25&offset=50&camera_id=c+1&status=baru&q=b+12',
    )
    expect(violationSearch({ camera_id: '', q: '   ' })).toBe('')
  })
})

describe('api client', () => {
  it('reads health including the rider filter flag', async () => {
    const health = { status: 'ok', model_loaded: true, model: 'helm.pt', rider_filter: true }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(health))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.health()).resolves.toEqual(health)
    expect(fetchMock).toHaveBeenCalledWith('http://api/health', expect.objectContaining({}))
  })

  it('creates a camera with a json body', async () => {
    const camera = {
      id: 'c1',
      name: 'Simpang Lima',
      source: 'a.mp4',
      running: true,
      level: 'aman',
      counts: { riders: 0, helm: 0, no_helm: 0 },
      total_violations: 0,
      fps: 0,
      last_frame_at: null,
    }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(camera, 201))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.createCamera({ name: 'Simpang Lima', source: 'a.mp4' })).resolves.toEqual(camera)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api/cameras')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(init.body)).toEqual({ name: 'Simpang Lima', source: 'a.mp4' })
  })

  it('handles 204 on delete and encodes the id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.deleteCamera('a b')).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('http://api/cameras/a%20b', { method: 'DELETE' })
  })

  it('builds stream and snapshot urls', () => {
    const client = createApiClient('http://api', vi.fn())
    expect(client.streamUrl(3)).toBe('http://api/cameras/3/stream')
    expect(client.snapshotUrl('cam 2')).toBe('http://api/cameras/cam%202/snapshot')
    expect(client.assetUrl('/snapshots/x.jpg')).toBe('http://api/snapshots/x.jpg')
  })

  it('sends the image as multipart field named image', async () => {
    const result = { width: 10, height: 10, ms: 5, detections: [], motorcycles: [], summary: { helm: 0, no_helm: 0, violations: 0 } }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(result))
    const client = createApiClient('http://api', fetchMock)
    const blob = new Blob(['x'], { type: 'image/png' })
    await expect(client.detect(blob, 'tes.png')).resolves.toEqual(result)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api/detect')
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
    const sent = (init.body as FormData).get('image')
    expect(sent).toBeInstanceOf(Blob)
    expect((sent as File).name).toBe('tes.png')
  })

  it('lists violations with server side pagination params', async () => {
    const page = { items: [violation], total: 41 }
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(page)))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.listViolations()).resolves.toEqual(page)
    await client.listViolations({ limit: 25, offset: 25, status: 'ditolak' })
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      'http://api/violations',
      'http://api/violations?limit=25&offset=25&status=ditolak',
    ])
  })

  it('patches a violation for officer verification', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(violation))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.updateViolation(7, { status: 'valid', plate: 'B 1234 XYZ', note: null })).resolves.toEqual(violation)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api/violations/7')
    expect(init.method).toBe('PATCH')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(init.body)).toEqual({ status: 'valid', plate: 'B 1234 XYZ', note: null })
  })

  it('reads stats', async () => {
    const stats = { total: 3, today: 1, by_status: { baru: 1, valid: 1, ditolak: 1 }, by_camera: [], by_hour: [] }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(stats))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.stats()).resolves.toEqual(stats)
    expect(fetchMock.mock.calls[0][0]).toBe('http://api/stats')
  })

  it('turns error responses into ApiError with the detail message', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ detail: 'Sumber video tidak dapat dibuka' }, 400))
    const client = createApiClient('http://api', fetchMock)
    const error = await client.createCamera({ name: 'a', source: 'b' }).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(400)
    expect((error as ApiError).message).toBe('Sumber video tidak dapat dibuka')
  })

  it('falls back to a generic message when the error body is not json', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('oops', { status: 500 }))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.listCameras()).rejects.toMatchObject({ status: 500, message: 'Permintaan gagal (500)' })
  })

  it('reports network failures as status 0', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    const client = createApiClient('http://api', fetchMock)
    const error = (await client.listCameras().catch((err: unknown) => err)) as ApiError
    expect(error.isNetwork).toBe(true)
    expect(error.message).toBe(NETWORK_MESSAGE)
  })

  it('rethrows aborts untouched', async () => {
    const abort = new DOMException('aborted', 'AbortError')
    const fetchMock = vi.fn().mockRejectedValue(abort)
    const client = createApiClient('http://api', fetchMock)
    await expect(client.listCameras()).rejects.toBe(abort)
  })
})
