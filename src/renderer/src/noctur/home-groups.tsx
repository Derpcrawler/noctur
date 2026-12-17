import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { create } from 'zustand'
import { Check, MousePointerClick, Route as RouteIcon, Scale, Shield, Zap } from 'lucide-react'
import { useAppConfig } from '@renderer/hooks/use-app-config'
import { useGroups } from '@renderer/hooks/use-groups'
import { mihomoChangeProxy, mihomoCloseAllConnections, mihomoGroupDelay } from '@renderer/utils/ipc'
import { includesIgnoreCase } from '@renderer/utils/includes'
import { Spinner } from '@renderer/components/ui/spinner'
import { DIRECT, endsDirect, indexOf, routeOf } from './route'
import {
  autoTest,
  mayAutoTest,
  testLive,
  useAutoTestReady,
  useDelayMemory,
  useShownDelay,
  useWaiting
} from './delays'
import { delayTone } from './delay-tone'

// Noctur: the proxy groups on Home, the main group first (in the list as well as on
// the connection line, which opens it too). Each group shows its own selection under its name and
// the delay of the server it ends on. A click opens the group's menu (GroupMenu below) to switch the
// server (Selector groups only, as on the Proxy Groups page); switching closes only the group's
// connections when "Auto close connections" is on. As tiles (the default) or as a list (Settings,
// Appearance).

const TYPE_ICON: Record<string, React.ReactNode> = {
  Selector: <MousePointerClick strokeWidth={1.5} />,
  URLTest: <Zap strokeWidth={1.5} />,
  Fallback: <Shield strokeWidth={1.5} />,
  LoadBalance: <Scale strokeWidth={1.5} />,
  Relay: <RouteIcon strokeWidth={1.5} />
}

// Whether there is a delay to show: a measurement, a timeout, or a direct route.
export const hasDelay = (ms: number, live = true): boolean => live && (ms >= 0 || ms === DIRECT)

export function Delay({ ms, live = true }: { ms: number; live?: boolean }): React.ReactElement {
  const { t } = useTranslation()
  // Nothing measured yet (or not connected): nothing, not a dash, which read as a broken value or a
  // control on the tiles; the span keeps the place.
  if (!hasDelay(ms, live)) return <span className="nh-ms" />
  // A route that ends on the direct connection has no server delay (noctur/route.ts). The word is
  // in the grey of the other labels: the delay colors rate a measurement, and this is not one.
  if (ms === DIRECT) return <span className="nh-ms">{t('noctur.home.direct')}</span>
  if (ms === 0) return <span className="nh-ms nh-timeout">{t('noctur.home.timeout')}</span>
  return <span className={`nh-ms ${delayTone(ms)}`}>{ms} ms</span>
}

function GroupIcon({ group }: { group: ControllerMixedGroup }): React.ReactElement {
  if (group.icon) {
    const src = group.icon.startsWith('<svg')
      ? `data:image/svg+xml;utf8,${group.icon}`
      : localStorage.getItem(group.icon) || group.icon
    return <img className="nh-ico" alt="" src={src} />
  }
  return <span className="nh-ico">{TYPE_ICON[group.type] ?? <Zap strokeWidth={1.5} />}</span>
}

type Member = { name: string; now?: string; history?: { time?: string; delay: number }[] }

// Delays as Home shows them (delays.ts); a member that is a group stands for the server it uses now.
function useDelays(groups: ControllerMixedGroup[]): (p: Member) => number {
  const index = useMemo(() => indexOf(groups), [groups])
  const shown = useShownDelay()
  return (p) => {
    if (endsDirect(groups, p.name, index)) return DIRECT
    const entry = index.get(p.name) ?? p
    if (entry.now === undefined) return shown(p.name, p.history ?? entry.history)
    const { server } = routeOf(groups, { type: '', ...entry }, index)
    return shown(server.name, index.get(server.name)?.history)
  }
}

// The open group menu: which control opened it (`key`), the group, and where. `at` is the pointer
// position; null when the menu was opened from the keyboard, so it opens under the control. One
// menu is open at a time.
interface OpenMenu {
  key: string
  group: string
  control: HTMLElement
  at: { x: number; y: number } | null
}
const useGroupMenu = create<{ open: OpenMenu | null }>(() => ({ open: null }))

function closeGroupMenu(focusControl: boolean): void {
  const { open } = useGroupMenu.getState()
  if (!open) return
  useGroupMenu.setState({ open: null })
  if (focusControl && open.control.isConnected) open.control.focus()
}

/** Opens the group's menu from a control, or closes it when that control opened it. */
export function toggleGroupMenu(key: string, group: string, e: React.MouseEvent<HTMLElement>): void {
  if (useGroupMenu.getState().open?.key === key) {
    closeGroupMenu(false)
    return
  }
  // A click from the keyboard (Enter or Space on a button) has no pointer position.
  const at = e.detail === 0 ? null : { x: e.clientX, y: e.clientY }
  useGroupMenu.setState({ open: { key, group, control: e.currentTarget, at } })
}

const MENU_ID = 'noctur-group-menu'

/** The properties of a control that opens a group menu, for assistive technology. */
export function useMenuControl(key: string): {
  'aria-haspopup': 'listbox'
  'aria-expanded': boolean
  'aria-controls'?: string
} {
  const open = useGroupMenu((s) => s.open?.key === key)
  return { 'aria-haspopup': 'listbox', 'aria-expanded': open, 'aria-controls': open ? MENU_ID : undefined }
}

// The menu's distance from the page area's edges.
const EDGE = 8
// A group with more servers than this gets a search field.
const SEARCH_FROM = 12

/**
 * The open group's menu, drawn by the app above the whole page (a portal into the document's body).
 * It opens with its top left corner at the pointer, moved only as far as keeps it inside the page
 * area, and under the control when opened from the keyboard. One row per server, the current one
 * checked and scrolled into view. Opening it tests each server by itself; a row shows its new value
 * as soon as its own answer arrives (delays.ts testLive).
 */
export function GroupMenu({
  groups,
  live
}: {
  groups: ControllerMixedGroup[]
  live: boolean
}): React.ReactElement | null {
  const open = useGroupMenu((s) => s.open)
  const group = open ? groups.find((g) => g.name === open.group) : undefined
  useEffect(() => {
    if (open && !group) closeGroupMenu(false)
  }, [open, group])
  if (!open || !group) return null
  return createPortal(
    <MenuBody key={open.key} open={open} group={group} groups={groups} live={live} />,
    document.body
  )
}

function MenuBody({
  open,
  group,
  groups,
  live
}: {
  open: OpenMenu
  group: ControllerMixedGroup
  groups: ControllerMixedGroup[]
  live: boolean
}): React.ReactElement {
  const { t } = useTranslation()
  const { appConfig } = useAppConfig()
  const { autoCloseConnection = true, delayTestConcurrency, delayTestTimeout } = appConfig || {}
  const { mutate } = useGroups()
  const delayOf = useDelays(groups)
  const [query, setQuery] = useState('')
  const menuRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const noteId = useId()
  const selectable = group.type === 'Selector'
  const servers = group.all.filter((n) => includesIgnoreCase(n.name, query))
  const search = group.all.length > SEARCH_FROM

  // Placed before the first paint, so the menu never shows anywhere else.
  useLayoutEffect(() => {
    const menu = menuRef.current
    const list = listRef.current
    if (!menu || !list) return
    const page = document.querySelector('.noctur-content')?.getBoundingClientRect() ?? {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight
    }
    const control = open.control.getBoundingClientRect()
    const x = open.at ? open.at.x : control.left
    const y = open.at ? open.at.y : control.bottom + 4
    const left = Math.max(page.left + EDGE, Math.min(x, page.right - EDGE - menu.offsetWidth))
    const top = Math.max(page.top + EDGE, Math.min(y, page.bottom - EDGE - menu.offsetHeight))
    menu.style.left = `${Math.round(left)}px`
    menu.style.top = `${Math.round(top)}px`
    menu.dataset.placed = ''
    const current = list.querySelector<HTMLElement>("[aria-selected='true']")
    const first = current ?? list.querySelector<HTMLElement>('[role=option]')
    if (current) {
      list.scrollTop = Math.max(
        0,
        current.offsetTop - (list.clientHeight - current.offsetHeight) / 2
      )
    }
    first?.focus({ preventScroll: true })
  }, [])

  // The test of this group's servers. Its results land in the delay memory, also after the menu
  // has closed; nothing here is updated by it.
  useEffect(() => {
    if (!live) return
    const index = indexOf(groups)
    // A member that ends on the direct connection shows "Direct" and is not tested.
    const servers = group.all.filter((n) => !endsDirect(groups, n.name, index))
    void testLive(servers, {
      url: group.testUrl,
      concurrency: delayTestConcurrency,
      timeout: delayTestTimeout,
      shownAs: (name) => {
        const entry = index.get(name)
        return entry?.now !== undefined ? routeOf(groups, entry, index).server.name : name
      },
      refresh: mutate
    })
  }, [])

  // Closes on a press outside the menu and its control (a press on the control is its own click,
  // which closes the menu), when the page scrolls or the window changes size.
  useEffect(() => {
    const outside = (e: Event): void => {
      const target = e.target as Node | null
      if (!target || menuRef.current?.contains(target) || open.control.contains(target)) return
      closeGroupMenu(false)
    }
    const away = (): void => closeGroupMenu(false)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('scroll', outside, true)
    window.addEventListener('resize', away)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('scroll', outside, true)
      window.removeEventListener('resize', away)
    }
  }, [open])

  const choose = async (node: string): Promise<void> => {
    if (!selectable) return
    closeGroupMenu(true)
    if (node === group.now) return
    try {
      await mihomoChangeProxy(group.name, node)
      if (autoCloseConnection) await mihomoCloseAllConnections(group.name)
      mutate()
      window.electron.ipcRenderer.send('updateTrayMenu')
    } catch (e) {
      toast.error(`${e}`)
    }
  }

  const options = (): HTMLElement[] => [
    ...(listRef.current?.querySelectorAll<HTMLElement>('[role=option]') ?? [])
  ]
  const move = (from: HTMLElement | null, key: string): boolean => {
    const all = options()
    if (all.length === 0) return false
    const i = from ? all.indexOf(from) : -1
    let to: HTMLElement | undefined
    if (key === 'ArrowDown') to = all[Math.min(all.length - 1, i + 1)]
    else if (key === 'ArrowUp') {
      if (i <= 0 && searchRef.current) {
        searchRef.current.focus()
        return true
      }
      to = all[Math.max(0, i - 1)]
    } else if (key === 'Home') to = all[0]
    else if (key === 'End') to = all[all.length - 1]
    if (!to) return false
    to.focus()
    return true
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault()
      e.stopPropagation()
      closeGroupMenu(true)
      return
    }
    const target = e.target as HTMLElement
    if (target === searchRef.current) {
      if (e.key === 'ArrowDown' && move(null, 'ArrowDown')) e.preventDefault()
      if (e.key === 'Enter' && servers[0]) {
        e.preventDefault()
        void choose(servers[0].name)
      }
      return
    }
    const row = target.closest<HTMLElement>('[role=option]')
    if (!row) return
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      if (move(row, e.key)) e.preventDefault()
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (row.dataset.name !== undefined) void choose(row.dataset.name)
    } else if (search && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      // Typing goes to the search field.
      searchRef.current?.focus()
    }
  }

  return (
    <div
      ref={menuRef}
      id={MENU_ID}
      className="ngm flag-emoji"
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        // Focus moving elsewhere closes the menu; to its control, the control's click does.
        const to = e.relatedTarget as Node | null
        if (to && !menuRef.current?.contains(to) && !open.control.contains(to)) {
          closeGroupMenu(false)
        }
      }}
    >
      {search && (
        <input
          ref={searchRef}
          type="search"
          className="ngm-search"
          placeholder={t('common.search')}
          aria-label={t('common.search')}
          aria-controls={`${MENU_ID}-list`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {!selectable && (
        <p id={noteId} className="ngm-note">
          {t('noctur.home.picksItself')}
        </p>
      )}
      <div
        ref={listRef}
        id={`${MENU_ID}-list`}
        role="listbox"
        aria-label={group.name}
        aria-readonly={!selectable || undefined}
        aria-describedby={selectable ? undefined : noteId}
        className="ngm-list"
      >
        {servers.map((n) => (
          <MenuRow
            key={n.name}
            name={n.name}
            current={n.name === group.now}
            selectable={selectable}
            delay={delayOf(n)}
            live={live}
            onChoose={choose}
          />
        ))}
        {servers.length === 0 && <p className="ngm-empty">{t('common.noMatches')}</p>}
      </div>
    </div>
  )
}

function MenuRow({
  name,
  current,
  selectable,
  delay,
  live,
  onChoose
}: {
  name: string
  current: boolean
  selectable: boolean
  delay: number
  live: boolean
  onChoose: (name: string) => void
}): React.ReactElement {
  const waiting = useWaiting(name) && live
  const ref = useRef<HTMLDivElement>(null)
  // Every waiting row's band starts at the same moment, whenever the row began waiting, so the
  // band crosses the whole column as one.
  useLayoutEffect(() => {
    if (!waiting || !ref.current) return
    for (const a of ref.current.getAnimations({ subtree: true })) {
      if ((a as CSSAnimation).animationName === 'ngm-wave') a.startTime = 0
    }
  }, [waiting])
  return (
    <div
      ref={ref}
      role="option"
      tabIndex={-1}
      aria-selected={current}
      aria-disabled={!selectable || undefined}
      data-name={name}
      data-waiting={waiting || undefined}
      className="ngm-item"
      onClick={() => onChoose(name)}
    >
      <span className="ngm-check" aria-hidden>
        {current && <Check strokeWidth={2} />}
      </span>
      <span className="ngm-name">{name}</span>
      <Delay ms={delay} live={live} />
    </div>
  )
}

// Four groups at a time, so a subscription with many groups does not start hundreds of tests at once.
// A group test also makes a group that picks its server itself pick again, which a test of each
// server does not.
function useTestAll(groups: ControllerMixedGroup[]): {
  testing: boolean
  testAll: () => Promise<void>
} {
  const { mutate } = useGroups()
  const merge = useDelayMemory((s) => s.merge)
  const index = useMemo(() => indexOf(groups), [groups])
  const [testing, setTesting] = useState(false)
  const testAll = async (): Promise<void> => {
    setTesting(true)
    try {
      for (let i = 0; i < groups.length; i += 4) {
        await Promise.allSettled(
          groups.slice(i, i + 4).map(async (g) => {
            const result = await mihomoGroupDelay(g.name, g.testUrl)
            // A member missing from the answer timed out; a member that is a group stands
            // for the server it uses now.
            const found: Record<string, number> = {}
            for (const p of g.all) {
              const entry = index.get(p.name)
              const server =
                entry?.now !== undefined ? routeOf(groups, entry, index).server.name : p.name
              found[server] = result[p.name] ?? 0
            }
            merge(found)
          })
        )
      }
      mutate()
    } finally {
      setTesting(false)
    }
  }
  return { testing, testAll }
}

interface Props {
  groups: ControllerMixedGroup[]
  live: boolean
  layout: 'list' | 'tiles'
}

function GroupTile({
  group,
  delay,
  live
}: {
  group: ControllerMixedGroup
  delay: number
  live: boolean
}): React.ReactElement {
  const key = `tile:${group.name}`
  const control = useMenuControl(key)
  return (
    <div className="noctur-card nh-gtile flag-emoji" data-open={control['aria-expanded'] || undefined}>
      <button
        type="button"
        className="nh-gtile-head"
        {...control}
        onClick={(e) => toggleGroupMenu(key, group.name, e)}
      >
        <span className="nh-gtile-top">
          <GroupIcon group={group} />
          <Delay ms={delay} live={live} />
        </span>
        <span className="nh-gtile-name">{group.name}</span>
        <span className="nh-muted nh-gtile-now">{group.now}</span>
      </button>
    </div>
  )
}

function GroupRow({
  group,
  delay,
  live
}: {
  group: ControllerMixedGroup
  delay: number
  live: boolean
}): React.ReactElement {
  const key = `row:${group.name}`
  const control = useMenuControl(key)
  return (
    <button
      type="button"
      className="nh-row flag-emoji"
      {...control}
      onClick={(e) => toggleGroupMenu(key, group.name, e)}
    >
      <GroupIcon group={group} />
      <span className="nh-row-text">
        <span>{group.name}</span>
        <span className="nh-muted">{group.now}</span>
      </span>
      <Delay ms={delay} live={live} />
    </button>
  )
}

const HomeGroups: React.FC<Props> = ({ groups, live, layout }) => {
  const { t } = useTranslation()
  const { testing, testAll } = useTestAll(groups)
  const delayOf = useDelays(groups)
  const autoTestReady = useAutoTestReady((s) => s.ready)

  useEffect(() => {
    if (!live || groups.length === 0 || !autoTestReady || autoTest.done) return
    autoTest.done = true
    void mayAutoTest().then((ok) => {
      if (ok) void testAll()
    })
  }, [live, groups.length, autoTestReady])

  const head = (
    <div className="nh-head">
      <span>{t('noctur.home.groups')}</span>
      <button type="button" className="nh-link" disabled={testing} onClick={testAll}>
        {testing && <Spinner className="size-3" />}
        {t('noctur.home.testAll')}
      </button>
    </div>
  )

  if (layout === 'tiles') {
    return (
      <section className="nh-gtiles">
        {head}
        <div className="nh-gtile-grid">
          {groups.map((g) => (
            <GroupTile key={g.name} group={g} delay={delayOf(g)} live={live} />
          ))}
        </div>
      </section>
    )
  }

  return (
    <section className="noctur-card nh-groups">
      {head}
      <div className="nh-rows">
        {groups.map((g) => (
          <GroupRow key={g.name} group={g} delay={delayOf(g)} live={live} />
        ))}
      </div>
    </section>
  )
}

export default HomeGroups
