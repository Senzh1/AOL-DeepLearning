import type { Detector, DetectorResult, ModelState, WorkerRequest, WorkerResponse } from '../types/engine'
import { MODEL_URL } from './constants'

interface Pending {
  resolve: (result: DetectorResult) => void
  reject: (error: Error) => void
}

export class WorkerDetector implements Detector {
  private worker: Worker | null = null
  private loading: Promise<void> | null = null
  private current: ModelState = { phase: 'loading', progress: 0 }
  private nextId = 1
  private readonly pending = new Map<number, Pending>()
  private readonly listeners = new Set<() => void>()
  private readonly createWorker: () => Worker

  constructor(createWorker: () => Worker) {
    this.createWorker = createWorker
  }

  state = (): ModelState => this.current

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  load(): Promise<void> {
    this.loading ??= this.start()
    return this.loading
  }

  async detect(bitmap: ImageBitmap): Promise<DetectorResult> {
    try {
      await this.load()
    } catch (error) {
      bitmap.close()
      throw error
    }
    const id = this.nextId
    this.nextId += 1
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.post({ type: 'detect', id, bitmap }, [bitmap])
    })
  }

  private post(request: WorkerRequest, transfer: Transferable[] = []): void {
    this.worker?.postMessage(request, transfer)
  }

  private update(state: ModelState): void {
    this.current = state
    this.listeners.forEach((listener) => listener())
  }

  private start(): Promise<void> {
    return new Promise((resolve, reject) => {
      const fail = (message: string) => {
        this.update({ phase: 'failed', message })
        const error = new Error(message)
        reject(error)
        this.pending.forEach((entry) => entry.reject(error))
        this.pending.clear()
      }
      this.worker = this.createWorker()
      this.worker.onerror = () => fail('Proses deteksi berhenti. Muat ulang halaman untuk mencoba lagi.')
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data
        if (message.type === 'progress') this.update({ phase: 'loading', progress: message.progress })
        else if (message.type === 'ready') {
          this.update({ phase: 'ready', provider: message.provider })
          resolve()
        } else if (message.type === 'failed') fail(message.message)
        else this.settle(message)
      }
      this.post({ type: 'load', modelUrl: MODEL_URL })
    })
  }

  private settle(message: Extract<WorkerResponse, { id: number }>): void {
    const entry = this.pending.get(message.id)
    if (!entry) return
    this.pending.delete(message.id)
    if (message.type === 'result') entry.resolve({ detections: message.detections, ms: message.ms })
    else entry.reject(new Error(message.message))
  }
}

export function createDetector(): WorkerDetector {
  return new WorkerDetector(() => new Worker(new URL('./detector.worker.ts', import.meta.url), { type: 'module' }))
}
