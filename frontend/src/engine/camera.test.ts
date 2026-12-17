import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CameraDependencies, CameraSource } from '../types/engine'
import { BrowserCamera } from './camera'
import { openSource } from './sources'
import { createVideo } from './video'

vi.mock('./sources', () => ({ openSource: vi.fn() }))
vi.mock('./video', () => ({ createVideo: vi.fn(), seek: vi.fn() }))

const close = vi.fn()
const video = { currentTime: 1, srcObject: null, duration: 10 }

function setup(source: CameraSource) {
  const dependencies: CameraDependencies = {
    detect: vi.fn().mockResolvedValue({ detections: [], ms: 1 }),
    record: vi.fn().mockResolvedValue(true),
    publish: vi.fn(),
  }
  return { camera: new BrowserCamera('a', 'A', source, 0, dependencies), dependencies }
}

describe('BrowserCamera', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    vi.stubGlobal('MediaStream', class {})
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ close: vi.fn() }))
    vi.mocked(createVideo).mockReturnValue(video as unknown as HTMLVideoElement)
    vi.mocked(openSource).mockResolvedValue(close)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('skips repeated live frames and reconnects when the stream stalls', async () => {
    const { camera, dependencies } = setup({ kind: 'live', url: 'x', label: 'x' })
    void camera.run()
    await vi.advanceTimersByTimeAsync(5000)
    expect(dependencies.detect).toHaveBeenCalledTimes(1)
    expect(camera.toCamera().running).toBe(true)
    await vi.advanceTimersByTimeAsync(12000)
    expect(camera.toCamera().running).toBe(false)
    expect(close).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5000)
    expect(openSource).toHaveBeenCalledTimes(2)
    expect(camera.toCamera().running).toBe(true)
    camera.stop()
  })

  it('does not ask again after screen sharing ends', async () => {
    const { camera } = setup({ kind: 'screen', label: 'Layar' })
    void camera.run()
    await vi.advanceTimersByTimeAsync(20000)
    expect(openSource).toHaveBeenCalledTimes(1)
    expect(camera.error).toContain('Berbagi layar dihentikan')
    camera.stop()
  })

  it('closes a source that opens after the camera is removed', async () => {
    const { camera } = setup({ kind: 'live', url: 'x', label: 'x' })
    void camera.run()
    camera.stop()
    await vi.advanceTimersByTimeAsync(10)
    expect(close).toHaveBeenCalledTimes(1)
  })
})
