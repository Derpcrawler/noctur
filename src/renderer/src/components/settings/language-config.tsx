import React from 'react'
import SettingCard from '../base/base-setting-card'
import SettingItem from '../base/base-setting-item'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@renderer/components/ui/select'
import { useLanguage } from '@renderer/hooks/use-language'

// Noctur: `bare` gives the row alone, for the General card, where it sits as the card's last row
// (it stood alone in a card of its own after General).
const LanguageConfig: React.FC<{ bare?: boolean }> = ({ bare = false }) => {
  const { currentLanguage, changeLanguage, languages, t } = useLanguage()

  const row = (
    <SettingItem title={t('settings.appearance.language')}>
      <Select
        value={currentLanguage}
        onValueChange={(value) => {
          changeLanguage(value as 'zh-CN' | 'en-US' | 'ru-RU')
        }}
      >
        <SelectTrigger size="sm" className="w-[200px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {languages.map((lang) => (
            <SelectItem key={lang.value} value={lang.value}>
              {lang.nativeLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </SettingItem>
  )
  return bare ? row : <SettingCard>{row}</SettingCard>
}

export default LanguageConfig
