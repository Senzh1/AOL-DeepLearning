import { describe, expect, it, vi } from 'vitest'
import type { WorkerRequest, WorkerResponse } from '../types/engine'
import { WorkerDetector } from './detector'

class FakeWorker {
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null
  onerror: (() => void) | null = null
  private readonly reply: (request: WorkerRequest) => WorkerResponse[]

  constructor(reply: (request: WorkerRequest) => WorkerResponse[]) {
    this.reply = reply
  }

  postMessage(request: WorkerRequest) {
    queueMicrotask(() => this.reply(request).forEach((data) => this.onmessage?.({ data })))
  }
}

const bitmap = () => ({ close: vi.fn() }) as unknown as ImageBitmap

describe('WorkerDetector', () => {
  it('loads once then returns detections', async () => {
    const create = vi.fn(
      () =>
        new FakeWorker((request) =>
          request.type === 'load' ? [{ type: 'progress', progress: 0.5 }, { type: 'ready', provider: 'wasm' }] : [{ type: 'result', id: request.id, detections: [], ms: 7 }],
        ) as unknown as Worker,
    )
    const detector = new WorkerDetector(create)
    const results = await Promise.all([detector.detect(bitmap()), detector.detect(bitmap())])
    expect(results).toEqual([{ detections: [], ms: 7 }, { detections: [], ms: 7 }])
    expect(create).toHaveBeenCalledTimes(1)
    expect(detector.state()).toEqual({ phase: 'ready', provider: 'wasm' })
  })

  it('reports a model that cannot be loaded and releases the image', async () => {
    const detector = new WorkerDetector(() => new FakeWorker(() => [{ type: 'failed', message: 'rusak' }]) as unknown as Worker)
    const image = bitmap()
    await expect(detector.detect(image)).rejects.toThrow('rusak')
    expect(image.close).toHaveBeenCalled()
    expect(detector.state()).toEqual({ phase: 'failed', message: 'rusak' })
  })
})
