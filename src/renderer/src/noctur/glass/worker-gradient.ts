// The window gradient with the liquid glass on: drawn on a worker (gradient-worker.ts), with every
// card's glass in the same pass, and the glass of the controls told each time it moves. Same pace rules
// as background.tsx: a timer at the set frame rate, only while the window is the active one.
import { getGlassEngine, nocturBackdrop } from './liquid-glass/engine'
import { clampFps } from '../fps'
import { ShaderMount } from '@paper-design/shaders'
import { CARD_BEND, cardSaturation, cardTint } from './values'

const SPEED = 0.45

// With the window's gradient on the worker, Paper's shader is not compiled on the page's own thread,
// and the first Paper canvas there (the skin previews in Settings, Appearance) would compile it while
// the page is being built: about 25 ms more on the first visit. It is compiled once while the page is
// idle after launch instead, so the browser has it ready.
let warmed = false
function warmPaper(fragment: string, uniforms: Record<string, unknown>): void {
  if (warmed) return
  warmed = true
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500))
  idle(() => {
    const box = document.createElement('div')
    box.style.cssText = 'position:fixed;left:-20px;top:-20px;width:8px;height:8px;opacity:0;pointer-events:none'
    document.body.appendChild(box)
    try {
      const mount = new ShaderMount(box, fragment, uniforms as never, undefined, 0, 0, 1, 64)
      requestAnimationFrame(() => {
        mount.dispose()
        box.remove()
      })
    } catch {
      box.remove()
    }
  })
}

// The cards' glass, drawn by the window gradient's own shader in one pass for every card. Inside a
// card (a rounded box) the gradient is read further out near the rim, in the direction away from the
// card's centre, falling off inward (liquidglass's radial bend), then given the cards' saturation and
// tint, a lit rim and a colour split at the edge.
const CARDS = ".noctur-content :is([data-slot='card'], .noctur-card)"
const CARD_GLSL = `
uniform highp vec2 u_resolution;
uniform highp float u_scale;
uniform highp vec4 u_cards[32];
// Each card's visible area (its scrolling list's box) and how far its top edge fades (px).
uniform highp vec4 u_clips[32];
uniform highp float u_clipFade[32];
uniform highp float u_cardCount, u_cardRadius, u_cardBend, u_cardFall, u_cardPx;
uniform float u_cardSat;
uniform vec4 u_cardTint;
// The pointer in the canvas's pixels, far away when it is not over the window.
uniform highp vec2 u_cardPointer;
float card_inside = 0.0;
float card_w = 1.0;
highp float card_d = 0.0;
highp vec2 card_n = vec2(0.0);
highp vec2 card_off = vec2(0.0);
highp vec2 card_offset(highp vec2 p) {
  for (int i = 0; i < 32; i++) {
    if (float(i) >= u_cardCount) break;
    highp vec4 b = u_cards[i];
    // Only where the card shows: its list cuts off what has scrolled out.
    highp vec4 k = u_clips[i];
    if (p.x < k.x || p.x > k.x + k.z || p.y < k.y || p.y > k.y + k.w) continue;
    highp vec2 c = b.xy + 0.5 * b.zw;
    highp vec2 q = abs(p - c) - 0.5 * b.zw + u_cardRadius;
    highp float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - u_cardRadius;
    if (d < 0.0) {
      card_inside = 1.0;
      card_d = d;
      // Faded out towards the list's top edge where the list fades its scrolled content.
      card_w = u_clipFade[i] > 0.0 ? clamp((k.y + k.w - p.y) / u_clipFade[i], 0.0, 1.0) : 1.0;
      // Outward from the card's centre, scaled to its shape. The direction to the nearest edge would
      // turn by a right angle on the diagonals from the corners and draw bright and dark wedges there.
      highp vec2 n = normalize((p - c) / max(0.5 * b.zw, vec2(1.0)) + vec2(1e-5));
      card_n = n;
      // The rim shaped as a rounded bevel: the bend is strongest at the edge and drops steeply
      // inward, so a wide strip of what lies behind is squeezed into a thin band at the rim, which
      // shows even on a smooth gradient.
      highp float x = clamp(-d / (1.8 * u_cardFall), 0.0, 1.0);
      highp float m = 1.4 * u_cardBend * (1.0 - sqrt(x * (2.0 - x)));
      card_off = n * m * card_w;
      return card_off;
    }
  }
  return vec2(0.0);
}
// Paper's mesh gradient at a point, for the colour split (as noctur_mesh in liquid-glass/engine.ts).
vec2 card_rot(vec2 uv, float th) { return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv; }
vec2 card_pos(int i, float t) {
  float a = float(i) * .37;
  float b = .6 + fract(float(i) / 3.) * .9;
  float c = .8 + fract(float(i + 1) / 4.);
  return .5 + .5 * vec2(sin(t * b + a), cos(t * c + a * 1.5));
}
vec3 card_mesh(vec2 uv) {
  uv += .5;
  float t = .5 * (u_time + 41.5);
  float radius = smoothstep(0., 1., length(uv - .5));
  float center = 1. - radius;
  for (float i = 1.; i <= 2.; i++) {
    uv.x += u_distortion * center / i * sin(t + i * .4 * smoothstep(.0, 1., uv.y)) * cos(.2 * t + i * 2.4 * smoothstep(.0, 1., uv.y));
    uv.y += u_distortion * center / i * cos(t + i * 2. * smoothstep(.0, 1., uv.x));
  }
  vec2 r = card_rot(uv - .5, -3. * u_swirl * radius) + .5;
  vec3 color = vec3(0.);
  float total = 0.;
  for (int i = 0; i < 10; i++) {
    if (i >= int(u_colorsCount)) break;
    float w = 1. / (pow(length(r - card_pos(i, t)), 3.5) + 1e-3);
    color += u_colors[i].rgb * u_colors[i].a * w;
    total += w;
  }
  return color / max(1e-4, total);
}`
const CARD_OUT = `if (card_inside > 0.5) {
    if (length(card_off) > 0.5) {
      // Colour split: red bent a little more and blue a little less than green, as glass bends the
      // colours of light by different amounts.
      highp vec2 k = card_off / (max(u_resolution.x, u_resolution.y) * u_scale);
      color.r = card_mesh(v_objectUV + 1.12 * k).r;
      color.b = card_mesh(v_objectUV + 0.88 * k).b;
    }
    color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, mix(1.0, u_cardSat, card_w));
    color = mix(color, u_cardTint.rgb, u_cardTint.a * card_w);
    // Edge light: a thin bright line just inside the rim with a soft glow under it, strongest on the
    // top and bottom edges and faint on the sides (as glass lit from above), and brighter where the rim
    // is near the pointer, so the light follows it; the sides keep a little shade.
    float vert = abs(card_n.y);
    float line = exp(card_d / (1.2 * u_cardPx));
    float glow = exp(card_d / (9.0 * u_cardPx));
    float near = exp(-length(u_cardPointer - gl_FragCoord.xy) / (70.0 * u_cardPx));
    color += card_w * line * (0.01 + 0.07 * vert * vert + 0.16 * near);
    color += card_w * glow * (0.015 * vert * vert + 0.04 * near);
    color *= 1.0 - card_w * 0.04 * glow * (1.0 - vert);
  }
`
const withCards = (fragment: string): string => {
  const main = 'void main() {'
  const start = 'vec2 uv = v_objectUV;'
  const out = 'fragColor = vec4(color, opacity);'
  if (![main, start, out].every((s) => fragment.includes(s))) throw new Error('Paper shader changed')
  return fragment
    .replace(main, `${CARD_GLSL}\n${main}`)
    .replace(start, `vec2 uv = v_objectUV + card_offset(gl_FragCoord.xy) / (max(u_resolution.x, u_resolution.y) * u_scale);`)
    .replace(out, `${CARD_OUT}  ${out}`)
}

export function runWorkerGradient(
  el: HTMLElement,
  fragment: string,
  uniforms: Record<string, unknown>,
  fps: number,
  clock: { t: number },
  still: boolean
): () => void {
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  el.prepend(canvas)
  const offscreen = canvas.transferControlToOffscreen()
  const worker = new Worker(new URL('./gradient-worker.ts', import.meta.url), { type: 'module' })
  worker.postMessage({ type: 'init', canvas: offscreen, fragment: withCards(fragment), uniforms }, [offscreen])

  warmPaper(fragment, uniforms)
  // The cards turn clear (glass.tsx) only while this draws their glass.
  document.documentElement.dataset.liquidShared = ''
  nocturBackdrop.on = true
  nocturBackdrop.host = el
  nocturBackdrop.colors = uniforms.u_colors as number[][]
  nocturBackdrop.distortion = Number(uniforms.u_distortion)
  nocturBackdrop.swirl = Number(uniforms.u_swirl)
  nocturBackdrop.scale = Number(uniforms.u_scale)

  // The canvas's size and its pixels per CSS pixel, for the cards' boxes. The gradient is dithered,
  // so it is drawn at the screen's full resolution: scaled up, the noise would blur.
  let size = { w: 1, h: 1, s: 1 }
  // Where the pointer is, for the edge light, while it is over the window.
  let pointer: { x: number; y: number } | null = null
  const cardsNow = (): object => {
    const host = el.getBoundingClientRect()
    const boxes: number[] = []
    const clips: number[] = []
    const fades: number[] = []
    const toCanvas = (r: { left: number; bottom: number; width: number; height: number }): number[] => [
      (r.left - host.left) * size.s,
      size.h - (r.bottom - host.top) * size.s,
      r.width * size.s,
      r.height * size.s
    ]
    for (const card of document.querySelectorAll(CARDS)) {
      const r = card.getBoundingClientRect()
      // The card's scrolling list: what it shows of the card is what gets glass.
      const list = card.closest('[data-virtuoso-scroller], .noctur-content')
      const c = list ? list.getBoundingClientRect() : host
      if (r.bottom < Math.max(host.top, c.top) || r.top > Math.min(host.bottom, c.bottom) || r.width < 2) continue
      boxes.push(...toCanvas(r))
      clips.push(...toCanvas(c))
      fades.push(list?.hasAttribute('data-scrolled') ? 12 * size.s : 0)
      if (boxes.length >= 4 * 32) break
    }
    const dark = document.documentElement.classList.contains('dark')
    return {
      boxes,
      clips,
      fades,
      radius: 14 * size.s,
      tint: cardTint(dark),
      sat: cardSaturation(dark),
      bend: CARD_BEND.bend * Math.min(size.w, size.h),
      fall: CARD_BEND.fall * size.s,
      px: size.s,
      pointer: pointer ? [(pointer.x - host.left) * size.s, size.h - (pointer.y - host.top) * size.s] : [-1e5, -1e5]
    }
  }
  const frame = (): void => {
    nocturBackdrop.t = clock.t
    worker.postMessage({ type: 'frame', t: clock.t, cards: cardsNow() })
    getGlassEngine()?.nocturRepaint()
  }
  const fit = (): void => {
    const dpr = Math.max(1, window.devicePixelRatio || 1)
    const width = Math.max(1, Math.round(el.clientWidth * dpr))
    const height = Math.max(1, Math.round(el.clientHeight * dpr))
    size = { w: width, h: height, s: width / Math.max(1, el.clientWidth) }
    worker.postMessage({ type: 'size', width, height })
    frame()
  }
  const resize = new ResizeObserver(fit)
  resize.observe(el)
  fit()

  let timer: ReturnType<typeof setInterval> | undefined
  let last = 0
  const tick = (): void => {
    const now = performance.now()
    clock.t += (now - last) * SPEED
    last = now
    frame()
  }
  const run = (): void => {
    if (still || timer || document.hidden || !document.hasFocus()) return
    last = performance.now()
    timer = setInterval(tick, 1000 / clampFps(fps))
  }
  const stop = (): void => {
    clearInterval(timer)
    timer = undefined
  }
  const onVisibility = (): void => (document.hidden ? stop() : run())
  // The cards move with the page, so a scroll draws a frame at once; so does the pointer moving (once
  // per screen frame), so the edge light keeps up with it.
  const onScroll = (): void => frame()
  let moved = 0
  const onMove = (e: PointerEvent): void => {
    pointer = { x: e.clientX, y: e.clientY }
    if (!moved) moved = requestAnimationFrame(() => ((moved = 0), frame()))
  }
  const onLeave = (): void => {
    pointer = null
    frame()
  }
  // While a card moves, a frame on every screen frame, so its glass keeps up with it (the gradient
  // alone gives 24 a second). Any movement counts: a card's own transition or animation (growing under
  // the pointer, the cards of an opened group sliding in), or one of an element that holds cards.
  let growing = 0
  let follow = 0
  const followCards = (): void => {
    frame()
    follow = growing > 0 ? requestAnimationFrame(followCards) : 0
  }
  const movesCards = (e: TransitionEvent | AnimationEvent): boolean =>
    e.target instanceof Element &&
    (e.target.matches(CARDS) || (e.target.closest('.noctur-content') !== null && e.target.querySelector(CARDS) !== null))
  const onGrow = (e: TransitionEvent | AnimationEvent): void => {
    if (!movesCards(e)) return
    growing++
    if (!follow) follow = requestAnimationFrame(followCards)
  }
  const onGrown = (e: TransitionEvent | AnimationEvent): void => {
    if (movesCards(e)) growing = Math.max(0, growing - 1)
  }
  // When the page changes (a group opens, a page or list renders), the cards move without a scroll or
  // a gradient frame: their boxes are sent again on the next screen frame, so no glass stays where a
  // card no longer is (with the gradient still, in the background or with reduced motion, it would
  // stay there).
  let changed = 0
  const onChange = (): void => {
    if (!changed) changed = requestAnimationFrame(() => ((changed = 0), frame()))
  }
  const pageChanges = new MutationObserver(onChange)
  pageChanges.observe(document.body, { subtree: true, childList: true })
  document.addEventListener('transitionrun', onGrow)
  document.addEventListener('transitionend', onGrown)
  document.addEventListener('transitioncancel', onGrown)
  document.addEventListener('animationstart', onGrow)
  document.addEventListener('animationend', onGrown)
  document.addEventListener('animationcancel', onGrown)
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
  document.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  window.addEventListener('focus', run)
  window.addEventListener('blur', stop)
  document.addEventListener('visibilitychange', onVisibility)
  run()
  return (): void => {
    stop()
    document.removeEventListener('scroll', onScroll, { capture: true })
    document.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    cancelAnimationFrame(moved)
    cancelAnimationFrame(follow)
    cancelAnimationFrame(changed)
    pageChanges.disconnect()
    document.removeEventListener('transitionrun', onGrow)
    document.removeEventListener('transitionend', onGrown)
    document.removeEventListener('transitioncancel', onGrown)
    document.removeEventListener('animationstart', onGrow)
    document.removeEventListener('animationend', onGrown)
    document.removeEventListener('animationcancel', onGrown)
    window.removeEventListener('focus', run)
    window.removeEventListener('blur', stop)
    document.removeEventListener('visibilitychange', onVisibility)
    resize.disconnect()
    worker.terminate()
    delete document.documentElement.dataset.liquidShared
    canvas.remove()
    if (nocturBackdrop.host === el) {
      nocturBackdrop.host = null
      nocturBackdrop.on = false
    }
  }
}
