import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ShaderMount,
  getShaderColorFromString,
  meshGradientFragmentShader,
  type ShaderMountUniforms
} from '@paper-design/shaders'
import { PALETTES, findPalette, type PaletteTokens } from './palettes'
import { DEFAULT_FPS, clampFps } from './fps'
import { runWorkerGradient } from './glass/worker-gradient'

// Noctur window background: Paper's mesh gradient (@paper-design/shaders 0.0.82) in the skin's colors
// (palettes.ts), or the plain page color ('flat', shown as Plain). It moves at 24 frames a second (a setting) while the window is
// the active one, and stops when the window is hidden or another app is in front; with Reduce motion
// it draws once. Settings, Appearance shows each skin in a small preview (BackgroundPreview).

export type BackgroundKind = 'gradient' | 'flat'

// The saved setting as a kind: any saved kind but 'flat' reads as the gradient.
export function resolveBackground(background: string | undefined): BackgroundKind {
  return background === 'flat' ? 'flat' : 'gradient'
}

// Paper's shader is edited as source text; a missing line means Paper changed, so fail loudly.
const swap = (source: string, from: string, to: string): string => {
  if (!source.includes(from)) throw new Error(`Paper shader changed: ${from}`)
  return source.replace(from, to)
}
const OUTPUT = 'fragColor = vec4(color, opacity);'

// Noise of about one colour step on each pixel, from two hashes of its position (their sum has a triangular spread, which hides the steps best), so the
// 8-bit steps of the dark ramps break up. Drawn at full resolution: scaled up, the noise would blur.
// The gradient's waves: the distortion of Paper's mesh gradient (its default is 0.8); lower is
// broader and calmer.
const WAVES = 0.5

const dithered = (fragment: string): string =>
  swap(
    fragment,
    OUTPUT,
    `vec2 dith_p = gl_FragCoord.xy;
  float dith = fract(sin(dot(dith_p, vec2(12.9898, 78.233))) * 43758.5453)
    + fract(sin(dot(dith_p + 0.37, vec2(39.346, 11.135))) * 24634.6345) - 1.0;
  color += dith / 255.0;
  ${OUTPUT}`
  )

// Paper's sizing uniforms for a picture that covers its area.
const SIZING = {
  u_fit: 2,
  u_scale: 0.85,
  u_rotation: 0,
  u_offsetX: 0,
  u_offsetY: 0,
  u_originX: 0.5,
  u_originY: 0.5,
  u_worldWidth: 0,
  u_worldHeight: 0
}
const SPEED = 0.45
const color = (hex: string): number[] => getShaderColorFromString(hex)
interface Spec {
  fragment: string
  uniforms: ShaderMountUniforms
  pixels: number
}

// What to draw, and at most how many pixels.
const shaderSpec = (kind: BackgroundKind, t: PaletteTokens, pixels: number): Spec | null => {
  if (kind !== 'gradient') return null
  const colors = t.mesh.map(color)
  return {
    fragment: dithered(meshGradientFragmentShader),
    uniforms: {
      ...SIZING,
      u_colors: colors,
      u_colorsCount: colors.length,
      u_distortion: WAVES,
      u_swirl: 0.25,
      u_grainMixer: 0,
      u_grainOverlay: 0
    },
    pixels
  }
}

interface Options {
  kind: BackgroundKind
  palette: string
  dark: boolean
  fps: number
  // A skin preview in Settings: drawn on the page's thread, never with the cards' glass.
  preview: boolean
  // The animation's time, kept across changes so the picture does not jump back.
  clock: { t: number }
  // The liquid glass is on (glass-on.ts): the gradient is drawn on a worker with the cards' glass.
  liquid: boolean
}

// By default Paper draws on every screen refresh, 120 times a second on a ProMotion display, which
// keeps the graphics process busy. The motion is slow, so a timer gives it 24 frames a second, which
// look the same (fps.ts), and only while the window is the active one.
const useShader = (host: React.RefObject<HTMLDivElement | null>, o: Options): void => {
  const { kind, palette, dark, fps, preview, clock, liquid } = o
  useEffect(() => {
    const el = host.current
    if (!el || kind !== 'gradient') return undefined
    const tokens = dark ? findPalette(palette).dark : findPalette(palette).light
    const dpr = window.devicePixelRatio || 1
    const spec = shaderSpec(kind, tokens, Math.ceil(el.clientWidth * dpr) * Math.ceil(el.clientHeight * dpr))
    if (!spec) return undefined
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // With the liquid glass on, the gradient is drawn on a worker thread with the cards' glass.
    if (liquid && !preview)
      return runWorkerGradient(el, spec.fragment, spec.uniforms, fps, clock, still)
    let mount: ShaderMount | null = null
    try {
      // Speed 0: Paper draws only when given a frame, and the timer below gives it one.
      mount = new ShaderMount(
        el,
        spec.fragment,
        spec.uniforms,
        undefined,
        0,
        clock.t,
        1,
        spec.pixels
      )
    } catch {
      // No WebGL 2: the plain page background stays.
      mount = null
    }
    if (!mount || still)
      return (): void => {
        mount?.dispose()
      }
    const m = mount
    let timer: ReturnType<typeof setInterval> | undefined
    let last = 0
    const tick = (): void => {
      const now = performance.now()
      clock.t += (now - last) * SPEED
      last = now
      m.setFrame(clock.t)
    }
    const run = (): void => {
      if (timer || document.hidden || !document.hasFocus()) return
      last = performance.now()
      timer = setInterval(tick, 1000 / clampFps(fps))
    }
    const stop = (): void => {
      clearInterval(timer)
      timer = undefined
    }
    const onVisibility = (): void => (document.hidden ? stop() : run())
    window.addEventListener('focus', run)
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', onVisibility)
    run()
    return (): void => {
      stop()
      window.removeEventListener('focus', run)
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', onVisibility)
      m.dispose()
    }
  }, [host, kind, palette, dark, fps, preview, clock, liquid])
}

const windowClock = { t: 0 }

interface Props {
  kind: BackgroundKind
  palette: string
  dark: boolean
  fps?: number
  // The liquid glass is on (glass-on.ts).
  liquid?: boolean
}

const Background: React.FC<Props> = ({
  kind,
  palette,
  dark,
  fps = DEFAULT_FPS,
  liquid = true
}) => {
  const hostRef = useRef<HTMLDivElement>(null)

  // On Windows and Linux the window's base color shows in areas exposed during a resize; match it to
  // the skin (on Windows also the caption buttons). The skin's variables are applied after this
  // component's effects run, so this follows their changes.
  useEffect(() => {
    const send = (): void => {
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--p-bg').trim()
      if (/^#[0-9a-f]{6}$/i.test(bg)) window.electron.ipcRenderer.send('nocturWindowBackground', bg)
    }
    send()
    const observer = new MutationObserver(send)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-palette']
    })
    window.addEventListener('noctur:palette', send)
    return (): void => {
      observer.disconnect()
      window.removeEventListener('noctur:palette', send)
    }
  }, [])

  // Cards turn to frosted glass when something moves behind them (fork-theme.css).
  useEffect(() => {
    document.documentElement.dataset.bg = kind
    return (): void => {
      delete document.documentElement.dataset.bg
    }
  }, [kind])

  useShader(hostRef, { kind, palette, dark, fps, preview: false, clock: windowClock, liquid })
  // The skin previews for Settings, Appearance are made while the page is idle.
  useEffect(() => {
    warmStills(dark)
  }, [dark])

  return <div ref={hostRef} className="noctur-backdrop" data-kind={kind} aria-hidden="true" />
}

// A small live sample of a skin's background, for Settings, Appearance.
const LivePreview: React.FC<Props> = ({
  kind,
  palette,
  dark,
  fps = DEFAULT_FPS
}) => {
  const hostRef = useRef<HTMLDivElement>(null)
  const clock = useRef({ t: 0 }).current
  useShader(hostRef, { kind, palette, dark, fps, preview: true, clock, liquid: false })
  return <div ref={hostRef} className="noctur-bg-preview-art" aria-hidden="true" />
}

// The skin previews as still pictures, made by one renderer on the page's thread with Paper's shader
// compiled once and kept for the session, and live only while the pointer is over a tile. Each live
// preview starts a WebGL canvas of its own, which would make opening Settings, Appearance a frame of
// about 50 ms every time.
const STILL_VERTEX = `#version 300 es
layout(location = 0) in vec4 a_position;
uniform vec2 u_resolution;
uniform float u_scale;
out vec2 v_objectUV;
void main() {
  gl_Position = a_position;
  v_objectUV = a_position.xy * .5 * (u_resolution / max(u_resolution.x, u_resolution.y)) / u_scale;
}`
const stills = new Map<string, HTMLCanvasElement>()
let stillGl: { gl: WebGL2RenderingContext; programs: Map<string, WebGLProgram> } | null | undefined
const stillRenderer = (): typeof stillGl => {
  if (stillGl !== undefined) return stillGl
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false })
  if (!gl) return (stillGl = null)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)
  return (stillGl = { gl, programs: new Map() })
}
const stillProgram = (gl: WebGL2RenderingContext, programs: Map<string, WebGLProgram>, fragment: string): WebGLProgram | null => {
  const known = programs.get(fragment)
  if (known) return known
  const shader = (type: number, source: string): WebGLShader | null => {
    const s = gl.createShader(type)
    if (!s) return null
    gl.shaderSource(s, source)
    gl.compileShader(s)
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null
  }
  const v = shader(gl.VERTEX_SHADER, STILL_VERTEX)
  const f = shader(gl.FRAGMENT_SHADER, fragment)
  const program = gl.createProgram()
  if (!v || !f || !program) return null
  gl.attachShader(program, v)
  gl.attachShader(program, f)
  gl.bindAttribLocation(program, 0, 'a_position')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  programs.set(fragment, program)
  return program
}
/** A skin's background at its first frame, w x h pixels, made once and kept. */
function stillOf(palette: string, dark: boolean, w: number, h: number): HTMLCanvasElement | null {
  const key = `${palette}|${dark}|${w}x${h}`
  const known = stills.get(key)
  if (known) return known
  const r = stillRenderer()
  if (!r || w < 1 || h < 1) return null
  const tokens = dark ? findPalette(palette).dark : findPalette(palette).light
  const spec = shaderSpec('gradient', tokens, w * h)
  if (!spec) return null
  const { gl } = r
  const program = stillProgram(gl, r.programs, spec.fragment)
  if (!program) return null
  gl.canvas.width = w
  gl.canvas.height = h
  gl.viewport(0, 0, w, h)
  gl.useProgram(program)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const uniforms: Record<string, unknown> = { ...spec.uniforms, u_resolution: [w, h], u_pixelRatio: window.devicePixelRatio || 1, u_time: 0 }
  for (const [name, value] of Object.entries(uniforms)) {
    const at = gl.getUniformLocation(program, name)
    if (!at) continue
    if (typeof value === 'number') gl.uniform1f(at, value)
    else if (Array.isArray(value) && Array.isArray(value[0])) gl.uniform4fv(at, (value as number[][]).flat())
    else if (Array.isArray(value)) {
      const a = value as number[]
      if (a.length === 2) gl.uniform2fv(at, a)
      else if (a.length === 3) gl.uniform3fv(at, a)
      else if (a.length === 4) gl.uniform4fv(at, a)
    }
  }
  gl.drawArrays(gl.TRIANGLES, 0, 6)
  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  out.getContext('2d')?.drawImage(gl.canvas as HTMLCanvasElement, 0, 0)
  stills.set(key, out)
  return out
}
// The previews' size (fork-theme.css .noctur-bg-preview), for making them ahead of time.
const PREVIEW = { w: 112, h: 56 }
/** Makes the previews of every skin for this theme while the page is idle. */
function warmStills(dark: boolean): void {
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500))
  idle(() => {
    const dpr = window.devicePixelRatio || 1
    for (const p of PALETTES) stillOf(p.id, dark, Math.ceil(PREVIEW.w * dpr), Math.ceil(PREVIEW.h * dpr))
  })
}
const StillPreview: React.FC<Props> = (props) => {
  const host = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)
  // Live while the pointer is over the tile (the skin's button).
  useEffect(() => {
    const tile = host.current?.closest('.noctur-bg-choice')
    if (!tile) return undefined
    const on = (): void => setLive(true)
    const off = (): void => setLive(false)
    tile.addEventListener('pointerenter', on)
    tile.addEventListener('pointerleave', off)
    return (): void => {
      tile.removeEventListener('pointerenter', on)
      tile.removeEventListener('pointerleave', off)
    }
  }, [])
  useLayoutEffect(() => {
    const el = host.current
    if (!el) return
    const dpr = window.devicePixelRatio || 1
    const w = Math.ceil(el.clientWidth * dpr)
    const h = Math.ceil(el.clientHeight * dpr)
    const still = stillOf(props.palette, props.dark, w, h)
    const canvas = el.querySelector('canvas')
    if (!still || !canvas) return
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')?.drawImage(still, 0, 0)
  }, [props.palette, props.dark])
  // The live preview goes over the still picture, which stays until the live canvas draws its first
  // frame: starting a WebGL canvas takes a moment, longer on Windows, and the tile would show its
  // plain color meanwhile.
  return (
    <div ref={host} className="noctur-bg-preview-art" aria-hidden="true">
      <canvas style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      {live && <LivePreview {...props} />}
    </div>
  )
}

export const BackgroundPreview: React.FC<Props> = (props) =>
  props.kind === 'gradient' ? <StillPreview {...props} /> : <LivePreview {...props} />

export default Background
