import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backoffDelay, parseLiveMessage } from '../lib/live'
import { useReconnectingWebSocket } from './useReconnectingWebSocket'

class MockSocket {
  static instances: MockSocket[] = []
  url: string
  closed = false
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null

  constructor(url: string) {
    this.url = url
    MockSocket.instances.push(this)
  }

  close() {
    if (this.closed) return
    this.closed = true
    this.onclose?.()
  }

  open() {
    this.onopen?.()
  }

  receive(data: unknown) {
    this.onmessage?.({ data })
  }

  drop() {
    this.onerror?.()
  }

  static latest() {
    return MockSocket.instances[MockSocket.instances.length - 1]
  }
}

describe('backoffDelay', () => {
  it('doubles each attempt and caps at the maximum', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((n) => backoffDelay(n, 1000, 30000))).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000,
    ])
    expect(backoffDelay(-3, 500, 10000)).toBe(500)
  })
})

describe('parseLiveMessage', () => {
  it('accepts status messages', () => {
    const status = {
      type: 'status',
      camera_id: 'c1',
      level: 'pelanggaran',
      counts: { riders: 3, helm: 2, no_helm: 1 },
      total_violations: 4,
      detections: [{ cls: 1, name: 'no_helm', conf: 0.9, box: [1, 2, 3, 4], rider: true }],
      ts: '2026-12-13T02:00:00Z',
    }
    expect(parseLiveMessage(JSON.stringify(status))).toEqual(status)
  })

  it('accepts violation messages', () => {
    const message = {
      type: 'violation',
      violation: { id: 9, camera_id: 'c1', camera_name: 'Simpang', status: 'baru', evidence_url: '/snapshots/9.jpg' },
    }
    expect(parseLiveMessage(JSON.stringify(message))).toEqual(message)
  })

  it('rejects invalid payloads', () => {
    expect(parseLiveMessage('not json')).toBeNull()
    expect(parseLiveMessage('null')).toBeNull()
    expect(parseLiveMessage(JSON.stringify({ type: 'other' }))).toBeNull()
    expect(parseLiveMessage(JSON.stringify({ type: 'status' }))).toBeNull()
    expect(parseLiveMessage(JSON.stringify({ type: 'violation' }))).toBeNull()
    expect(parseLiveMessage(JSON.stringify({ type: 'violation', violation: { camera_id: 'c1' } }))).toBeNull()
    expect(parseLiveMessage(JSON.stringify({ type: 'alarm', event: { id: 1, camera_id: 'c1' } }))).toBeNull()
    expect(parseLiveMessage(42)).toBeNull()
  })
})

describe('useReconnectingWebSocket', () => {
  beforeEach(() => {
    MockSocket.instances = []
    vi.useFakeTimers()
    vi.stubGlobal('WebSocket', MockSocket)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('connects, reports open and forwards messages', () => {
    const onMessage = vi.fn()
    const { result } = renderHook(() => useReconnectingWebSocket('ws://host/ws', onMessage))
    expect(result.current.status).toBe('connecting')
    expect(MockSocket.latest().url).toBe('ws://host/ws')
    act(() => MockSocket.latest().open())
    expect(result.current.status).toBe('open')
    act(() => MockSocket.latest().receive('{"type":"status"}'))
    expect(onMessage).toHaveBeenCalledWith('{"type":"status"}')
  })

  it('reconnects with exponential backoff and resets after success', () => {
    const { result } = renderHook(() =>
      useReconnectingWebSocket('ws://host/ws', vi.fn(), { baseDelayMs: 100, maxDelayMs: 1000 }),
    )
    expect(MockSocket.instances).toHaveLength(1)

    act(() => MockSocket.latest().close())
    expect(result.current.status).toBe('closed')
    expect(result.current.attempt).toBe(1)
    act(() => vi.advanceTimersByTime(99))
    expect(MockSocket.instances).toHaveLength(1)
    act(() => vi.advanceTimersByTime(1))
    expect(MockSocket.instances).toHaveLength(2)

    act(() => MockSocket.latest().drop())
    expect(result.current.attempt).toBe(2)
    act(() => vi.advanceTimersByTime(199))
    expect(MockSocket.instances).toHaveLength(2)
    act(() => vi.advanceTimersByTime(1))
    expect(MockSocket.instances).toHaveLength(3)

    act(() => MockSocket.latest().open())
    expect(result.current.status).toBe('open')
    expect(result.current.attempt).toBe(0)

    act(() => MockSocket.latest().close())
    act(() => vi.advanceTimersByTime(100))
    expect(MockSocket.instances).toHaveLength(4)
  })

  it('never waits longer than the maximum delay', () => {
    renderHook(() => useReconnectingWebSocket('ws://host/ws', vi.fn(), { baseDelayMs: 100, maxDelayMs: 300 }))
    for (let i = 0; i < 5; i += 1) {
      const before = MockSocket.instances.length
      act(() => MockSocket.latest().close())
      act(() => vi.advanceTimersByTime(300))
      expect(MockSocket.instances).toHaveLength(before + 1)
    }
  })

  it('reconnects immediately on demand', () => {
    const { result } = renderHook(() => useReconnectingWebSocket('ws://host/ws', vi.fn(), { baseDelayMs: 5000 }))
    act(() => MockSocket.latest().close())
    expect(MockSocket.instances).toHaveLength(1)
    act(() => result.current.reconnectNow())
    expect(MockSocket.instances).toHaveLength(2)
    expect(result.current.status).toBe('connecting')
  })

  it('closes the socket and stops retrying on unmount', () => {
    const { unmount } = renderHook(() => useReconnectingWebSocket('ws://host/ws', vi.fn(), { baseDelayMs: 100 }))
    const socket = MockSocket.latest()
    unmount()
    expect(socket.closed).toBe(true)
    act(() => vi.advanceTimersByTime(10000))
    expect(MockSocket.instances).toHaveLength(1)
  })

  it('uses the latest message handler without reconnecting', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = renderHook(({ handler }) => useReconnectingWebSocket('ws://host/ws', handler), {
      initialProps: { handler: first },
    })
    rerender({ handler: second })
    act(() => MockSocket.latest().receive('x'))
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith('x')
    expect(MockSocket.instances).toHaveLength(1)
  })
})
