import { useCallback, useEffect, useState, type RefObject } from 'react'

export function useFullscreen(targetRef: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const supported = typeof document !== 'undefined' && typeof document.documentElement.requestFullscreen === 'function'

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement != null && document.fullscreenElement === targetRef.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [targetRef])

  const toggle = useCallback(async () => {
    const target = targetRef.current
    if (!target) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await target.requestFullscreen()
    } catch {
      setIsFullscreen(false)
    }
  }, [targetRef])

  const exit = useCallback(async () => {
    if (!document.fullscreenElement) return
    try {
      await document.exitFullscreen()
    } catch {
      setIsFullscreen(false)
    }
  }, [])

  return { isFullscreen, supported, toggle, exit }
}
