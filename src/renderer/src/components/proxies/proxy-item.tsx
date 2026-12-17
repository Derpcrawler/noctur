import { Button } from '@renderer/components/ui/button'
import { Card, CardContent } from '@renderer/components/ui/card'
import { cn } from '@renderer/lib/utils'
import { mihomoUnfixedProxy } from '@renderer/utils/ipc'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Spinner } from '@renderer/components/ui/spinner'
import { CircleX, Gauge, MapPin } from 'lucide-react'
import { delayTone } from '@renderer/noctur/delay-tone'
import { memberDelay } from '../../../../shared/member-delay'

interface Props {
  mutateProxies: () => void
  onProxyDelay: (
    proxy: ControllerProxiesDetail | ControllerGroupDetail,
    url?: string
  ) => Promise<ControllerProxiesDelay>
  proxyDisplayLayout: 'hidden' | 'single' | 'double'
  proxy: ControllerProxiesDetail | ControllerGroupDetail
  group: ControllerMixedGroup
  onSelect: (group: string, proxy: string) => void
  selected: boolean
  isGroupDelaying?: boolean
  // Noctur: the member is the direct connection or a group whose route ends on it (noctur/route.ts).
  direct?: boolean
}

// Noctur: the thresholds Home uses (noctur/delay-tone.ts).
function delayColorClass(delay: number): string {
  if (delay === -1) return 'text-primary'
  if (delay === 0) return 'text-destructive'
  return { good: 'text-success', slow: 'text-warning', bad: 'text-destructive' }[delayTone(delay)]
}

const ProxyItem: React.FC<Props> = React.memo((props) => {
  const { t } = useTranslation()
  const { mutateProxies, proxyDisplayLayout, group, proxy, selected, onSelect, onProxyDelay, isGroupDelaying, direct } =
    props

  // Noctur: for a member that is a group, the newer of its own result and its server's
  // (shared/member-delay.ts).
  const delay = useMemo(() => memberDelay(proxy), [proxy])

  const [loading, setLoading] = useState(false)
  const [waitingForNewDelay, setWaitingForNewDelay] = useState(false)
  const delaySnapshot = useRef(delay)

  useEffect(() => {
    if (isGroupDelaying) {
      delaySnapshot.current = delay
      setWaitingForNewDelay(true)
    }
  }, [isGroupDelaying])

  useEffect(() => {
    if (waitingForNewDelay && delay !== delaySnapshot.current) {
      setWaitingForNewDelay(false)
    }
  }, [delay, waitingForNewDelay])

  useEffect(() => {
    if (!waitingForNewDelay || isGroupDelaying) return undefined
    const timer = setTimeout(() => setWaitingForNewDelay(false), 2000)
    return () => clearTimeout(timer)
  }, [waitingForNewDelay, isGroupDelaying])

  const showLoading = loading || isGroupDelaying || waitingForNewDelay

  function delayContent(d: number): React.ReactNode {
    if (d === -1) return <Gauge className="size-3.5" />
    // Noctur: a timeout is marked, not a dash (the cell is too narrow for the word).
    if (d === 0) return <CircleX className="size-3.5" aria-label={t('noctur.home.timeout')} />
    return d.toString()
  }

  const delayIndicator = (
    <span className="relative inline-flex items-center justify-center w-full">
      {showLoading && <Spinner className="size-3 absolute text-foreground" />}
      <span className={cn(delayColorClass(delay), showLoading && 'invisible')}>
        {delayContent(delay)}
      </span>
    </span>
  )

  // Noctur: a member that ends on the direct connection has no server delay: the word stands in the
  // delay button's place, in the grey of the labels, and there is nothing to test.
  const directLabel = direct ? (
    <span className="noctur-direct px-1.5 text-xs text-(--noctur-fg2) whitespace-nowrap">
      {t('noctur.home.direct')}
    </span>
  ) : null

  const onDelay = (): void => {
    setLoading(true)
    onProxyDelay(proxy, group.testUrl).finally(() => {
      mutateProxies()
      setLoading(false)
    })
  }

  const displayType =
    !('all' in proxy) && proxy.serverDescription ? proxy.serverDescription : proxy.type
  const fixed = group.fixed && group.fixed === proxy.name

  return (
    // Noctur: a server card keeps its own control sizes (noctur-own-size, fork-theme.css).
    <Card
      onClick={() => onSelect(group.name, proxy.name)}
      className={cn(
        'noctur-own-size w-full gap-0 py-0 rounded-lg cursor-pointer transition-all duration-150 relative overflow-hidden',
        fixed
          ? 'bg-amber-500/8 hover:bg-amber-500/12 border-amber-500/40 shadow-sm shadow-amber-500/10'
          : selected
            ? 'bg-primary/10 hover:bg-primary/15 border-primary/30 shadow-sm shadow-primary/10'
            : 'hover:bg-accent/50'
      )}
    >
      <CardContent className="pl-4 pr-4 py-2">
        <div
          className={`flex ${proxyDisplayLayout === 'double' ? 'gap-1' : 'justify-between items-center'}`}
        >
          {proxyDisplayLayout === 'double' ? (
            <>
              <div className="flex flex-col gap-0 flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="flag-emoji text-sm truncate" title={proxy.name}>
                    {proxy.name}
                  </span>
                </div>
                <div className="text-[11px] text-(--noctur-fg2) leading-none mt-0.5">
                  <span>{displayType}</span>
                </div>
              </div>
              <div className="flex items-center justify-center gap-0.5 shrink-0">
                {fixed && (
                  <Button
                    variant="ghost"
                    title={t('proxies.unpin')}
                    onClick={async (e) => {
                      e.stopPropagation()
                      await mihomoUnfixedProxy(group.name)
                      mutateProxies()
                    }}
                    className="h-6 w-6 min-w-6 p-0 text-amber-500 hover:text-amber-600 opacity-60 hover:opacity-100"
                  >
                    <MapPin className="text-xs" />
                  </Button>
                )}
                {directLabel ?? (
                  <Button
                    variant="ghost"
                    title={delay === 0 ? t('noctur.home.timeout') : proxy.type}
                    disabled={showLoading}
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelay()
                    }}
                    className="h-7 w-8 min-w-8 px-0 text-xs font-medium cursor-pointer"
                  >
                    {delayIndicator}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-ellipsis overflow-hidden whitespace-nowrap">
                <span className="flag-emoji text-sm truncate" title={proxy.name}>
                  {proxy.name}
                </span>
                {proxyDisplayLayout === 'single' && (
                  <span className="text-(--noctur-fg2) text-xs shrink-0" title={displayType}>
                    {displayType}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {fixed && (
                  <Button
                    variant="ghost"
                    title={t('proxies.unpin')}
                    onClick={async (e) => {
                      e.stopPropagation()
                      await mihomoUnfixedProxy(group.name)
                      mutateProxies()
                    }}
                    className="h-6 w-6 min-w-6 p-0 text-amber-500 hover:text-amber-600 opacity-60 hover:opacity-100"
                  >
                    <MapPin className="text-xs" />
                  </Button>
                )}
                {directLabel ?? (
                  <Button
                    variant="ghost"
                    title={delay === 0 ? t('noctur.home.timeout') : proxy.type}
                    disabled={showLoading}
                    onClick={(e) => {
                      e.stopPropagation()
                      onDelay()
                    }}
                    className="h-7 w-8 min-w-8 px-0 text-xs font-medium cursor-pointer"
                  >
                    {delayIndicator}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
})

ProxyItem.displayName = 'ProxyItem'

export default ProxyItem
