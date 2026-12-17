import React from 'react'
import { useTranslation } from 'react-i18next'
import { Search, X } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@renderer/components/ui/input-group'
import { cn } from '@renderer/lib/utils'

interface Props {
  value: string
  onChange: (value: string) => void
  className?: string
}

// Noctur: the one filter field of Connections, Rules and Logs: a magnifier at the start and a clear
// button only while there is text. The three pages each had their own (a narrow box with the clear
// button, a rectangle and a pill without it, none with a magnifier).
const SearchField: React.FC<Props> = ({ value, onChange, className }) => {
  const { t } = useTranslation()
  return (
    <InputGroup className={cn('noctur-search h-8', className)}>
      <InputGroupAddon align="inline-start">
        <Search className="text-base" aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        className="h-8 text-sm"
        value={value}
        placeholder={t('common.filter')}
        aria-label={t('common.filter')}
        onChange={(event) => onChange(event.target.value)}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          variant="ghost"
          // Hidden by visibility, inline: the skin's button rules override a class's opacity, which
          // would leave the clear button showing in an empty field.
          style={{ visibility: value ? 'visible' : 'hidden' }}
          disabled={!value}
          aria-label={t('pages.connections.clearFilter')}
          onClick={() => onChange('')}
        >
          <X className="text-base" />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}

export default SearchField
