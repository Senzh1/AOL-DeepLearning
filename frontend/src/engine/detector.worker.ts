import * as ort from 'onnxruntime-web/webgpu'
import runtimeUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import type { Provider, WorkerRequest, WorkerResponse } from '../types/engine'
import { INPUT_SIZE } from './constants'
import { decode, letterbox, toTensor } from './yolo'

const MAX_THREADS = 4
const WARMUP_HEIGHT = 736

ort.env.wasm.wasmPaths = { mjs: new URL(runtimeUrl, self.location.origin).href, wasm: new URL(wasmUrl, self.location.origin).href }
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(MAX_THREADS, navigator.hardwareConcurrency || 1) : 1

const canvas = new OffscreenCanvas(INPUT_SIZE, INPUT_SIZE)
const context = canvas.getContext('2d', { willReadFrequently: true })

let session: ort.InferenceSession | null = null
let queue: Promise<void> = Promise.resolve()

function send(message: WorkerResponse): void {
  self.postMessage(message)
}

async function download(url: string): Promise<Uint8Array> {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`Berkas model tidak dapat diunduh (${response.status}).`)
  const total = Number(response.headers.get('content-length')) || 0
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0
  let reported = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    const progress = total > 0 ? Math.min(received / total, 1) : 0
    if (progress - reported >= 0.01) {
      reported = progress
      send({ type: 'progress', progress })
    }
  }
  const bytes = new Uint8Array(received)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes
}

async function infer(target: ort.InferenceSession, input: Float32Array, width: number, height: number): Promise<Float32Array> {
  const tensor = new ort.Tensor('float32', input, [1, 3, height, width])
  const outputs = await target.run({ [target.inputNames[0]]: tensor })
  const output = outputs[target.outputNames[0]]
  const data = (await output.getData()) as Float32Array
  output.dispose()
  tensor.dispose()
  return data
}

async function open(model: Uint8Array, provider: Provider): Promise<ort.InferenceSession> {
  const created = await ort.InferenceSession.create(model, { executionProviders: [provider] })
  if (provider === 'webgpu') await infer(created, new Float32Array(3 * INPUT_SIZE * WARMUP_HEIGHT), INPUT_SIZE, WARMUP_HEIGHT)
  return created
}

async function load(modelUrl: string): Promise<void> {
  const model = await download(modelUrl)
  if ('gpu' in navigator) {
    try {
      session = await open(model, 'webgpu')
      send({ type: 'ready', provider: 'webgpu' })
      return
    } catch (error) {
      console.warn('WebGPU tidak dapat dipakai', error)
    }
  }
  session = await open(model, 'wasm')
  send({ type: 'ready', provider: 'wasm' })
}

async function detect(id: number, bitmap: ImageBitmap): Promise<void> {
  const { width, height } = bitmap
  try {
    if (!session || !context) throw new Error('Model deteksi belum siap.')
    const start = performance.now()
    const box = letterbox(width, height)
    context.fillStyle = 'rgb(114, 114, 114)'
    context.fillRect(0, 0, box.inputWidth, box.inputHeight)
    context.drawImage(bitmap, box.left, box.top, box.width, box.height)
    const input = toTensor(context.getImageData(0, 0, box.inputWidth, box.inputHeight).data)
    const output = await infer(session, input, box.inputWidth, box.inputHeight)
    const detections = decode(output, box, width, height)
    send({ type: 'result', id, detections, ms: performance.now() - start })
  } catch (error) {
    send({ type: 'error', id, message: error instanceof Error ? error.message : 'Deteksi gagal.' })
  } finally {
    bitmap.close()
  }
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const request = event.data
  if (request.type === 'load') {
    queue = load(request.modelUrl).catch((error: unknown) => {
      send({ type: 'failed', message: error instanceof Error ? error.message : 'Model gagal dimuat.' })
    })
    return
  }
  queue = queue.then(() => detect(request.id, request.bitmap))
}
