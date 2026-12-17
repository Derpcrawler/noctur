import { describe, expect, it } from 'vitest'
import { memberDelay } from '../src/shared/member-delay'

// The menu bar menu and Proxy Groups show a delay for each member of a group. A member that is a
// group has its own result only after a test of it by name, and the core drops it on every reload.

const at = (time: string, delay: number) => [{ time, delay }]

describe('memberDelay', () => {
  it('shows the server the group ends on when the group has no result of its own', () => {
    const afterReload = { history: [], routeEnd: { history: at('2026-01-01T10:00:00Z', 52) } }
    expect(memberDelay(afterReload)).toBe(52)
    expect(memberDelay({ history: [] })).toBe(-1)
  })

  it('shows the newer of the group\'s own result and its server\'s', () => {
    const ownNewer = {
      history: at('2026-01-01T10:05:00Z', 61),
      routeEnd: { history: at('2026-01-01T10:00:00Z', 52) }
    }
    const serverNewer = {
      history: at('2026-01-01T10:00:00Z', 61),
      routeEnd: { history: at('2026-01-01T10:05:00Z', 52) }
    }
    expect(memberDelay(ownNewer)).toBe(61)
    expect(memberDelay(serverNewer)).toBe(52)
    expect(memberDelay({ history: at('2026-01-01T10:00:00Z', 40) })).toBe(40)
  })
})
