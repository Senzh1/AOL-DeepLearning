import { describe, expect, it, vi } from 'vitest'
import { ApiError, NETWORK_MESSAGE, createApiClient } from './api'
import { joinUrl, normalizeBaseUrl, toWebSocketUrl } from './config'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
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

describe('api client', () => {
  it('reads health', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 'ok', model_loaded: true, model: 'best.pt' }))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.health()).resolves.toEqual({ status: 'ok', model_loaded: true, model: 'best.pt' })
    expect(fetchMock).toHaveBeenCalledWith('http://api/health', expect.objectContaining({}))
  })

  it('creates a camera with a json body', async () => {
    const camera = { id: 'c1', name: 'Gudang', source: 'a.mp4', running: true, level: 'aman', hits: { smoke: 0, fire: 0 }, fps: 0, last_frame_at: null }
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(camera, 201))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.createCamera({ name: 'Gudang', source: 'a.mp4' })).resolves.toEqual(camera)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api/cameras')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(init.body)).toEqual({ name: 'Gudang', source: 'a.mp4' })
  })

  it('handles 204 on delete and encodes the id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    const client = createApiClient('http://api', fetchMock)
    await expect(client.deleteCamera('a b')).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('http://api/cameras/a%20b', { method: 'DELETE' })
  })

  it('builds the stream url', () => {
    const client = createApiClient('http://api', vi.fn())
    expect(client.streamUrl(3)).toBe('http://api/cameras/3/stream')
  })

  it('sends the image as multipart field named image', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ width: 10, height: 10, ms: 5, detections: [] }))
    const client = createApiClient('http://api', fetchMock)
    const blob = new Blob(['x'], { type: 'image/png' })
    await client.detect(blob, 'tes.png')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api/detect')
    expect(init.method).toBe('POST')
    expect(init.body).toBeInstanceOf(FormData)
    const sent = (init.body as FormData).get('image')
    expect(sent).toBeInstanceOf(Blob)
    expect((sent as File).name).toBe('tes.png')
  })

  it('builds the events query string only with provided params', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse([])))
    const client = createApiClient('http://api', fetchMock)
    await client.listEvents()
    await client.listEvents({ limit: 50 })
    await client.listEvents({ limit: 20, camera_id: 'cam-1' })
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      'http://api/events',
      'http://api/events?limit=50',
      'http://api/events?limit=20&camera_id=cam-1',
    ])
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
