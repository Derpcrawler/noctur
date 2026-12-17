import SearchField from '@renderer/components/base/search-field'
import BasePage, { BarSpacer, barListNoMatches } from '@renderer/components/base/base-page'
import LogItem from '@renderer/components/logs/log-item'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Separator } from '@renderer/components/ui/separator'
import { cn } from '@renderer/lib/utils'
import { Virtuoso, VirtuosoHandle } from 'react-virtuoso'
import { useTranslation } from 'react-i18next'

import { useLogsStore } from '@renderer/store/logs-store'
import { includesIgnoreCase } from '@renderer/utils/includes'
import { MapPin, Trash2 } from 'lucide-react'

const Logs: React.FC = () => {
  const { t } = useTranslation()
  const clearLogs = useLogsStore((s) => s.clear)
  const [logs, setLogs] = useState<ControllerLog[]>(() => useLogsStore.getState().logs)
  const [filter, setFilter] = useState('')
  const [trace, setTrace] = useState(true)
  const traceRef = useRef(trace)

  const virtuosoRef = useRef<VirtuosoHandle>(null)
  const isInitialRef = useRef(true)
  const filteredLogs = useMemo(() => {
    if (filter === '') return logs
    return logs.filter((log) => {
      return includesIgnoreCase(log.payload, filter) || includesIgnoreCase(log.type, filter)
    })
  }, [logs, filter])

  const toggleTrace = useCallback(() => {
    setTrace((prev) => {
      const next = !prev
      traceRef.current = next
      if (next) {
        setLogs([...useLogsStore.getState().logs])
      }
      return next
    })
  }, [])

  useEffect(() => {
    if (!trace) return
    virtuosoRef.current?.scrollToIndex({
      index: filteredLogs.length - 1,
      behavior: isInitialRef.current ? 'auto' : 'smooth',
      align: 'end',
      offset: 0
    })
    isInitialRef.current = false
  }, [filteredLogs, trace])

  useEffect(() => {
    return useLogsStore.subscribe((state) => {
      if (traceRef.current) {
        setLogs([...state.logs])
      }
    })
  }, [])

  return (
    <BasePage
      title={t('pages.logs.title')}
      fill
      toolbar={
        <div>
          <div className="w-full flex px-2 pb-2">
            <SearchField value={filter} onChange={setFilter} />
            {/* Noctur: a plain icon button like the others in the bar, the icon in the accent while
                following is on; upstream filled it, which read louder than everything around it. */}
            <Button
              size="icon-sm"
              className={cn('ml-2 p-0 bg-clip-border', trace ? 'text-primary' : 'text-(--noctur-fg2)')}
              variant="ghost"
              aria-pressed={trace}
              title={t('logs.autoScroll')}
              onClick={toggleTrace}
            >
              <MapPin className="text-lg" />
            </Button>
            <Button
              size="icon-sm"
              title={t('pages.logs.clearLogs')}
              className="noctur-delete ml-2 p-0 bg-clip-border"
              variant="ghost"
              onClick={() => {
                clearLogs()
                setLogs([])
              }}
            >
              <Trash2 className="text-lg" />
            </Button>
          </div>
          <Separator className="noctur-list-rule mx-2" />
        </div>
      }
    >
      <div className="h-screen">
        <Virtuoso
          components={filter === '' ? logsComponents : barListNoMatches}
          ref={virtuosoRef}
          data={filteredLogs}
          initialItemCount={Math.min(filteredLogs.length, 15)}
          followOutput={trace}
          itemContent={(i, log) => {
            return (
              <LogItem
                index={i}
                key={log.payload + i}
                time={log.time}
                type={log.type}
                payload={log.payload}
              />
            )
          }}
        />
      </div>
    </BasePage>
  )
}

// Noctur: with no logs at all, one line says why the page is empty.
const NoLogs: React.FC = () => {
  const { t } = useTranslation()
  return <p className="noctur-no-matches">{t('pages.logs.empty')}</p>
}
const logsComponents = { Header: BarSpacer, EmptyPlaceholder: NoLogs }

export default Logs
