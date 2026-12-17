// Eclipse skin: light that follows the pointer (eclipse-skin.css). The card under the pointer lifts a
// little and a glimmer on its edge follows the pointer; a glass button under the pointer gets the
// same glimmer on its rim. While the pointer is over one, its position inside it goes to --ec-mx and
// --ec-my, at most once a frame, and data-ec-lit turns the light up. A button inside a card lights
// both. Other skins ignore it.

const CARD = '[data-slot="card"], .noctur-card'
// The glass buttons: secondary and outline buttons, Disconnect, and the default buttons inside
// setting rows, which the skin draws as glass too.
const GLASS_BUTTON = [
  '[data-slot="button"][data-variant="outline"]',
  '[data-slot="button"][data-variant="secondary"]',
  '.nh-connect:not(.primary)',
  '.noctur-btn:not(.primary)',
  '.noctur-rows [data-slot="button"][data-variant="default"]'
].join(', ')

// Segmented controls and menus: while the pointer is over one, its chosen option is lit, with the
// pointer's position inside that option (the liquid glass draws a glint on it).
const CHOSEN_HOST = '.noctur-mode, .noctur-seg, [data-slot="tabs-list"], .noctur-nav, .noctur-subnav'
const CHOSEN =
  '[data-liquid-chosen], [aria-pressed="true"], [aria-current="page"], [aria-current="true"], [data-state="active"]'

// One lit element per kind: the one under the pointer, or none. `pick` turns the element under the
// pointer into the one lit (by default the same).
function tracker(
  selector: string,
  pick: (el: HTMLElement) => HTMLElement | null = (el) => el,
  glide = false
): { place: (e: PointerEvent) => void; clear: () => void } {
  let lit: HTMLElement | null = null
  // With glide, the glint eases toward the pointer (about 70 ms to close most of the gap), and once
  // the pointer leaves it stays where it is and fades there. Without it, a fast move out of a large
  // card would put the glint on the edge the pointer crossed while it is still bright, which flashes
  // that edge.
  const set = (el: HTMLElement, x: number, y: number): void => {
    el.style.setProperty('--ec-mx', `${x}px`)
    el.style.setProperty('--ec-my', `${y}px`)
  }
  let glint: { el: HTMLElement; x: number; y: number; tx: number; ty: number } | null = null
  let gliding = 0
  let last = 0
  const step = (now: number): void => {
    gliding = 0
    const g = glint
    if (!g) return
    const k = 1 - Math.exp(-(now - last) / 70)
    last = now
    g.x += (g.tx - g.x) * k
    g.y += (g.ty - g.y) * k
    const done = Math.abs(g.tx - g.x) < 0.5 && Math.abs(g.ty - g.y) < 0.5
    if (done) {
      g.x = g.tx
      g.y = g.ty
    }
    set(g.el, g.x, g.y)
    if (!done) gliding = requestAnimationFrame(step)
  }
  const aim = (el: HTMLElement, x: number, y: number): void => {
    if (!glide) return set(el, x, y)
    // A newly lit element starts with the glint at the pointer.
    if (glint?.el !== el) {
      glint = { el, x, y, tx: x, ty: y }
      return set(el, x, y)
    }
    glint.tx = x
    glint.ty = y
    if (!gliding) {
      last = performance.now()
      gliding = requestAnimationFrame(step)
    }
  }
  const setLit = (el: HTMLElement | null): void => {
    if (el === lit) return
    lit?.removeAttribute('data-ec-lit')
    lit = el
    // The glint of the element left behind stays where it is.
    if (glint && glint.el !== el) {
      glint = null
      cancelAnimationFrame(gliding)
      gliding = 0
    }
    if (!lit) return
    // The glass looks' hover growth: the same pixels on each side for every size (--ec-grow-px, set
    // per page), as one scale for all looked far larger on a wide card than on a small tile.
    const px = parseFloat(getComputedStyle(lit).getPropertyValue('--ec-grow-px'))
    const side = Number.isFinite(px) ? px : 1.5
    lit.style.setProperty('--ec-grow', String(1 + (2 * side) / Math.max(lit.offsetWidth, lit.offsetHeight, 1)))
    lit.setAttribute('data-ec-lit', '')
  }
  return {
    place: (e) => {
      const over = e.target instanceof Element ? e.target.closest<HTMLElement>(selector) : null
      const el = over && pick(over)
      setLit(el)
      if (!el) return
      const r = el.getBoundingClientRect()
      aim(el, e.clientX - r.left, e.clientY - r.top)
    },
    clear: () => setLit(null)
  }
}

export function attachCardLight(): () => void {
  const kinds = [
    tracker(CARD, undefined, true),
    tracker(GLASS_BUTTON),
    tracker(CHOSEN_HOST, (host) => host.querySelector<HTMLElement>(`:scope > :is(${CHOSEN})`))
  ]
  let frame = 0
  let last: PointerEvent | null = null

  const place = (): void => {
    frame = 0
    if (last) for (const k of kinds) k.place(last)
  }
  const onMove = (e: PointerEvent): void => {
    if (document.documentElement.dataset.palette !== 'eclipse') return
    last = e
    if (!frame) frame = requestAnimationFrame(place)
  }
  const onLeave = (): void => kinds.forEach((k) => k.clear())

  document.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  return () => {
    document.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    if (frame) cancelAnimationFrame(frame)
    onLeave()
  }
}
