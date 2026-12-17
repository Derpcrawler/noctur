import { Badge } from '@renderer/components/ui/badge'
import { useProcessIcon, useProcessAppName } from '@renderer/store/icons-store'
import { calcTraffic } from '@renderer/utils/calc'
import React, { memo, useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export interface ProcessGroup {
  processPath: string
  processName: string
  activeCount: number
  closedCount: number
  totalUpload: number
  totalDownload: number
  totalUploadSpeed: number
  totalDownloadSpeed: number
}

interface Props {
  process: ProcessGroup
  displayIcon: boolean
  displayAppName: boolean
  onClick: (processPath: string) => void
}

const ProcessItemComponent: React.FC<Props> = ({ process, displayIcon, displayAppName, onClick }) => {
  const { t } = useTranslation()
  const iconUrl = useProcessIcon(process.processPath, displayIcon)
  const appName = useProcessAppName(process.processPath, displayAppName)

  const uploadTraffic = useMemo(() => calcTraffic(process.totalUpload), [process.totalUpload])
  const downloadTraffic = useMemo(
    () => calcTraffic(process.totalDownload),
    [process.totalDownload]
  )

  const uploadSpeed = useMemo(
    () => (process.totalUploadSpeed ? calcTraffic(process.totalUploadSpeed) : null),
    [process.totalUploadSpeed]
  )
  const downloadSpeed = useMemo(
    () => (process.totalDownloadSpeed ? calcTraffic(process.totalDownloadSpeed) : null),
    [process.totalDownloadSpeed]
  )

  const hasSpeed = useMemo(
    () => Boolean(process.totalUploadSpeed || process.totalDownloadSpeed),
    [process.totalUploadSpeed, process.totalDownloadSpeed]
  )

  const name = appName || process.processName || t('pages.connections.unknownProcess')
  const hasActive = process.activeCount > 0

  return (
    // Noctur: 48 px rows 6 px apart, as on Proxy Groups and Rules.
    <div className="px-2 pb-1.5" style={{ height: 54 }}>
      {/* Noctur: a card as on Rules and Proxy Groups (glass, glint, growth), without upstream's blue
          outline on every process with a live connection. */}
      <div
        data-slot="card"
        className="w-full h-full flex items-center cursor-pointer rounded-xl border bg-card/50 backdrop-blur-3xl shadow-sm transition-all duration-200 ease-out"
        onClick={() => onClick(process.processPath)}
      >
        <div className="w-full flex items-center">
          {displayIcon && (
            <div className="pl-3">
              {iconUrl ? (
                <img src={iconUrl} className="size-8 shrink-0" />
              ) : (
                <div className="size-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <span className="text-xs font-semibold text-(--noctur-fg2)">
                    {name.slice(0, 2).toUpperCase()}
                  </span>
                </div>
              )}
            </div>
          )}
          <div className={`flex-1 flex flex-col truncate ${displayIcon ? 'pl-3' : 'pl-4'} pr-1`}>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium truncate">{name}</span>
              <div className="flex items-center gap-1 shrink-0">
                {/* Noctur: the palette accent, same as the Processes count (upstream used the
                    power-on gradient end, the palette's second accent here). */}
                {hasActive && (
                  <Badge className="min-w-5 h-5 justify-center px-1.5 leading-none text-[11px] bg-primary text-primary-foreground border-0">
                    {process.activeCount}
                  </Badge>
                )}
                {process.closedCount > 0 && (
                  <Badge
                    variant="outline"
                    className="min-w-5 h-5 justify-center px-1.5 leading-none text-[11px] text-(--noctur-fg2)"
                  >
                    {process.closedCount}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-(--noctur-fg2)">
                {'\u2193'} {downloadTraffic} {'\u2191'} {uploadTraffic}
              </span>
              {hasSpeed && (
                <>
                  <span className="text-xs text-muted-foreground/40">|</span>
                  <span
                    className={`text-xs ${hasActive ? 'text-primary' : 'text-(--noctur-fg2)'}`}
                  >
                    {'\u2193'} {downloadSpeed || '0 B'}/s {'\u2191'} {uploadSpeed || '0 B'}/s
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="pr-3 shrink-0">
            <ChevronRight className="text-muted-foreground/50 size-4" />
          </div>
        </div>
      </div>
    </div>
  )
}

const ProcessItem = memo(ProcessItemComponent, (prevProps, nextProps) => {
  const prev = prevProps.process
  const next = nextProps.process
  return (
    prev.processPath === next.processPath &&
    prev.activeCount === next.activeCount &&
    prev.closedCount === next.closedCount &&
    prev.totalUpload === next.totalUpload &&
    prev.totalDownload === next.totalDownload &&
    prev.totalUploadSpeed === next.totalUploadSpeed &&
    prev.totalDownloadSpeed === next.totalDownloadSpeed &&
    prevProps.displayIcon === nextProps.displayIcon &&
    prevProps.displayAppName === nextProps.displayAppName
  )
})

export default ProcessItem
