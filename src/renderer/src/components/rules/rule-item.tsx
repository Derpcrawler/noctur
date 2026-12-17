import { Badge } from '@renderer/components/ui/badge'
import { Card, CardContent } from '@renderer/components/ui/card'
import React from 'react'
import { useTranslation } from 'react-i18next'

const RuleItem: React.FC<ControllerRulesDetail & { index: number }> = (props) => {
  const { type, payload, proxy } = props
  const { t } = useTranslation()
  // Noctur: 48 px rows 6 px apart, as on Proxy Groups and Connections.
  return (
    <div className="px-2 pb-1.5">
      <Card className="h-12 gap-0 py-0 bg-card/50 backdrop-blur-3xl">
        <CardContent className="w-full h-full px-3 flex flex-col justify-center">
          {/* Noctur: the final rule (Match) has no payload; it says what it covers instead of an empty line. */}
          <div
            title={payload || undefined}
            className={`text-sm leading-5 text-ellipsis whitespace-nowrap overflow-hidden mb-px${payload ? '' : ' text-muted-foreground'}`}
          >
            {payload || t('pages.rules.everythingElse')}
          </div>
          <div className="flex gap-1.5">
            <Badge variant="outline" className="rounded-sm h-4 py-0 px-1.5 text-[11px]">
              {type}
            </Badge>
            <Badge
              variant="outline"
              className="rounded-sm h-4 py-0 px-1.5 text-[11px] flag-emoji whitespace-nowrap overflow-hidden"
            >
              {proxy}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default RuleItem
