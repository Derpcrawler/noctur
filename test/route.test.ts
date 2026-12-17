import { describe, expect, it } from 'vitest'
import { endsDirect, routeOf } from '../src/renderer/src/noctur/route'

// Home's route line: from the main group down to the server in use.

const node = (name: string, type: string, delay: number) => ({ name, type, history: [{ delay }] })
const group = (
  name: string,
  type: string,
  now: string,
  all: (ReturnType<typeof node> | ReturnType<typeof nested>)[]
) => ({
  name,
  type,
  now,
  all
})
// A group as it appears inside another group's member list: its members are names only.
const nested = (name: string, type: string, now: string, all: string[]) => ({
  name,
  type,
  now,
  all,
  history: []
})

describe('routeOf', () => {
  it('follows a group that selects another group down to that group’s server', () => {
    const auto = group('Auto', 'URLTest', 'Amsterdam', [
      node('Amsterdam', 'Hysteria2', 35),
      node('Frankfurt', 'Vless', 41)
    ])
    const proxy = group('Proxy', 'Selector', 'Auto', [
      nested('Auto', 'URLTest', 'Amsterdam', ['Amsterdam']),
      node('Frankfurt', 'Vless', 41)
    ])
    const r = routeOf([proxy, auto], proxy)
    expect(r.selection).toBe('Auto')
    expect(r.server).toEqual({ name: 'Amsterdam', type: 'Hysteria2', delay: 35 })
  })

  it('follows a hidden group, which is not in the list, to its server', () => {
    // Hidden groups are left out of the list Home gets.
    const proxy = group('Proxy', 'Selector', 'Fastest', [
      nested('Fastest', 'URLTest', 'Amsterdam', ['Amsterdam', 'Frankfurt']),
      node('Amsterdam', 'Vless', 54),
      node('Frankfurt', 'Vless', 61)
    ])
    const r = routeOf([proxy], proxy)
    expect(r.server).toEqual({ name: 'Amsterdam', type: 'Vless', delay: 54 })
    expect(r.selection).toBe('Fastest')
  })

  it('stops when groups select each other in a circle', () => {
    const a = group('A', 'Selector', 'B', [node('B', 'Selector', -1)])
    const b = group('B', 'Selector', 'A', [node('A', 'Selector', -1)])
    expect(routeOf([a, b], a).server.name).toBe('A')
  })
})

// A group for traffic that should not use a proxy ends on the core's direct connection. The core's
// test of it is a timeout wherever the test address is blocked, so Home must not show it as a delay.
// A hidden fastest-server group picks a server that no visible group lists. The pages get the hidden
// group only as a member, with its own members as names, so that server has an entry nowhere, and
// the group would show no delay although the core has tested the server. The main process gives the
// member the server's entry.
describe('routeOf with a server listed only inside a hidden group', () => {
  it('ends on the server the main process resolved, with its delay and type', () => {
    const fastest = {
      ...nested('Fastest AI', 'URLTest', 'Oracle AI', ['Oracle AI', 'Oracle AI 2']),
      routeEnd: node('Oracle AI', 'Vless', 58)
    }
    const ai = group('AI', 'Selector', 'Fastest AI', [fastest, node('Amsterdam', 'Hysteria2', 35)])
    expect(routeOf([ai], ai).server).toEqual({ name: 'Oracle AI', type: 'Vless', delay: 58 })
  })

  it('ends on that server when the selection is a group nested inside the hidden group', () => {
    const outer = {
      ...nested('Outer', 'Selector', 'Inner', ['Inner']),
      routeEnd: node('Oracle AI', 'Vless', 58)
    }
    const ai = group('AI', 'Selector', 'Outer', [outer])
    expect(routeOf([ai], ai).server).toEqual({ name: 'Oracle AI', type: 'Vless', delay: 58 })
  })
})

describe('endsDirect', () => {
  const direct = node('DIRECT', 'Direct', 0)
  const noVpn = group('No VPN', 'Selector', 'DIRECT', [direct, node('Amsterdam', 'Hysteria2', 35)])
  const apple = group('Apple', 'Selector', 'No VPN', [
    nested('No VPN', 'Selector', 'DIRECT', ['DIRECT', 'Amsterdam']),
    node('Amsterdam', 'Hysteria2', 35)
  ])

  it('is true for a group whose selection is a group set to the direct connection', () => {
    expect(endsDirect([apple, noVpn], 'Apple')).toBe(true)
    expect(endsDirect([apple, noVpn], 'DIRECT')).toBe(true)
  })

  // The group for direct traffic can be hidden. Home then gets it only as a member of the groups
  // that select it, with its own members as names, so the direct connection has no entry anywhere.
  it('is true when the direct connection is listed only inside a hidden group', () => {
    const hiddenNoVpn = nested('No VPN', 'Selector', 'DIRECT', ['DIRECT'])
    const games = group('Games', 'Selector', 'No VPN', [hiddenNoVpn, node('Amsterdam', 'Hysteria2', 35)])
    expect(endsDirect([games], 'Games')).toBe(true)
    expect(endsDirect([games], 'No VPN')).toBe(true)
    expect(routeOf([games], games).server.type).toBe('Direct')
  })

  it('is false for a server and for a group set to a server', () => {
    const proxied = group('Netflix', 'Selector', 'Amsterdam', [direct, node('Amsterdam', 'Hysteria2', 35)])
    expect(endsDirect([proxied], 'Amsterdam')).toBe(false)
    expect(endsDirect([proxied], 'Netflix')).toBe(false)
  })
})

