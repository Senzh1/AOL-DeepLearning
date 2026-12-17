import { engine } from '../engine/engine'
import { useModelState } from '../hooks/useModelState'
import { modelStatus } from '../lib/connection'
import type { ModelStatusProps } from '../types/ui'

function BrowserModelStatus({ engine: current }: ModelStatusProps) {
  const { title, detail } = modelStatus(useModelState(current))
  return (
    <div className="bg-vivid-biru px-6 py-4 text-white">
      <p className="text-sm font-bold">{title}</p>
      <p className="mt-0.5 text-xs">{detail}</p>
    </div>
  )
}

export function ModelStatus() {
  return engine ? <BrowserModelStatus engine={engine} /> : null
}
