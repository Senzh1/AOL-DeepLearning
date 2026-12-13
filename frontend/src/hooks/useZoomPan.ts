import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { IDENTITY, ZOOM_STEP, panBy, zoomAt } from '../lib/zoom'
import type { Point, ZoomState } from '../types/ui'

const KEY_PAN = 40

function size(element: HTMLElement | null): { width: number; height: number } {
  return { width: element?.clientWidth ?? 0, height: element?.clientHeight ?? 0 }
}

function focusFromEvent(element: HTMLElement, clientX: number, clientY: number): Point {
  const rect = element.getBoundingClientRect()
  return { x: clientX - rect.left - rect.width / 2, y: clientY - rect.top - rect.height / 2 }
}

export function useZoomPan(stageRef: RefObject<HTMLElement | null>, active: boolean) {
  const [state, setState] = useState<ZoomState>(IDENTITY)
  const [dragging, setDragging] = useState(false)
  const pointers = useRef(new Map<number, Point>())
  const pinch = useRef<number | null>(null)

  const zoomTo = useCallback(
    (factor: number, focus: Point = { x: 0, y: 0 }) => {
      const { width, height } = size(stageRef.current)
      setState((current) => zoomAt(current, current.scale * factor, focus, width, height))
    },
    [stageRef],
  )

  const zoomIn = useCallback(() => zoomTo(ZOOM_STEP), [zoomTo])
  const zoomOut = useCallback(() => zoomTo(1 / ZOOM_STEP), [zoomTo])
  const reset = useCallback(() => setState(IDENTITY), [])

  useEffect(() => {
    if (!active) return
    const stage = stageRef.current
    if (!stage) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const factor = Math.exp(-event.deltaY * 0.0015)
      zoomTo(factor, focusFromEvent(stage, event.clientX, event.clientY))
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [active, stageRef, zoomTo])

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.currentTarget.setPointerCapture?.(event.pointerId)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = Math.hypot(a.x - b.x, a.y - b.y)
    }
    setDragging(true)
  }

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const next = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, next)
    const stage = stageRef.current
    if (!stage) return
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      const middle = focusFromEvent(stage, (a.x + b.x) / 2, (a.y + b.y) / 2)
      zoomTo(distance / pinch.current, middle)
      pinch.current = distance
      return
    }
    const { width, height } = size(stage)
    setState((current) => (current.scale > 1 ? panBy(current, next.x - previous.x, next.y - previous.y, width, height) : current))
  }

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (pointers.current.size === 0) setDragging(false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const { width, height } = size(stageRef.current)
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [KEY_PAN, 0],
      ArrowRight: [-KEY_PAN, 0],
      ArrowUp: [0, KEY_PAN],
      ArrowDown: [0, -KEY_PAN],
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      zoomIn()
    } else if (event.key === '-' || event.key === '_') {
      event.preventDefault()
      zoomOut()
    } else if (event.key === '0') {
      event.preventDefault()
      reset()
    } else if (moves[event.key]) {
      event.preventDefault()
      const [dx, dy] = moves[event.key]
      setState((current) => panBy(current, dx, dy, width, height))
    }
  }

  return {
    state,
    dragging,
    zoomIn,
    zoomOut,
    reset,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onKeyDown },
  }
}
