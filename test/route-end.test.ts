import { describe, expect, it } from 'vitest'
import { memberEndsDirect, routeEnd } from '../src/main/noctur/route-end'

// The group list the pages get names a member group's own members only by name. The main process
// resolves the server such a group ends on, so the pages can show its delay and type.

type Proxy = ControllerProxiesDetail | ControllerGroupDetail
const server = (name: string): Proxy => ({ name, type: 'Vless', history: [] }) as unknown as Proxy
const group = (name: string, now: string, all: string[]): ControllerGroupDetail =>
  ({ name, type: 'Selector', now, all, history: [] }) as unknown as ControllerGroupDetail

describe('routeEnd', () => {
  it('follows nested groups to the server, and gives nothing for a circle or an unknown name', () => {
    const table: Record<string, Proxy> = {
      Outer: group('Outer', 'Inner', ['Inner']),
      Inner: group('Inner', 'Amsterdam', ['Amsterdam']),
      Amsterdam: server('Amsterdam'),
      A: group('A', 'B', ['B']),
      B: group('B', 'A', ['A']),
      Lost: group('Lost', 'Gone', ['Gone'])
    }
    const find = (name: string): Proxy | undefined => table[name]
    expect(routeEnd(table.Outer as ControllerGroupDetail, find)?.name).toBe('Amsterdam')
    expect(routeEnd(table.A as ControllerGroupDetail, find)).toBeUndefined()
    expect(routeEnd(table.Lost as ControllerGroupDetail, find)).toBeUndefined()
  })
})

// The menu bar menu shows each group's selection with its delay. A selection that is a hidden group
// set to the direct connection would show that group's own test result, a number that says nothing
// about a proxy.
describe('memberEndsDirect', () => {
  it('is true for the direct connection and for a group that ends on it, false otherwise', () => {
    const direct = { name: 'DIRECT', type: 'Direct', history: [] } as unknown as Proxy
    const noVpn = { ...group('No VPN', 'DIRECT', ['DIRECT']), routeEnd: direct } as unknown as Proxy
    const fastest = {
      ...group('Fastest', 'Amsterdam', ['Amsterdam']),
      routeEnd: server('Amsterdam')
    } as unknown as Proxy
    expect(memberEndsDirect(direct)).toBe(true)
    expect(memberEndsDirect(noVpn)).toBe(true)
    expect(memberEndsDirect(fastest)).toBe(false)
    expect(memberEndsDirect(server('Amsterdam'))).toBe(false)
  })
})

