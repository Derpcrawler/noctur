// Whether the liquid glass runs: the Liquid Glass setting (unset: on), a moving background (Plain has
// none, so it keeps the skin's frosted CSS look), and WebGL 2. Otherwise the controls and cards take
// the skin's CSS look, which slower computers draw more easily.
import type { BackgroundKind } from '../background'

let webgl2: boolean | undefined
const webgl2Available = (): boolean => {
  if (webgl2 === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2')
      webgl2 = gl !== null
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      webgl2 = false
    }
  }
  return webgl2
}

export const glassOn = (config: Pick<AppConfig, 'liquidGlass'> | undefined, kind: BackgroundKind): boolean =>
  config?.liquidGlass !== false && kind === 'gradient' && webgl2Available()
