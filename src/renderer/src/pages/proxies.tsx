import { Avatar, AvatarImage } from '@renderer/components/ui/avatar'
import { Button } from '@renderer/components/ui/button'
import { Card, CardContent } from '@renderer/components/ui/card'
import { Spinner } from '@renderer/components/ui/spinner'
import BasePage, { barListComponents } from '@renderer/components/base/base-page'
import { useAppConfig } from '@renderer/hooks/use-app-config'
import {
  getImageDataURL,
  mihomoChangeProxy,
  mihomoCloseAllConnections,
  mihomoProxyDelay
} from '@renderer/utils/ipc'
import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { GroupedVirtuoso, GroupedVirtuosoHandle } from 'react-virtuoso'

// Noctur: the list pins a copy of the top group's card while scrolling but never moves it, so
// the next card slid over it. This pushes the copy up by the overlap with the next card, like
// section headers in native lists: a closed group scrolls away normally, an open group's card
// stays until the next group reaches it.
function pushTopGroup(scroller: HTMLElement): void {
  const copy = scroller.querySelector<HTMLElement>('[data-testid="virtuoso-top-item-list"]')
  const pinned = copy?.parentElement
  if (!copy || !pinned) return
  const top = pinned.getBoundingClientRect().top
  const next = [
    ...scroller.querySelectorAll('[data-testid="virtuoso-item-list"] [data-group-header]')
  ]
    .map((el) => el.getBoundingClientRect().top)
    .find((y) => y > top + 1)
  const shift = next === undefined ? 0 : Math.min(0, next - (top + copy.offsetHeight))
  copy.style.transform = shift ? `translateY(${shift}px)` : ''
}
import ProxyItem from '@renderer/components/proxies/proxy-item'
import { providerName, testEach } from '@renderer/noctur/server-test'
import { endsDirect, indexOf } from '@renderer/noctur/route'
import ProxySettingModal from '@renderer/components/proxies/proxy-setting-modal'
import { useGroups } from '@renderer/hooks/use-groups'
import CollapseInput from '@renderer/components/base/collapse-input'
import { includesIgnoreCase } from '@renderer/utils/includes'
import { cn } from '@renderer/lib/utils'
import { useControledMihomoConfig } from '@renderer/hooks/use-controled-mihomo-config'
import { useTranslation } from 'react-i18next'
import {
  ChevronDown,
  ChevronsDownUp,
  ChevronsRight,
  ChevronsUpDown,
  MousePointerClick,
  Gauge,
  LocateFixed,
  Route,
  Scale,
  Shield,
  SlidersHorizontal,
  Zap
} from 'lucide-react'

const groupTypeColor: Record<string, string> = {
  Selector: 'border-blue-500/40 bg-blue-500/8 text-blue-600 dark:text-blue-400 dark:border-blue-400/40',
  URLTest:
    'border-emerald-500/40 bg-emerald-500/8 text-emerald-600 dark:text-emerald-400 dark:border-emerald-400/40',
  Fallback:
    'border-amber-500/40 bg-amber-500/8 text-amber-600 dark:text-amber-400 dark:border-amber-400/40',
  LoadBalance:
    'border-violet-500/40 bg-violet-500/8 text-violet-600 dark:text-violet-400 dark:border-violet-400/40',
  Relay: 'border-rose-500/40 bg-rose-500/8 text-rose-600 dark:text-rose-400 dark:border-rose-400/40'
}

const groupTypeIcon: Record<string, React.ReactNode> = {
  Selector: <MousePointerClick className="size-4" />,
  URLTest: <Zap className="size-4" />,
  Fallback: <Shield className="size-4" />,
  LoadBalance: <Scale className="size-4" />,
  Relay: <Route className="size-4" />
}

const Proxies: React.FC = () => {
  const { t } = useTranslation()
  const location = useLocation()
  const fromHome = (location.state as { fromHome?: boolean })?.fromHome ?? false
  const { controledMihomoConfig } = useControledMihomoConfig()
  const { mode = 'rule' } = controledMihomoConfig || {}
  const { groups = [], mutate } = useGroups()
  // Noctur: members that end on the direct connection show "Direct" and are not tested
  // (noctur/route.ts). The rows are drawn by a callback that reads the page's data through refs, so
  // it reads this through one too.
  const routeIndex = useMemo(() => indexOf(groups), [groups])
  const isDirectRef = useRef<(name: string) => boolean>(() => false)
  isDirectRef.current = (name) => endsDirect(groups, name, routeIndex)
  const { appConfig } = useAppConfig()
  const {
    proxyDisplayLayout = 'double',
    groupDisplayLayout = 'double',
    proxyDisplayOrder = 'default',
    autoCloseConnection = true,
    proxyCols = 'auto',
    delayTestConcurrency = 50,
    expandProxyGroups = false
  } = appConfig || {}
  const [cols, setCols] = useState(1)
  const [isOpen, setIsOpen] = useState<boolean[]>([])
  const [delaying, setDelaying] = useState<boolean[]>([])
  const [searchValue, setSearchValue] = useState<string[]>([])
  const [iconLoadTick, setIconLoadTick] = useState(0)
  const delayingProxiesRef = useRef<Set<string>>(new Set())
  const completedProxiesRef = useRef<Set<string>>(new Set())
  const [delayingTick, setDelayingTick] = useState(0)
  const prevGroupsLengthRef = useRef(0)
  const [isSettingModalOpen, setIsSettingModalOpen] = useState(false)
  const virtuosoRef = useRef<GroupedVirtuosoHandle>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const hasScrolledRef = useRef(false)
  const groupsRef = useRef(groups)
  const allProxiesRef = useRef<(ControllerProxiesDetail | ControllerGroupDetail)[][]>([])
  const groupCountsRef = useRef<number[]>([])
  const recentlyOpenedRef = useRef<Set<number>>(new Set())
  useEffect(() => {
    if (groups.length !== prevGroupsLengthRef.current) {
      prevGroupsLengthRef.current = groups.length
      setIsOpen((prev) => {
        if (prev.length === groups.length) return prev
        const next = Array(groups.length).fill(expandProxyGroups)
        prev.forEach((v, i) => { if (i < next.length) next[i] = v })
        return next
      })
      setDelaying((prev) => {
        if (prev.length === groups.length) return prev
        const next = Array(groups.length).fill(false)
        prev.forEach((v, i) => { if (i < next.length) next[i] = v })
        return next
      })
      setSearchValue((prev) => {
        if (prev.length === groups.length) return prev
        const next = Array(groups.length).fill('')
        prev.forEach((v, i) => { if (i < next.length) next[i] = v })
        return next
      })
    }
  }, [groups.length, expandProxyGroups])

  // Re-apply to every group when the setting itself flips (e.g. a subscription sent the
  // `expand-proxy-groups` header while this page is already open).
  const prevExpandProxyGroupsRef = useRef(expandProxyGroups)
  useEffect(() => {
    if (prevExpandProxyGroupsRef.current === expandProxyGroups) return
    prevExpandProxyGroupsRef.current = expandProxyGroups
    setIsOpen((prev) => prev.map(() => expandProxyGroups))
  }, [expandProxyGroups])

  useEffect(() => {
    groups.forEach((group) => {
      if (group.icon && group.icon.startsWith('http') && !localStorage.getItem(group.icon)) {
        getImageDataURL(group.icon).then((dataURL) => {
          localStorage.setItem(group.icon, dataURL)
          setIconLoadTick((c) => c + 1)
        })
      }
    })
    if (completedProxiesRef.current.size > 0) {
      const completed = completedProxiesRef.current
      completedProxiesRef.current = new Set()
      completed.forEach((name) => delayingProxiesRef.current.delete(name))
      setDelayingTick((c) => c + 1)
    }
  }, [groups])

  const { groupCounts, allProxies } = useMemo(() => {
    const groupCounts: number[] = []
    const allProxies: (ControllerProxiesDetail | ControllerGroupDetail)[][] = []
    groups.forEach((group, index) => {
      if (isOpen[index]) {
        let groupProxies = group.all.filter(
          (proxy) => proxy && includesIgnoreCase(proxy.name, searchValue[index])
        )
        const count = Math.floor(groupProxies.length / cols)
        groupCounts.push(groupProxies.length % cols === 0 ? count : count + 1)
        if (proxyDisplayOrder === 'delay') {
          groupProxies = groupProxies.sort((a, b) => {
            if (a.history.length === 0) return -1
            if (b.history.length === 0) return 1
            if (a.history[a.history.length - 1].delay === 0) return 1
            if (b.history[b.history.length - 1].delay === 0) return -1
            return a.history[a.history.length - 1].delay - b.history[b.history.length - 1].delay
          })
        }
        if (proxyDisplayOrder === 'name') {
          groupProxies = groupProxies.sort((a, b) => a.name.localeCompare(b.name))
        }
        allProxies.push(groupProxies)
      } else {
        groupCounts.push(0)
        allProxies.push([])
      }
    })
    return { groupCounts, allProxies }
  }, [groups, isOpen, proxyDisplayOrder, cols, searchValue])

  groupsRef.current = groups
  allProxiesRef.current = allProxies
  groupCountsRef.current = groupCounts

  const allExpanded = useMemo(() => {
    return groups.length > 0 && isOpen.every(Boolean)
  }, [groups, isOpen])

  const onChangeProxy = useCallback(
    async (group: string, proxy: string): Promise<void> => {
      await mihomoChangeProxy(group, proxy)
      if (autoCloseConnection) {
        await mihomoCloseAllConnections(group)
      }
      mutate()
    },
    [autoCloseConnection, mutate]
  )

  const onProxyDelay = useCallback(
    async (
      proxy: ControllerProxiesDetail | ControllerGroupDetail,
      url?: string
    ): Promise<ControllerProxiesDelay> => {
      return await mihomoProxyDelay(proxy.name, url, providerName(proxy))
    },
    []
  )

  const mutateThrottleRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const throttledMutate = useCallback(() => {
    if (mutateThrottleRef.current) return
    mutateThrottleRef.current = setTimeout(() => {
      mutate()
      mutateThrottleRef.current = null
    }, 500)
  }, [mutate])
  useEffect(() => {
    return () => {
      if (mutateThrottleRef.current) clearTimeout(mutateThrottleRef.current)
    }
  }, [])

  const onGroupDelay = useCallback(
    async (index: number): Promise<void> => {
      if (allProxies[index].length === 0) {
        setIsOpen((prev) => {
          const newOpen = [...prev]
          newOpen[index] = true
          return newOpen
        })
      }
      setDelaying((prev) => {
        const newDelaying = [...prev]
        newDelaying[index] = true
        return newDelaying
      })
      const servers = allProxies[index].filter((p) => !endsDirect(groups, p.name, routeIndex))
      servers.forEach((p) => delayingProxiesRef.current.add(p.name))
      setDelayingTick((c) => c + 1)
      // Noctur: one request per server, as many at once as the concurrency setting allows
      // (noctur/server-test.ts, shared with Home's group menus).
      await testEach(servers, groups[index].testUrl, delayTestConcurrency, (proxy) => {
        completedProxiesRef.current.add(proxy.name)
        throttledMutate()
      })
      mutate()
      setDelaying((prev) => {
        const newDelaying = [...prev]
        newDelaying[index] = false
        return newDelaying
      })
    },
    [allProxies, groups, routeIndex, delayTestConcurrency, mutate, throttledMutate]
  )

  const calcCols = useCallback((): number => {
    if (window.matchMedia('(min-width: 1536px)').matches) {
      return 5
    } else if (window.matchMedia('(min-width: 1280px)').matches) {
      return 4
    } else if (window.matchMedia('(min-width: 1024px)').matches) {
      return 3
    } else {
      return 2
    }
  }, [])

  const toggleOpen = useCallback((index: number) => {
    setIsOpen((prev) => {
      const newOpen = [...prev]
      newOpen[index] = !prev[index]
      if (!prev[index]) {
        recentlyOpenedRef.current.add(index)
        setTimeout(() => recentlyOpenedRef.current.delete(index), 1000)
      }
      return newOpen
    })
  }, [])

  const toggleAll = useCallback(() => {
    setIsOpen((prev) => {
      const shouldExpand = !prev.every(Boolean)
      if (shouldExpand) {
        prev.forEach((v, i) => {
          if (!v) recentlyOpenedRef.current.add(i)
        })
        setTimeout(() => recentlyOpenedRef.current.clear(), 1000)
      }
      return Array(prev.length).fill(shouldExpand)
    })
  }, [])

  const updateSearchValue = useCallback((index: number, value: string) => {
    setSearchValue((prev) => {
      const newSearchValue = [...prev]
      newSearchValue[index] = value
      return newSearchValue
    })
  }, [])

  const scrollToCurrentProxy = useCallback(
    (index: number) => {
      if (!isOpen[index]) {
        setIsOpen((prev) => {
          const newOpen = [...prev]
          newOpen[index] = true
          return newOpen
        })
      }
      let i = 0
      for (let j = 0; j < index; j++) {
        i += groupCounts[j]
      }
      i += Math.floor(
        allProxies[index].findIndex((proxy) => proxy.name === groups[index].now) / cols
      )
      virtuosoRef.current?.scrollToIndex({
        index: Math.floor(i),
        align: 'start'
      })
    },
    [isOpen, groupCounts, allProxies, groups, cols]
  )

  useEffect(() => {
    if (proxyCols !== 'auto') {
      setCols(parseInt(proxyCols))
      return
    }
    setCols(calcCols())
    const handleResize = (): void => {
      setCols(calcCols())
    }
    window.addEventListener('resize', handleResize)
    return (): void => {
      window.removeEventListener('resize', handleResize)
    }
  }, [proxyCols, calcCols])

  const groupContent = useCallback(
    (index: number) => {
      const group = groups[index]
      if (!group) return <div>Never See This</div>

      const typeColorClass =
        groupTypeColor[group.type] || 'border-muted bg-muted text-muted-foreground'
      const isExpanded = groupCounts[index] > 0
      const showMeta = groupDisplayLayout !== 'hidden'

      return (
        // Noctur: 48 px rows 6 px apart, as on Rules and Connections.
        <div
          className="w-full px-2 pb-1.5"
          data-group-header=""
        >
          <Card
            data-guide={index === 0 ? 'proxies-first-group' : undefined}
            data-guide-open={index === 0 ? `${isOpen[index]}` : undefined}
            className={cn('w-full h-12 relative isolate bg-card/50 backdrop-blur-3xl cursor-pointer py-0 transition-all duration-200 hover:bg-card/65', isExpanded ? 'z-10 shadow-md' : 'hover:shadow-sm')}
            role="button"
            tabIndex={0}
            onClick={() => toggleOpen(index)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                toggleOpen(index)
              }
            }}
          >
            <CardContent className="w-full h-full px-3 py-0 flex items-center">
              <div className="w-full flex justify-between items-center">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {group.icon ? (
                    <Avatar className="bg-transparent rounded-md shrink-0 size-7.5">
                      <AvatarImage
                        src={
                          group.icon.startsWith('<svg')
                            ? `data:image/svg+xml;utf8,${group.icon}`
                            : localStorage.getItem(group.icon) || group.icon
                        }
                      />
                    </Avatar>
                  ) : (
                    <div className={cn('flex items-center justify-center shrink-0 size-7.5 rounded-md', typeColorClass)}>
                      {groupTypeIcon[group.type] || <Zap className="size-4" />}
                    </div>
                  )}
                  <div className={`flex ${groupDisplayLayout === 'double' ? 'flex-col gap-0.5' : 'items-center gap-2'} min-w-0`}>
                    {/* Noctur: the type shows as the icon on the left, with no label next to the name. */}
                    <div className="flex items-center gap-2">
                      <span className="flag-emoji text-sm font-semibold truncate leading-tight">
                        {group.name}
                      </span>
                    </div>
                    {showMeta && (
                      <span className="flag-emoji text-xs text-(--noctur-fg2) truncate leading-tight">
                        {group.now}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
                    {/* Noctur: search and locate only on an open group, where they act on what shows;
                        they slide in from the right as it opens (noctur-group-tools). A closed row
                        has only the delay test (design review: three icons on every row read as a
                        wall of them). */}
                    <div
                      className="noctur-group-tools"
                      data-open={isOpen[index] || undefined}
                      inert={!isOpen[index] || undefined}
                    >
                      <CollapseInput
                        value={searchValue[index]}
                        onValueChange={(v) => updateSearchValue(index, v)}
                      />
                      <Button
                        title={t('sider.locateCurrentNode')}
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => scrollToCurrentProxy(index)}
                      >
                        <LocateFixed className="text-base" />
                      </Button>
                    </div>
                    <Button
                      title={t('sider.delayTest')}
                      variant="ghost"
                      size="icon-sm"
                      disabled={delaying[index]}
                      aria-busy={delaying[index]}
                      onClick={() => onGroupDelay(index)}
                    >
                      {delaying[index] ? (
                        <Spinner className="size-4" />
                      ) : (
                        <Gauge className="text-base" />
                      )}
                    </Button>
                  </div>
                  <ChevronDown
                    className={`transition-transform duration-200 ml-1 size-5 ${isOpen[index] ? 'rotate-180' : ''}`}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )
    },
    [
      groups,
      groupCounts,
      isOpen,
      groupDisplayLayout,
      searchValue,
      delaying,
      iconLoadTick,
      toggleOpen,
      updateSearchValue,
      scrollToCurrentProxy,
      onGroupDelay,
      t
    ]
  )

  const itemContent = useCallback(
    (index: number, groupIndex: number) => {
      const currentGroupCounts = groupCountsRef.current
      const currentAllProxies = allProxiesRef.current
      const currentGroups = groupsRef.current
      let innerIndex = index
      currentGroupCounts.slice(0, groupIndex).forEach((count) => {
        innerIndex -= count
      })
      const isLastRow = innerIndex === currentGroupCounts[groupIndex] - 1
      const shouldAnimate = recentlyOpenedRef.current.has(groupIndex)
      return currentAllProxies[groupIndex] ? (
        <div className="flow-root">
          <div
            className={cn('noctur-group-tray mx-2 bg-card/30 border-x border-border/50', innerIndex === 0 && 'noctur-group-tray-first -mt-5 pt-3', isLastRow && 'rounded-b-xl border-b shadow-sm mb-2', shouldAnimate && 'animate-proxy-row-enter')}
            style={shouldAnimate ? { animationDelay: `${Math.min(innerIndex * 0.04, 0.3)}s` } : undefined}
          >
            <div
              data-guide={groupIndex === 0 ? 'proxies-first-group-row' : undefined}
              style={
                proxyCols !== 'auto'
                  ? { gridTemplateColumns: `repeat(${proxyCols}, minmax(0, 1fr))` }
                  : {}
              }
              className={cn('grid gap-2 px-3 pt-2', proxyCols === 'auto' && 'sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5', isLastRow && 'pb-3')}
            >
              {Array.from({ length: cols }).map((_, i) => {
                const proxy = currentAllProxies[groupIndex][innerIndex * cols + i]
                if (!proxy) return null
                return (
                  <ProxyItem
                    key={proxy.name}
                    mutateProxies={mutate}
                    onProxyDelay={onProxyDelay}
                    onSelect={onChangeProxy}
                    proxy={proxy}
                    group={currentGroups[groupIndex]}
                    proxyDisplayLayout={proxyDisplayLayout}
                    selected={proxy.name === currentGroups[groupIndex]?.now}
                    isGroupDelaying={delayingProxiesRef.current.has(proxy.name)}
                    direct={isDirectRef.current(proxy.name)}
                  />
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <div>Never See This</div>
      )
    },
    [
      proxyCols,
      cols,
      mutate,
      onProxyDelay,
      onChangeProxy,
      proxyDisplayLayout,
      delayingTick
    ]
  )

  return (
    <BasePage
      title={t('pages.proxies.title')}
      fill
      showBackButton={fromHome}
      header={
        <>
          <Button
            size="icon-sm"
            variant="ghost"
            className="app-nodrag"
            title={allExpanded ? t('pages.proxies.collapseAll') : t('pages.proxies.expandAll')}
            onClick={toggleAll}
          >
            {allExpanded ? (
              <ChevronsDownUp className="text-lg" />
            ) : (
              <ChevronsUpDown className="text-lg" />
            )}
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            className="app-nodrag"
            title={t('pages.proxies.proxyGroupSettings')}
            onClick={() => setIsSettingModalOpen(true)}
          >
            <SlidersHorizontal className="text-lg" />
          </Button>
        </>
      }
    >
      {isSettingModalOpen && <ProxySettingModal onClose={() => setIsSettingModalOpen(false)} />}
      {mode === 'direct' ? (
        <div className="h-full w-full flex justify-center items-center">
          <div className="flex flex-col items-center gap-3">
            <div className="rounded-full bg-muted p-6">
              <ChevronsRight className="text-muted-foreground text-5xl" />
            </div>
            <h2 className="text-muted-foreground text-lg font-medium">{t('sider.directMode')}</h2>
          </div>
        </div>
      ) : (
        <div ref={scrollContainerRef} className="h-screen">
          <GroupedVirtuoso
            components={barListComponents}
            ref={virtuosoRef}
            groupCounts={groupCounts}
            groupContent={groupContent}
            scrollerRef={(el) => {
              if (!(el instanceof HTMLElement) || el.dataset.nocturPush) return
              el.dataset.nocturPush = '1'
              // After the list has re-rendered for this scroll position.
              el.addEventListener('scroll', () => requestAnimationFrame(() => pushTopGroup(el)), {
                passive: true
              })
            }}
            totalListHeightChanged={() => {
              const el = scrollContainerRef.current?.querySelector<HTMLElement>('[data-virtuoso-scroller]')
              if (el) requestAnimationFrame(() => pushTopGroup(el))
            }}
            itemContent={itemContent}
            isScrolling={(scrolling) => {
              if (scrolling && !hasScrolledRef.current) {
                hasScrolledRef.current = true
                scrollContainerRef.current?.setAttribute('data-scrolled', '')
              }
            }}
          />
        </div>
      )}
    </BasePage>
  )
}

export default Proxies
