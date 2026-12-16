import { engine } from '../engine/engine'
import type { CameraStreamProps } from '../types/ui'
import { BrowserStream } from './BrowserStream'
import { ServerStream } from './ServerStream'

export function CameraStream(props: CameraStreamProps) {
  return engine ? <BrowserStream engine={engine} {...props} /> : <ServerStream {...props} />
}
