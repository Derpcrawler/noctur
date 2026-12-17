import React, { useId } from 'react'
import { Switch } from '@renderer/components/ui/switch'

interface Props {
  title: React.ReactNode
  actions?: React.ReactNode
  children?: React.ReactNode
  // Kept for upstream callers. Rows are separated by hairlines in CSS.
  divider?: boolean
}

type Labelled = React.ReactElement<{ 'aria-label'?: string; 'aria-labelledby'?: string }>

const SettingItem: React.FC<Props> = (props) => {
  const { title, actions, children } = props
  // Noctur: a switch in the row is named by the row's title, so a screen reader says what it turns
  // on; a switch that has its own name keeps it.
  const titleId = useId()
  const named = React.Children.map(children, (child) => {
    if (!React.isValidElement(child) || child.type !== Switch) return child
    const { props: p } = child as Labelled
    if (p['aria-label'] || p['aria-labelledby']) return child
    return React.cloneElement(child as Labelled, { 'aria-labelledby': titleId })
  })

  return (
    <div className="noctur-row">
      <div className="noctur-row-label">
        <h4 id={titleId}>{title}</h4>
        {actions && <div className="noctur-row-acts">{actions}</div>}
      </div>
      {named}
    </div>
  )
}

export default SettingItem
