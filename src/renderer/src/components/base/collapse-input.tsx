import React, { useRef, useState } from 'react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@renderer/components/ui/input-group'
import { Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface CollapseInputProps {
  value: string
  onValueChange: (value: string) => void
}

const CollapseInput: React.FC<CollapseInputProps> = ({ value, onValueChange }) => {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isExpanded, setIsExpanded] = useState(false)

  if (!isExpanded) {
    return (
      // Noctur: the search toggle is an icon button like the row's others, and the toggle and
      // field are named for screen readers (Proxy Groups).
      <InputGroupButton
        size="icon-sm"
        aria-label={t('sider.searchNode')}
        onClick={(e) => {
          e.stopPropagation()
          setIsExpanded(true)
          setTimeout(() => {
            inputRef.current?.focus()
          }, 0)
        }}
      >
        <Search />
      </InputGroupButton>
    )
  }

  return (
    <InputGroup>
      <InputGroupInput
        ref={inputRef}
        aria-label={t('sider.searchNode')}
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
        onClick={(e) => {
          e.stopPropagation()
        }}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          aria-label={t('common.close')}
          onClick={(e) => {
            e.stopPropagation()
            setIsExpanded(false)
            onValueChange?.('')
          }}
        >
          <Search />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}

export default CollapseInput
