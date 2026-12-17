// The window's mesh gradient drawn on a worker thread through an OffscreenCanvas, with the liquid glass
// on (worker-gradient.ts). The page keeps the clock and sends each frame's time, so the controls' glass,
// which works out the same gradient in its own shader, stays in step with it.

type Init = {
  type: 'init'
  canvas: OffscreenCanvas
  fragment: string
  uniforms: Record<string, number | number[] | number[][]>
}
type Size = { type: 'size'; width: number; height: number }
type Frame = { type: 'frame'; t: number; cards?: Cards }
// The cards' boxes in the canvas's pixels, bottom left first (x, y, width, height each), the areas
// they show in, and how their glass looks.
type Cards = { boxes: number[]; clips: number[]; fades: number[]; radius: number; tint: number[]; sat: number; bend: number; fall: number; px: number; pointer: number[] }

// Paper's vertex shader reduced to what the mesh gradient reads with Noctur's sizing (fit cover,
// no offset, rotation or world size): v_objectUV.
const VERTEX = `#version 300 es
layout(location = 0) in vec4 a_position;
uniform vec2 u_resolution;
uniform float u_scale;
out vec2 v_objectUV;
void main() {
  gl_Position = a_position;
  v_objectUV = a_position.xy * .5 * (u_resolution / max(u_resolution.x, u_resolution.y)) / u_scale;
}`

let gl: WebGL2RenderingContext | null = null
let program: WebGLProgram | null = null
let timeAt: WebGLUniformLocation | null = null
let resolutionAt: WebGLUniformLocation | null = null

const compile = (g: WebGL2RenderingContext, type: number, source: string): WebGLShader => {
  const s = g.createShader(type)!
  g.shaderSource(s, source)
  g.compileShader(s)
  if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) ?? 'shader')
  return s
}

const init = (m: Init): void => {
  const g = m.canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false })
  if (!g) return
  const p = g.createProgram()!
  g.attachShader(p, compile(g, g.VERTEX_SHADER, VERTEX))
  g.attachShader(p, compile(g, g.FRAGMENT_SHADER, m.fragment))
  g.linkProgram(p)
  g.useProgram(p)
  program = p
  const buffer = g.createBuffer()
  g.bindBuffer(g.ARRAY_BUFFER, buffer)
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), g.STATIC_DRAW)
  g.enableVertexAttribArray(0)
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0)
  for (const [name, value] of Object.entries(m.uniforms)) {
    const at = g.getUniformLocation(program, name)
    if (!at) continue
    if (typeof value === 'number') g.uniform1f(at, value)
    else if (Array.isArray(value[0])) g.uniform4fv(at, (value as number[][]).flat())
    else g.uniform1fv(at, value as number[])
  }
  timeAt = g.getUniformLocation(program, 'u_time')
  resolutionAt = g.getUniformLocation(program, 'u_resolution')
  gl = g
}

self.onmessage = (e: MessageEvent<Init | Size | Frame>): void => {
  const m = e.data
  if (m.type === 'init') init(m)
  if (!gl) return
  if (m.type === 'size') {
    gl.canvas.width = m.width
    gl.canvas.height = m.height
    gl.viewport(0, 0, m.width, m.height)
    gl.uniform2f(resolutionAt, m.width, m.height)
  } else if (m.type === 'frame') {
    if (m.cards && program) {
      const at = (n: string): WebGLUniformLocation | null => gl!.getUniformLocation(program!, n)
      const c = m.cards
      const boxes = new Float32Array(4 * 32)
      boxes.set(c.boxes.slice(0, 4 * 32))
      gl.uniform4fv(at('u_cards'), boxes)
      const clips = new Float32Array(4 * 32)
      clips.set(c.clips.slice(0, 4 * 32))
      gl.uniform4fv(at('u_clips'), clips)
      const fades = new Float32Array(32)
      fades.set(c.fades.slice(0, 32))
      gl.uniform1fv(at('u_clipFade'), fades)
      gl.uniform1f(at('u_cardCount'), Math.min(32, c.boxes.length / 4))
      gl.uniform1f(at('u_cardRadius'), c.radius)
      gl.uniform4f(at('u_cardTint'), c.tint[0], c.tint[1], c.tint[2], c.tint[3])
      gl.uniform1f(at('u_cardSat'), c.sat)
      gl.uniform1f(at('u_cardBend'), c.bend)
      gl.uniform1f(at('u_cardFall'), c.fall)
      gl.uniform1f(at('u_cardPx'), c.px)
      gl.uniform2f(at('u_cardPointer'), c.pointer[0], c.pointer[1])
    }
    gl.uniform1f(timeAt, m.t * 1e-3)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }
}
