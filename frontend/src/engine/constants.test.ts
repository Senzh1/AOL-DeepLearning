import { describe, expect, it, vi } from 'vitest'
import { MODEL_BYTES, MODEL_URL } from './constants'

describe('model file', () => {
  it('matches the size used for download progress', async () => {
    const { statSync } = await vi.importActual<{ statSync: (path: string) => { size: number } }>('node:fs')
    expect(statSync(`public${MODEL_URL}`).size).toBe(MODEL_BYTES)
  })
})
