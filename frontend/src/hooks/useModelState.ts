import { useSyncExternalStore } from 'react'
import type { BrowserEngine } from '../engine/engine'

export function useModelState(engine: BrowserEngine) {
  return useSyncExternalStore(engine.detector.subscribe, engine.detector.state)
}
