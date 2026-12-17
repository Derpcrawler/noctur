import { Button } from '@renderer/components/ui/button'
import { platform } from '@renderer/utils/init'
import { FORK } from '@renderer/fork'
import WindowControls from '@renderer/components/window-controls'
import { useAppConfig } from '@renderer/hooks/use-app-config'
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const sidebarPaths = new Set([
  '/home',
  '/profiles',
  '/proxies',
  '/connections',
  '/rules',
  '/logs',
  '/settings'
])
const isMac = platform === 'darwin'

interface Props {
  title?: React.ReactNode
  header?: React.ReactNode
  children?: React.ReactNode
  contentClassName?: string
  showBackButton?: boolean
  // Noctur: a slim drag strip instead of the title row, for pages without a title (Home).
  compactHeader?: boolean
  // Noctur: a row under the title that belongs to the top bar (a filter field), so the page scrolls
  // under it too.
  toolbar?: React.ReactNode
  // Noctur: the page's own list scrolls the whole height (Proxy Groups, Connections, Rules, Logs);
  // it starts with BarSpacer instead of the content area's top padding.
  fill?: boolean
}

// Noctur: the top of a list that scrolls under the top bar, as tall as the bar.
// With the scroll area below the bar (fork-theme.css, data-liquid-scroll), --bar-space is 0 and the
// spacer goes.
export const BarSpacer: React.FC = () => <div style={{ height: 'var(--bar-space, var(--bar-h, 64px))' }} />
export const barListComponents = { Header: BarSpacer }

// Noctur: the one line a filtered list shows when nothing matches the filter (Rules, Logs).
const NoMatches: React.FC = () => {
  const { t } = useTranslation()
  return <p className="noctur-no-matches">{t('common.noMatches')}</p>
}
export const barListNoMatches = { Header: BarSpacer, EmptyPlaceholder: NoMatches }

const BasePage = forwardRef<HTMLDivElement, Props>((props, ref) => {
  const location = useLocation()
  const navigate = useNavigate()
  // Noctur: the back button's accessible name.
  const { t } = useTranslation()
  const isSubPage = !sidebarPaths.has(location.pathname)
  // Noctur: macOS and Windows draw native window buttons over the frameless window. Linux has
  // no such overlay, so without the system title bar the page draws its own buttons there.
  const { appConfig } = useAppConfig()
  const drawWindowControls =
    !isMac &&
    (!FORK.nativeWindowButtons || (platform === 'linux' && !(appConfig?.useWindowFrame ?? true)))
  // The slim strip on Home grows to fit drawn buttons, so the page starts below them.
  const compactClass = props.compactHeader
    ? drawWindowControls
      ? ' compact with-wc'
      : ' compact'
    : ''

  const contentRef = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => {
    return contentRef.current as HTMLDivElement
  })

  // Noctur: Home's top edge fades out as it scrolls under the window strip, over the first 32 px of
  // scrolling (fork-theme.css). Set here rather than by a scroll-driven animation: when the page stops
  // being scrollable (a group tile closes), Chromium keeps the animation's last value and the top stays
  // faded. A size change of the page or its content sets it again.
  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scrollRef.current
    if (!props.compactHeader || !el) return undefined
    const set = (): void => {
      el.style.setProperty('--nh-fade', `${(Math.min(el.scrollTop, 32) / 32) * 28}px`)
    }
    set()
    el.addEventListener('scroll', set, { passive: true })
    const resize = new ResizeObserver(set)
    resize.observe(el)
    if (el.firstElementChild) resize.observe(el.firstElementChild)
    return (): void => {
      el.removeEventListener('scroll', set)
      resize.disconnect()
    }
  }, [props.compactHeader])

  // Noctur: on pages with a title the content scrolls under the top bar, which turns to frosted glass
  // with a soft lower edge once anything has scrolled under it, as in Apple's apps (fork-theme.css).
  // The bar's height is kept in --bar-h, and any scroll inside the page sets or clears data-under.
  const barRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const page = contentRef.current
    const bar = barRef.current
    if (props.compactHeader || !page || !bar) return undefined
    const size = (): void => page.style.setProperty('--bar-h', `${bar.offsetHeight}px`)
    size()
    const resize = new ResizeObserver(size)
    resize.observe(bar)
    const onScroll = (e: Event): void => {
      const el = e.target
      if (!(el instanceof HTMLElement)) return
      // Whether this scroller has scrolled at all (the scroll area below the bar fades what leaves at
      // its top only then).
      el.toggleAttribute('data-scrolled', el.scrollTop > 0)
      // A sideways scroller is not one the bar follows. A scroller left with nothing to scroll (a
      // filter that matches nothing) gets one last scroll event as it returns to the top, which clears
      // data-under.
      const scrollable = el.scrollHeight > el.clientHeight
      if (!scrollable && el.scrollWidth > el.clientWidth) return
      // Only a scroller that starts under the bar (not a boxed table below it).
      if (el.getBoundingClientRect().top >= bar.getBoundingClientRect().bottom) return
      bar.toggleAttribute('data-under', scrollable && el.scrollTop > 0)
    }
    page.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return (): void => {
      resize.disconnect()
      page.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [props.compactHeader])

  return (
    <div ref={contentRef} className="relative w-full h-full">
      <div
        ref={barRef}
        className={`noctur-ph z-40 w-full${props.compactHeader ? ' sticky top-0' : ' noctur-bar'}`}
      >
        <div className={`app-drag noctur-ph-row${compactClass}`}>
          <div className="title noctur-ph-title">
            {(isSubPage || props.showBackButton) && (
              <Button
                size="icon-sm"
                variant="ghost"
                className="app-nodrag"
                aria-label={t('pages.connections.backToProcesses')}
                onClick={() => navigate(-1)}
              >
                <ChevronLeft className="size-4.5" />
              </Button>
            )}
            {props.title}
          </div>
          <div className="header noctur-ph-acts">
            {props.header}
            {drawWindowControls && <WindowControls />}
          </div>
        </div>
        {props.toolbar && <div className="noctur-ph-tools">{props.toolbar}</div>}
      </div>
      <div
        ref={scrollRef}
        // Noctur: which page this is, for page-wide styles (the glass looks' hover growth).
        data-page={location.pathname.split('/')[1] || 'home'}
        className={`content noctur-content custom-scrollbar${compactClass}${props.compactHeader ? '' : props.fill ? ' under fill' : ' under'}`}
      >
        {props.children}
      </div>
    </div>
  )
})

BasePage.displayName = 'BasePage'
export default BasePage
