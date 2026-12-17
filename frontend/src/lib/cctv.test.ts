import { describe, expect, it } from 'vitest'
import { findPublicCamera, PUBLIC_CCTV } from './cctv'
import { validateBrowserCamera } from './validation'

describe('public cctv', () => {
  it('gives every stream a unique id and an https playlist', () => {
    expect(new Set(PUBLIC_CCTV.map((camera) => camera.id)).size).toBe(PUBLIC_CCTV.length)
    expect(PUBLIC_CCTV.every((camera) => /^https:.*\/index\.fmp4\.m3u8$/.test(camera.url))).toBe(true)
  })

  it('finds a camera by id', () => {
    expect(findPublicCamera('jakarta-502506-01')?.name).toBe('Gerbang Pemuda C04 arah 1')
    expect(findPublicCamera('tidak-ada')).toBeUndefined()
  })

  it('needs a name for every source except cctv', () => {
    expect(validateBrowserCamera('', 'cctv', null)).toEqual({})
    expect(validateBrowserCamera('', 'screen', null).name).toBeDefined()
    expect(validateBrowserCamera('Layar', 'screen', null)).toEqual({})
    expect(validateBrowserCamera('Jalan', 'file', null).source).toBeDefined()
  })
})
