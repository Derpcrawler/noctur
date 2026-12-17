import SearchField from '@renderer/components/base/search-field'
import BasePage, { barListComponents, barListNoMatches } from '@renderer/components/base/base-page'
import RuleItem from '@renderer/components/rules/rule-item'
import EditRulesModal from '@renderer/components/profiles/edit-rules-modal'
import { Virtuoso } from 'react-virtuoso'
import { useMemo, useState } from 'react'
import { Separator } from '@renderer/components/ui/separator'
import { Button } from '@renderer/components/ui/button'
import { useRules } from '@renderer/hooks/use-rules'
import { useProfileConfig } from '@renderer/hooks/use-profile-config'
import { includesIgnoreCase } from '@renderer/utils/includes'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Database, Pencil } from 'lucide-react'

const Rules: React.FC = () => {
  const { t } = useTranslation()
  const { rules } = useRules()
  const { profileConfig } = useProfileConfig()
  const [filter, setFilter] = useState('')
  const [showRulesEditor, setShowRulesEditor] = useState(false)
  const navigate = useNavigate()

  const filteredRules = useMemo(() => {
    if (!rules) return []
    if (filter === '') return rules.rules
    return rules.rules.filter((rule) => {
      return (
        includesIgnoreCase(rule.payload, filter) ||
        includesIgnoreCase(rule.type, filter) ||
        includesIgnoreCase(rule.proxy, filter)
      )
    })
  }, [rules, filter])

  return (
    <BasePage
      title={t('pages.rules.title')}
      fill
      toolbar={
        <div>
          <div className="flex px-2 pb-2">
            <SearchField value={filter} onChange={setFilter} />
          </div>
          <Separator className="noctur-list-rule mx-2" />
        </div>
      }
      header={
        <>
          {profileConfig?.current && (
            <Button
              size="icon-sm"
              variant="ghost"
              className="app-nodrag"
              title={t('profile.editRule')}
              onClick={() => setShowRulesEditor(true)}
            >
              <Pencil className="size-4" />
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            className="app-nodrag"
            title={t('pages.resources.title')}
            onClick={() => navigate('/resources')}
          >
            <Database className="text-lg" />
          </Button>
        </>
      }
    >
      {showRulesEditor && profileConfig?.current && (
        <EditRulesModal
          id={profileConfig.current}
          onClose={() => setShowRulesEditor(false)}
        />
      )}
      <div className="h-screen">
        <Virtuoso
          components={filter === '' ? barListComponents : barListNoMatches}
          data={filteredRules}
          itemContent={(i, rule) => (
            <RuleItem
              index={i}
              type={rule.type}
              payload={rule.payload}
              proxy={rule.proxy}
              size={rule.size}
            />
          )}
        />
      </div>
    </BasePage>
  )
}

export default Rules
