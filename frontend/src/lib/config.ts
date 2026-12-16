const DEFAULT_API_URL = 'http://127.0.0.1:8000'

export function normalizeBaseUrl(value: string | undefined): string {
  const trimmed = (value ?? '').trim()
  return (trimmed === '' ? DEFAULT_API_URL : trimmed).replace(/\/+$/, '')
}

export function toWebSocketUrl(baseUrl: string, path = '/ws'): string {
  const url = new URL(path.replace(/^\/+/, ''), `${baseUrl}/`)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

export function joinUrl(baseUrl: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  return `${baseUrl}/${path.replace(/^\/+/, '')}`
}

export const BROWSER_MODE = (import.meta.env.VITE_API_URL ?? '').trim() === ''

export const API_URL = normalizeBaseUrl(import.meta.env.VITE_API_URL)

export const WS_URL = toWebSocketUrl(API_URL)
