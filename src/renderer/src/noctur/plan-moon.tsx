import React from 'react'
import { useTheme } from 'next-themes'
import blue from '@renderer/assets/moon/blue.png'
import day from '@renderer/assets/moon/day.png'

// The logo of a plan whose provider sends none, on Home and in Profiles: the moon alone. The sun
// at its edge belongs to the app's mark (eclipse.tsx).
const PlanMoon: React.FC = () => {
  const { resolvedTheme } = useTheme()
  return <img src={resolvedTheme === 'light' ? day : blue} alt="" />
}

export default PlanMoon
