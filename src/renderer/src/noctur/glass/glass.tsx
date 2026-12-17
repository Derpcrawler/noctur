// Liquid glass on the Eclipse skin's controls: puts liquidglass's GlassLayer on the glass buttons, its
// GlassLens on each segmented control and menu (the sidebar's included) and its Switch over each
// switch, without changing the components themselves. The cards' glass is drawn with the gradient
// (worker-gradient.ts). glass-on.ts decides whether it runs.
import React, { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { GlassLayer } from './liquid-glass/glass-layer'
import { GlassLens } from './liquid-glass/glass-lens'
import { Switch as GlassSwitch } from './liquid-glass/controls/Switch'
import { KNOB_WIDTH, SWITCH_ON, SWITCH_TRACK } from './values'

// The Eclipse skin's glass buttons (eclipse-skin.css), outside the sidebar. In light, the primary
// buttons are tinted glass in the accent (see CSS).
const PRIMARY = '.nh-connect.primary:not(.noctur-side *), .noctur-btn.primary:not(.noctur-side *)'
const BUTTONS = [
  "[data-slot='button'][data-variant='outline']",
  "[data-slot='button'][data-variant='secondary']",
  '.nh-connect:not(.primary)',
  '.noctur-btn:not(.primary)',
  ".noctur-rows [data-slot='button'][data-variant='default']"
]
  .map((s) => `${s}:not(.noctur-side *, [data-slot='input-group'] *)`)
  .join(',')
const LISTS = "[data-slot='tabs-list'][data-variant='default']:not(.noctur-side *)"
// The sidebar menu and the Settings index: buttons with aria-current.
const MENUS = '.noctur-side .noctur-nav, .noctur-subnav'
// The sidebar's Rule/Global and TUN/Proxy: buttons with aria-pressed.
const SIDE_GROUPS = '.noctur-side :is(.noctur-mode, .noctur-seg)'
// The chosen option of every segmented control and menu, at rest, as glass.
const SEG_REST = [
  '.liquid-highlight:not(.liquid-menu, .liquid-ghost)',
  '.noctur-side .noctur-nav .liquid-highlight.liquid-menu:not(.liquid-ghost)',
  '.noctur-subnav .liquid-highlight.liquid-menu:not(.liquid-ghost)'
].join(', ')
// Every switch but the small sample in the Eclipse skin tile.
const SWITCHES = "[data-slot='switch']:not(.noctur-bg-choice *), .noctur-switch:not(.noctur-bg-choice *)"

const CSS = `
/* liquidglass reads the theme from the colour under the glass, which Noctur's translucent cards
   do not give, so the tint is set here. Dark: the Eclipse glass button's grey (the page's near
   black would make a button a dark hole over a bright patch of the gradient). */
html.dark[data-liquid] [data-glass-host] { --glass-tint: rgb(58 60 68); }
html:not(.dark)[data-liquid] [data-glass-host] { --glass-tint: #ffffff; }
/* The chosen segments' glass a lighter tint than the buttons': it sits in the groove's dark, and with
   the buttons' tint it would read as a hole in the groove rather than a raised pill. The menus' rows
   a little darker, closer to the clear lens that slides in. */
html.dark[data-liquid] .liquid-glass-rest .liquid-highlight[data-glass-host] { --glass-tint: rgb(126 131 150); }
html.dark[data-liquid] :is(.noctur-nav, .noctur-subnav) .liquid-highlight.liquid-menu[data-glass-host] { --glass-tint: rgb(78 82 96); }
/* The glass draws its own rim: the skin's rim and pointer glimmer step aside. */
html[data-liquid] [data-glass-ready]:not(.noctur-card, [data-slot='card'])::before { opacity: 0 !important; }
/* The cards' glass is drawn with the gradient behind them (worker-gradient.ts), so the cards are clear:
   their fill and blur go, their rim, glint and lift stay. */
html:root[data-palette='eclipse'][data-palette][data-bg][data-liquid-shared] .noctur-content :is(.noctur-card, [data-slot='card']) {
  background: transparent !important;
  -webkit-backdrop-filter: none !important; backdrop-filter: none !important;
}
/* Under the pointer a card grows by the same pixels on each side whatever its size (--ec-grow,
   card-light.ts), with a spring that passes the size by about a tenth of the growth and settles. It
   shrinks back without passing its resting size: a card a fraction of a pixel smaller than at rest
   draws its 1 px rim between two rows of pixels, so the rim dims until the card settles. The
   selectors start as the skin's card rule does, so these transitions (and not the skin's, which has
   no transform) apply. Each card keeps a layer of its own drawn at its resting size: without it,
   Chromium draws a card from a scaled picture while it grows or shrinks and redraws it sharp when the
   shrink ends, so its rim and text jump half a second after the pointer leaves. */
html:root[data-palette='eclipse'][data-palette][data-liquid-shared] .noctur-content :is(.noctur-card, [data-slot='card']) {
  will-change: transform;
  transition: --ec-glow 380ms var(--ec-ease), border-color 150ms,
    transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
}
html:root[data-palette='eclipse'][data-palette][data-liquid-shared] .noctur-content :is(.noctur-card, [data-slot='card'])[data-ec-lit] {
  transform: scale(var(--ec-grow, 1.012));
  transition: --ec-glow 380ms var(--ec-ease), border-color 150ms,
    transform 560ms linear(0, 0.22 6%, 0.6 15%, 0.93 26%, 1.08 36%, 1.1 42%, 1.06 52%, 1.0 64%, 0.985 74%, 1);
}
@media (prefers-reduced-motion: reduce) {
  html:root[data-palette='eclipse'][data-palette][data-liquid-shared] .noctur-content [data-ec-lit] { transform: none; }
}
/* The growth per page: 1.5 px a side, more on Proxy Groups, less on Profiles, none on Settings and its
   pages. */
html { --ec-grow-px: 1.5; }
.noctur-content[data-page='proxies'] { --ec-grow-px: 2.25; }
.noctur-content[data-page='profiles'] { --ec-grow-px: 1; }
.noctur-content:is([data-page='settings'], [data-page='mihomo'], [data-page='sysproxy'], [data-page='tun'],
  [data-page='dns'], [data-page='sniffer'], [data-page='resources']) { --ec-grow-px: 0; }
/* Proxy Groups: an open group's server rows sit on a tray whose first row reaches 14 px (the card's
   corner radius) up under the group's card, to fill the corners under its rounding. Through the clear
   glass card that part would show as a band along the card's lower edge, so the tray's top 14 px are
   masked to the two corners outside the card's curve. */
html[data-liquid-shared] .noctur-content .noctur-group-tray-first {
  -webkit-mask: radial-gradient(circle 14px at 100% 0, transparent 13.5px, #000 14.5px) 0 0 / 14px 14px no-repeat,
    radial-gradient(circle 14px at 0 0, transparent 13.5px, #000 14.5px) 100% 0 / 14px 14px no-repeat,
    linear-gradient(#000, #000) 0 14px / 100% calc(100% - 14px) no-repeat;
  mask: radial-gradient(circle 14px at 100% 0, transparent 13.5px, #000 14.5px) 0 0 / 14px 14px no-repeat,
    radial-gradient(circle 14px at 0 0, transparent 13.5px, #000 14.5px) 100% 0 / 14px 14px no-repeat,
    linear-gradient(#000, #000) 0 14px / 100% calc(100% - 14px) no-repeat;
}
/* The hairline under the Rules and Logs filters would sit a pixel above the first glass row, like a
   stray rim. */
html[data-liquid-shared] .noctur-list-rule { display: none; }
/* liquidglass lens: the chosen segment's look moves to the highlight it slides between. */
html[data-liquid] [data-glass-host] > [role='tab'] { isolation: isolate; }
html[data-liquid] [data-glass-host] > [role='radio'] { isolation: isolate; position: relative; }
html[data-liquid] [data-glass-host] > button[aria-pressed='true'],
html[data-liquid] [data-glass-host] > button[aria-current]:not([aria-current='false']),
html[data-liquid] [data-glass-host] > [role='tab'][data-state='active'] {
  background: transparent !important; box-shadow: none !important;
}
html[data-liquid] .liquid-highlight {
  position: absolute; inset: 0; z-index: -1; border-radius: inherit; pointer-events: none;
  box-shadow: var(--ec-gloss);
}
/* The lens takes its colour from the highlight's background colour; the skin's fill is a
   one-colour gradient, so the same colour is given plainly. */
html.dark[data-liquid] .liquid-highlight { background-color: rgb(58 60 68); }
html:not(.dark)[data-liquid] .liquid-highlight { background-color: #ffffff; }
/* Dark: the chosen segment is translucent, so the gradient's colour shows through it as through the
   cards, and the bars' groove is as light as the sidebar's grooves. */
html.dark[data-liquid] .liquid-highlight:not(.liquid-menu) { background-color: rgb(255 255 255 / 0.16) !important; }
html.dark[data-liquid][data-palette='eclipse'] :is(.nh-bar, .np-bar, .noctur-update-bar) { background: var(--ec-field-side); }
html[data-liquid] [data-glass-moving] .liquid-highlight,
html[data-liquid] .liquid-switching .liquid-highlight:not(.liquid-ghost) { opacity: 0; }
/* Menus: the skin's own translucent tile (white at 11% in the sidebar, 8% in the Settings index). */
html[data-liquid] .liquid-highlight.liquid-menu { background-color: var(--ec-nav-active); box-shadow: var(--ec-nav-active-shadow); }
html[data-liquid] .noctur-subnav .liquid-highlight.liquid-menu { background-color: var(--ec-subnav-active); box-shadow: var(--ec-subnav-active-shadow); }
/* The skin draws its rim on the option the app marks as chosen, which lags the lens after a click: the
   resting glass draws its own. */
html[data-liquid] [data-glass-host] > :is([role='tab'], [role='radio'])::before { opacity: 0 !important; }
html[data-liquid] [data-glass-host] > canvas { transition: opacity 220ms ease-in-out; }
html[data-liquid] [data-glass-host]:not(.liquid-settled) > canvas { transition: none; }
html[data-liquid] .liquid-settled > canvas { opacity: 0; }
/* Glass at rest: the lens settles into the resting glass's own material (restTint, restFrost), and once
   it has (liquid-settled) the chosen option's glass shows above it with the label, covering it and the
   lens's copy of the label, and the lens fades out under it. Both pictures are the same material at
   that moment, so the hand-over does not show. */
html[data-liquid] .liquid-glass-rest.liquid-settled > canvas { opacity: 0 !important; transition: opacity 160ms ease-out !important; }
html[data-liquid] .liquid-glass-rest.liquid-settled .liquid-highlight { opacity: 1 !important; transition: none !important; }
/* The option's own flat tile is not shown under its glass: a new option's glass draws its first frame
   a frame late, and the tile would show for that frame. The lens, still fading, covers it. */
html[data-liquid] .liquid-glass-rest .liquid-highlight[data-glass-host] { background: transparent !important; box-shadow: none !important; }
html[data-liquid] .liquid-settled[data-glass-moving] .liquid-highlight { opacity: 1; }
/* The chosen option, label and all, rises above the lens once the lens has settled and the option's
   glass covers it: risen earlier, the still swollen lens's copy of the label would show beside it. */
html[data-liquid] [data-glass-host] > :is([role='tab'], [role='radio']) { position: relative; }
html[data-liquid] .liquid-glass-rest.liquid-settled > [data-liquid-chosen] { z-index: 31; }
/* Light theme: the primary button (the skin's graphite, near black on the pale page) as tinted glass
   in the accent. */
html:not(.dark)[data-liquid] :is(.nh-connect.primary, .noctur-btn.primary)[data-glass-host] {
  background: var(--p-accent) !important; color: #ffffff !important;
}
/* The sidebar over the moving gradient: the cards' glass (the raised colour at 40% with more
   saturation in dark, the surface at 45% in light), so the gradient shows through it. */
html.dark[data-liquid][data-bg='gradient'] .noctur-side {
  background: color-mix(in srgb, var(--p-raised) 40%, transparent) !important;
  -webkit-backdrop-filter: blur(24px) saturate(1.3) !important;
  backdrop-filter: blur(24px) saturate(1.3) !important;
}
html:not(.dark)[data-liquid][data-bg='gradient'] .noctur-side {
  background: color-mix(in srgb, var(--p-surface) 45%, transparent) !important;
}
/* liquidglass switch: the app's own switch stays in the page as the real control, hidden. */
html[data-liquid] [data-liquid-hidden] { display: none !important; }
html[data-liquid] .liquid-switch { display: inline-flex; align-items: center; vertical-align: middle; }
/* Cards, after iOS's clear Liquid Glass: a lighter, clearer fill with a soft white wash from the top,
   a blur that saturates and brightens what lies behind, a 1 px rim lit at the top and the bottom, and
   on the rim a highlight that follows the pointer with a fainter one opposite it (light catching both
   sides of the glass). Where the gradient is drawn on the worker, the shared layer draws the fill and
   these cards are clear (above); otherwise this CSS draws them. Selectors repeat the
   skin's long ones to come after them. */
html:root[data-palette='eclipse'][data-palette][data-bg][data-liquid]
  :is(.noctur-content [data-slot='card'], .noctur-card, [data-slot='card']) {
  background-color: var(--liquid-card-fill);
  background-image:
    linear-gradient(rgb(var(--ec-lift) / calc(var(--ec-lift-a) * var(--ec-glow))), rgb(var(--ec-lift) / calc(var(--ec-lift-a) * var(--ec-glow)))),
    var(--liquid-card-wash);
  -webkit-backdrop-filter: blur(28px) saturate(var(--liquid-card-sat)) brightness(var(--liquid-card-bright));
  backdrop-filter: blur(28px) saturate(var(--liquid-card-sat)) brightness(var(--liquid-card-bright));
  box-shadow: var(--liquid-card-inner), var(--ec-card-depth);
}
html:root[data-palette='eclipse'][data-palette][data-liquid] :is([data-slot='card'], .noctur-card)::before {
  background:
    radial-gradient(90px circle at var(--ec-mx, -999px) var(--ec-my, -999px),
      rgb(var(--liquid-card-glint) / calc(0.45 * var(--ec-glow))), transparent 70%),
    radial-gradient(70px circle at calc(100% - var(--ec-mx, -999px)) calc(100% - var(--ec-my, -999px)),
      rgb(var(--liquid-card-glint) / calc(0.12 * var(--ec-glow))), transparent 70%),
    var(--liquid-card-rim);
}
html.dark[data-liquid] {
  --liquid-card-fill: rgb(48 51 62 / 0.34);
  --liquid-card-wash: linear-gradient(rgb(255 255 255 / 0.05), rgb(255 255 255 / 0.015));
  --liquid-card-sat: 1.8;
  --liquid-card-bright: 1.1;
  --liquid-card-inner: inset 0 1px 0 rgb(255 255 255 / 0.07);
  --liquid-card-glint: 240 244 255;
  --liquid-card-rim: linear-gradient(180deg, rgb(255 255 255 / 0.32), rgb(255 255 255 / 0.1) 18%,
    rgb(255 255 255 / 0.06) 55%, rgb(255 255 255 / 0.2));
}
/* Light: the rim is white only at the top and grey from the sides down, as a white rim would vanish on
   a light page. */
html:not(.dark)[data-liquid] {
  --liquid-card-fill: rgb(255 255 255 / 0.4);
  --liquid-card-wash: linear-gradient(rgb(255 255 255 / 0.25), rgb(255 255 255 / 0.05));
  --liquid-card-sat: 1.6;
  --liquid-card-bright: 1.04;
  --liquid-card-inner: inset 0 1px 0 rgb(255 255 255 / 0.8);
  --liquid-card-glint: 255 255 255;
  --liquid-card-rim: linear-gradient(180deg, rgb(255 255 255 / 0.95), rgb(255 255 255 / 0.4) 18%,
    rgb(80 90 125 / 0.2) 45%, rgb(80 90 125 / 0.24));
}
/* Over the glass cards the fields and grooves are translucent, so they do not read as slabs where the
   gradient behind is bright: a dark tint in dark, a light well with a thin outline in light. */
html.dark[data-palette='eclipse'][data-liquid] { --ec-field: rgb(6 8 16 / 0.36); }
html:root:not(.dark)[data-palette='eclipse'][data-palette][data-liquid] {
  --ec-field: rgb(255 255 255 / 0.5);
  --ec-field-input: rgb(255 255 255 / 0.55);
  --ec-field-side: rgb(35 45 78 / 0.06);
  --ec-recess: inset 0 0 0 1px rgb(35 45 78 / 0.08);
}
/* The chosen segment and menu row: the pointer's glint on a 1 px ring while the pointer is over the
   control (card-light.ts lights the chosen option). */
html[data-liquid] [data-liquid-chosen] > .liquid-highlight::after {
  content: ''; position: absolute; inset: 0; border-radius: inherit; padding: 1px; pointer-events: none;
  background:
    radial-gradient(70px circle at var(--ec-mx, -999px) var(--ec-my, -999px),
      rgb(var(--liquid-card-glint) / calc(0.85 * var(--ec-glow))), transparent 70%),
    radial-gradient(60px circle at calc(100% - var(--ec-mx, -999px)) calc(100% - var(--ec-my, -999px)),
      rgb(var(--liquid-card-glint) / calc(0.35 * var(--ec-glow))), transparent 70%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
}
`

// Elements matching a selector, kept current as the page changes, on the next frame.
function useMatches(selector: string): Element[] {
  const [found, setFound] = useState<Element[]>([])
  useEffect(() => {
    let raf = 0
    const scan = (): void => {
      raf = 0
      const next = [...document.querySelectorAll(selector)]
      setFound((was) => (was.length === next.length && was.every((el, i) => el === next[i]) ? was : next))
    }
    scan()
    const watch = new MutationObserver(() => {
      if (!raf) raf = requestAnimationFrame(scan)
    })
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'data-variant']
    })
    return (): void => {
      watch.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [selector])
  return found
}

// Light theme: more white, or the pale gradient makes the button a dull, sunken grey, and softer inner
// shading, whose grey band inside the rim reads heavy on a white button.
const LIGHT_OPTICS = { inner: 0.4 }
const tintFor = (dark: boolean): number => (dark ? 0.45 : 0.8)

const ids = new WeakMap<Element, number>()
let nextId = 0
const keyOf = (el: Element): number => {
  let id = ids.get(el)
  if (id === undefined) ids.set(el, (id = nextId++))
  return id
}

// liquidglass on a button. The glass works out the gradient behind it in its own shader, so it needs
// no picture of the page.
function TintedOn({ el }: { el: Element }): React.ReactPortal {
  useLayoutEffect(() => {
    el.setAttribute('data-glass-host', '')
    return (): void => el.removeAttribute('data-glass-host')
  }, [el])
  return createPortal(<GlassLayer material="tinted" />, el)
}

function LayerOn({ el, dark }: { el: Element; dark: boolean }): React.ReactPortal {
  useLayoutEffect(() => {
    el.setAttribute('data-glass-host', '')
    return (): void => el.removeAttribute('data-glass-host')
  }, [el])
  return createPortal(<GlassLayer material="clear" tint={tintFor(dark)} optics={dark ? undefined : LIGHT_OPTICS} />, el)
}

// A segmented control's or menu's chosen option at rest as the glass buttons' glass, still (no swell
// or pull): it shows once the lens has settled and hides while the lens slides. Its own rim and pointer
// light replace the skin's.
function SegGlassOn({ el, dark }: { el: Element; dark: boolean }): React.ReactPortal {
  useLayoutEffect(() => {
    el.setAttribute('data-glass-host', '')
    return (): void => el.removeAttribute('data-glass-host')
  }, [el])
  return createPortal(
    <GlassLayer material="clear" tint={dark ? 0.42 : tintFor(dark)} swell={false} pull={false} optics={dark ? undefined : LIGHT_OPTICS} />,
    el
  )
}

// liquidglass's sliding lens on a segmented control or menu. The lens needs options with role="tab" or
// "radio" and one flat highlight, in the chosen one. Radix tabs have the roles; the sidebar's buttons
// (aria-pressed) and menu items (aria-current) are given role="radio" while the glass runs. Menus are
// vertical.
type LensKind = 'tabs' | 'pressed' | 'current'
// The lens settles into the resting glass's own material, its tint colour at its strength (the
// --glass-tint and tint of SegGlassOn; the shader takes both as the frost colour and amount), so the
// hand-over, once it has settled, swaps two equal pictures. liquidglass on its own settles a lens into
// a flat fill of its colour, a different material.
const restTint = (kind: LensKind) => (): string =>
  document.documentElement.classList.contains('dark') ? (kind === 'current' ? 'rgb(78 82 96)' : 'rgb(126 131 150)') : '#ffffff'
const restFrost = (): number => (document.documentElement.classList.contains('dark') ? 0.42 : tintFor(false))
// An option's colour once its colour transition has ended. The menus fade their colour, and a colour
// read as the app marks a new item could still be the grey it fades from: the lens would then draw the
// chosen label grey until it handed over.
const restingColor = (el: Element): string => {
  const h = el as HTMLElement
  const was = h.style.transition
  h.style.transition = 'none'
  const color = getComputedStyle(h).color
  h.style.transition = was
  return color
}
const chosenIn = (kind: LensKind, b: Element): boolean =>
  kind === 'tabs'
    ? b.getAttribute('aria-selected') === 'true'
    : kind === 'pressed'
      ? b.getAttribute('aria-pressed') === 'true'
      : b.hasAttribute('aria-current') && b.getAttribute('aria-current') !== 'false'
function LensOn({ el, kind = 'tabs' }: { el: Element; kind?: LensKind }): React.ReactPortal {
  const pressed = kind !== 'tabs'
  const [value, setValue] = useState<number | null>(null)
  // The chosen label's colour at rest, read while no click is pending (see GlassLens nocturSelectedColor).
  const [chosenColor, setChosenColor] = useState<string | undefined>(undefined)
  useLayoutEffect(() => {
    el.setAttribute('data-glass-host', '')
    // The lens settles into the resting glass, which then covers it (CSS, liquid-glass-rest).
    el.classList.add('liquid-glass-rest')
    const options = (): Element[] => [...el.querySelectorAll(pressed ? ':scope > button' : '[role="tab"]')]
    // The lens moves on the click: the app applies a mode or a setting through the core and shows it a
    // moment later, and a lens that waited for that would grow, shrink back and then travel. If the app
    // has not shown the choice after 2.5 s, the lens goes back to what the app shows.
    let wish: { i: number; timer: number } | null = null
    // Where the lens is, and its progress after a change: 'wait' until it is under way, 'seen' while
    // it travels; it counts as settled once it has shrunk onto the option (liquid-settled).
    let at = -2
    let travel: 'wait' | 'seen' | null = null
    let settleTimer = 0
    let switchTimer = 0
    let ghost: HTMLElement | null = null
    const unswitch = (): void => {
      el.classList.remove('liquid-switching')
      ghost?.remove()
      ghost = null
    }
    const settle = (): void => {
      travel = null
      clearTimeout(settleTimer)
      el.classList.add('liquid-settled')
    }
    const moveTo = (i: number): void => {
      if (!options()[i]) {
        at = i
        return
      }
      if (at !== -2 && i !== at) {
        // The highlight is already on the new option while the lens has not drawn its first frame (a
        // page change can hold it back a frame or two): hidden until the lens is under way.
        el.classList.remove('liquid-settled', 'liquid-arrived')
        el.classList.add('liquid-switching')
        clearTimeout(switchTimer)
        switchTimer = window.setTimeout(unswitch, 300)
        travel = 'wait'
        clearTimeout(settleTimer)
        // No travel follows (reduced motion, no WebGL): settle anyway.
        settleTimer = window.setTimeout(settle, 1200)
      }
      at = i
    }
    // The lens counts as arrived while it is still swollen: it settles once it has shrunk onto the
    // option.
    const onTravel = (): void => {
      const travelling = 'glassTraveling' in (el as HTMLElement).dataset
      if (travelling) unswitch()
      if (travel === 'wait' && travelling) travel = 'seen'
      else if (travel === 'seen' && !travelling) {
        el.classList.add('liquid-arrived')
        clearTimeout(settleTimer)
        settleTimer = window.setTimeout(settle, 180)
      }
    }
    const traveller = new MutationObserver(onTravel)
    traveller.observe(el, { attributes: true, attributeFilter: ['data-glass-traveling'] })
    // While the app has not shown the choice, the clicked option takes the chosen option's colour and
    // the chosen one the others': the lens paints its labels in the colours it finds.
    const painted: HTMLElement[] = []
    const unpaint = (): void => {
      for (const b of painted.splice(0)) b.style.removeProperty('color')
    }
    const place = (i: number): void => {
      const tabs = options()
      const chosen = tabs[i]
      let mark = el.querySelector('[data-glass-highlight]')
      for (const o of tabs) if (o !== chosen) o.removeAttribute('data-liquid-chosen')
      chosen?.setAttribute('data-liquid-chosen', '')
      if (chosen && mark?.parentElement !== chosen) {
        // A still copy of the highlight stays on the option left until the lens is under way.
        const was = mark?.parentElement
        if (mark && was) {
          ghost?.remove()
          ghost = document.createElement('span')
          ghost.className = `${mark.className} liquid-ghost`
          was.prepend(ghost)
        }
        mark?.remove()
        mark = document.createElement('span')
        mark.setAttribute('data-glass-highlight', '')
        mark.className = kind === 'current' ? 'liquid-highlight liquid-menu' : 'liquid-highlight'
        chosen.prepend(mark)
      } else if (!chosen) mark?.remove()
      moveTo(i)
      setValue(i < 0 ? null : i)
    }
    const sync = (): void => {
      const tabs = options()
      if (pressed)
        for (const b of tabs) {
          b.setAttribute('role', 'radio')
          b.setAttribute('aria-checked', String(chosenIn(kind, b)))
        }
      const shown = tabs.findIndex((t) => chosenIn(kind, t))
      if (wish && shown === wish.i) {
        clearTimeout(wish.timer)
        wish = null
        unpaint()
      }
      if (!wish && tabs[shown]) setChosenColor(restingColor(tabs[shown]))
      place(wish ? wish.i : shown)
    }
    const onClick = (e: Event): void => {
      const option = e.target instanceof Element ? e.target.closest('[role="radio"], [role="tab"]') : null
      const i = option ? options().indexOf(option) : -1
      if (i < 0 || option!.matches(':disabled, [aria-disabled="true"], [data-disabled]')) return
      if (wish) clearTimeout(wish.timer)
      unpaint()
      const tabs = options() as HTMLElement[]
      const shown = tabs.find((t) => chosenIn(kind, t))
      if (shown && shown !== option) {
        const on = restingColor(shown)
        const off = restingColor(option!)
        ;(option as HTMLElement).style.color = on
        shown.style.color = off
        painted.push(option as HTMLElement, shown)
      }
      wish = {
        i,
        timer: window.setTimeout(() => {
          wish = null
          unpaint()
          sync()
        }, 2500)
      }
      place(i)
    }
    // A press can open the lens in place (held on the chosen option): it shows again.
    const onPress = (): void => el.classList.remove('liquid-settled', 'liquid-arrived')
    sync()
    el.addEventListener('pointerdown', onPress, true)
    el.addEventListener('click', onClick)
    // Options can also be replaced with the choice already on them (a page that opens straight on
    // Rules or Logs renders the sidebar again): no attribute changes then, only new children.
    const watch = new MutationObserver(sync)
    watch.observe(el, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'aria-pressed', 'aria-current']
    })
    return (): void => {
      watch.disconnect()
      el.removeEventListener('click', onClick)
      el.removeEventListener('pointerdown', onPress, true)
      if (wish) clearTimeout(wish.timer)
      unpaint()
      traveller.disconnect()
      clearTimeout(settleTimer)
      clearTimeout(switchTimer)
      unswitch()
      el.classList.remove('liquid-settled', 'liquid-arrived')
      el.querySelector('[data-glass-highlight]')?.remove()
      el.classList.remove('liquid-glass-rest')
      el.removeAttribute('data-glass-host')
      if (pressed)
        for (const b of el.querySelectorAll(':scope > button')) {
          b.removeAttribute('role')
          b.removeAttribute('aria-checked')
        }
    }
  }, [el, kind, pressed])
  return createPortal(
    <GlassLens
      value={value}
      orientation={kind === 'current' ? 'vertical' : undefined}
      nocturSwell={kind === 'current' ? 0.3 : 1}
      nocturBend={kind === 'current' ? 0.5 : 1}
      nocturSelectedColor={chosenColor}
      nocturColor={restTint(kind)}
      nocturRestFrost={restFrost()}
      nocturZeta={kind === 'current' ? 1 : undefined}
    />,
    el
  )
}

// liquidglass's switch in place of the app's. The app's switch stays in the page, hidden, as the real
// control: the glass switch clicks it, and follows its state. If the app does not take the change
// (busy, refused), the glass switch is made again with the app's state.
const isOn = (el: Element): boolean => el.getAttribute('aria-checked') === 'true'
function SwitchOn({ el, dark }: { el: Element; dark: boolean }): React.ReactPortal {
  const [slot] = useState(() => {
    const s = document.createElement('span')
    s.className = 'liquid-switch'
    return s
  })
  const [state, setState] = useState(() => ({ on: isOn(el), disabled: (el as HTMLButtonElement).disabled }))
  const [round, setRound] = useState(0)
  useLayoutEffect(() => {
    el.insertAdjacentElement('afterend', slot)
    el.setAttribute('data-liquid-hidden', '')
    const sync = (): void => setState({ on: isOn(el), disabled: (el as HTMLButtonElement).disabled })
    sync()
    const watch = new MutationObserver(sync)
    watch.observe(el, { attributes: true, attributeFilter: ['aria-checked', 'data-state', 'disabled'] })
    return (): void => {
      watch.disconnect()
      slot.remove()
      el.removeAttribute('data-liquid-hidden')
    }
  }, [el, slot])
  // The Connected switch is green, as the app's Connected state; the rest are blue.
  const color = el.classList.contains('noctur-switch') ? SWITCH_ON.connected : dark ? SWITCH_ON.dark : SWITCH_ON.light
  return createPortal(
    <GlassSwitch
      key={round}
      checked={state.on}
      disabled={state.disabled}
      theme={dark ? 'dark' : 'light'}
      color={color}
      size="sm"
      nocturKnobWidth={KNOB_WIDTH}
      nocturTrack={dark ? SWITCH_TRACK.dark : SWITCH_TRACK.light}
      label=""
      onChange={(next) => {
        if (next !== isOn(el)) (el as HTMLElement).click()
        setTimeout(() => {
          if (isOn(el) !== next) setRound((r) => r + 1)
        }, 1500)
      }}
    />,
    slot
  )
}

function useDark(): boolean {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const watch = new MutationObserver(() =>
      setDark(document.documentElement.classList.contains('dark'))
    )
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return (): void => watch.disconnect()
  }, [])
  return dark
}

function Glass(): React.JSX.Element {
  const buttons = useMatches(BUTTONS)
  const segRest = useMatches(SEG_REST)
  const lists = useMatches(LISTS)
  const sideGroups = useMatches(SIDE_GROUPS)
  const menus = useMatches(MENUS)
  const primaries = useMatches(PRIMARY)
  const switches = useMatches(SWITCHES)
  const dark = useDark()
  useEffect(() => {
    document.documentElement.dataset.liquid = ''
    document.documentElement.dataset.liquidScroll = 'below'
    return (): void => {
      delete document.documentElement.dataset.liquid
      delete document.documentElement.dataset.liquidScroll
    }
  }, [])
  return (
    <>
      <style>{CSS}</style>
      {/* The skin's rim (and its pointer glimmer) on the glass buttons is hidden from the start, not
          once the glass has drawn: a page that opens would show it for a few frames, then drop it. */}
      <style>{`html[data-liquid] :is(${BUTTONS})::before { opacity: 0 !important; }`}</style>
      {buttons.map((el) => <LayerOn key={keyOf(el)} el={el} dark={dark} />)}
      {lists.map((el) => <LensOn key={keyOf(el)} el={el} />)}
      {sideGroups.map((el) => <LensOn key={keyOf(el)} el={el} kind="pressed" />)}
      {menus.map((el) => <LensOn key={keyOf(el)} el={el} kind="current" />)}
      {!dark && primaries.map((el) => <TintedOn key={keyOf(el)} el={el} />)}
      {segRest.map((el) => <SegGlassOn key={keyOf(el)} el={el} dark={dark} />)}
      {switches.map((el) => <SwitchOn key={keyOf(el)} el={el} dark={dark} />)}
    </>
  )
}

// `on`: the liquid glass runs (glass-on.ts); otherwise the controls and cards keep the skin's CSS look.
export default function LiquidGlass({ on }: { on: boolean }): React.JSX.Element | null {
  return on ? <Glass /> : null
}
