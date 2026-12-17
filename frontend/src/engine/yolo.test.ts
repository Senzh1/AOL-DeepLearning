import { describe, expect, it } from 'vitest'
import { decode, letterbox, toTensor } from './yolo'

function output(rows: number[][]): Float32Array {
  const data = new Float32Array(rows.length * 6)
  rows.forEach((row, i) => row.forEach((value, k) => (data[k * rows.length + i] = value)))
  return data
}

describe('yolo', () => {
  it('pads the input only up to the next stride', () => {
    expect(letterbox(1280, 576)).toEqual({ inputWidth: 1280, inputHeight: 576, scale: 1, width: 1280, height: 576, left: 0, top: 0 })
    expect(letterbox(640, 360)).toEqual({ inputWidth: 1280, inputHeight: 736, scale: 2, width: 1280, height: 720, left: 0, top: 8 })
    expect(letterbox(640, 640).scale).toBe(2)
  })

  it('splits pixels into normalised colour planes', () => {
    const tensor = toTensor(new Uint8ClampedArray([255, 0, 51, 255, 0, 255, 102, 255]))
    expect([...tensor].map((v) => Number(v.toFixed(2)))).toEqual([1, 0, 0, 1, 0.2, 0.4])
  })

  it('maps boxes back to the frame and keeps one label per head', () => {
    const box = letterbox(1280, 576)
    const found = decode(
      output([
        [100, 100, 20, 20, 0.1, 0.9],
        [101, 100, 20, 20, 0.1, 0.8],
        [100, 100, 20, 20, 0.7, 0.1],
        [500, 100, 20, 20, 0.1, 0.2],
      ]),
      box,
      1280,
      576,
    )
    expect(found.map((d) => d.name)).toEqual(['no_helm'])
    expect(found[0].box).toEqual([90, 90, 110, 110])
  })

  it('clips boxes to the frame', () => {
    const [found] = decode(output([[2, 2, 20, 20, 0.9, 0]]), letterbox(1280, 576), 1280, 576)
    expect(found.box).toEqual([0, 0, 12, 12])
  })
})
