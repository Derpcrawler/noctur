// Connect, Disconnect and method changes from Home, the menu bar and Settings share one queue
// (src/main/noctur/connection.ts). Runs the real module with the config, core reload and system
// proxy calls recorded in memory; nothing reaches the OS. The generated config depends on whether the
// TUN is on (on macOS its DNS servers), so every TUN change ends with the core reloading it. The time
// the connection came up is kept here for Home's timer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Op = Record<string, unknown> | string

const s = vi.hoisted(() => ({
  app: {} as Record<string, unknown>,
  core: {} as Record<string, unknown>,
  ops: [] as (Record<string, unknown> | string)[],
  tunFails: false,
  holdCorePatch: null as null | { entered: () => void; gate: Promise<void> },
  holdProxyOn: null as null | { entered: () => void; gate: Promise<void>; fail?: boolean }
}))

const merge = (dst: Record<string, unknown>, patch: Record<string, unknown>): void => {
  for (const [k, v] of Object.entries(patch)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      dst[k] = dst[k] ?? {}
      merge(dst[k] as Record<string, unknown>, v as Record<string, unknown>)
    } else dst[k] = v
  }
}

vi.mock('../src/main/config', () => ({
  getAppConfig: async () => structuredClone(s.app),
  getControledMihomoConfig: async () => structuredClone(s.core),
  patchAppConfig: async (p: Record<string, unknown>) => {
    merge(s.app, p)
    s.ops.push({ app: p })
  },
  patchControledMihomoConfig: async (p: Record<string, unknown>) => {
    merge(s.core, p)
    s.ops.push({ core: p })
    const hold = s.holdCorePatch
    if (hold) {
      s.holdCorePatch = null
      hold.entered()
      await hold.gate
    }
  }
}))
vi.mock('../src/main/core/mihomoApi', () => ({
  mihomoHotReloadConfig: async () => {
    s.ops.push('reload')
    // What noctur/tun-check.ts does when the core cannot start the TUN.
    if (s.tunFails && (s.core.tun as { enable?: boolean })?.enable) s.core.tun = { enable: false }
  }
}))
vi.mock('../src/main/sys/sysproxy', () => ({
  triggerSysProxy: async (enable: boolean) => {
    const hold = s.holdProxyOn
    if (enable && hold) {
      s.holdProxyOn = null
      hold.entered()
      await hold.gate
      if (hold.fail) throw new Error('proxy failed')
    }
    s.ops.push({ osProxy: enable })
  }
}))
vi.mock('../src/main/index', () => ({ mainWindow: null }))
vi.mock('../src/main/resolve/floatingWindow', () => ({ floatingWindow: null }))
vi.mock('../src/main/utils/i18n', () => ({ t: (k: string) => k }))

import { changeConnectionMethod, setConnected, setMethodEnabled } from '../src/main/noctur/connection'
import { connectedSince } from '../src/main/noctur/connected-since'

function hold(): { entered: Promise<void>; release: () => void; spec: { entered: () => void; gate: Promise<void> } } {
  let entered!: () => void
  let release!: () => void
  const enteredP = new Promise<void>((r) => (entered = r))
  const gate = new Promise<void>((r) => (release = r))
  return { entered: enteredP, release, spec: { entered, gate } }
}

// Where the TUN was switched on or off, and where the core reloaded its config.
const tunPatch = (): number =>
  s.ops.findIndex((o: Op) => typeof o === 'object' && (o.core as { tun?: unknown })?.tun !== undefined)
const reloads = (): number[] => s.ops.flatMap((o, i) => (o === 'reload' ? [i] : []))

// Anything turned on after the given point: the system proxy or TUN.
const turnedOnAfter = (index: number): boolean =>
  s.ops.slice(index).some(
    (o: Op) =>
      typeof o === 'object' &&
      (o.osProxy === true || (o.core as { tun?: { enable?: boolean } })?.tun?.enable === true)
  )

beforeEach(() => {
  s.app = { mainSwitchMode: 'tun', proxyMode: false, sysProxy: { enable: true, mode: 'manual' } }
  s.core = { tun: { enable: true }, dns: { enable: true }, 'mixed-port': 7897 }
  s.ops = []
  s.tunFails = false
  s.holdCorePatch = null
  s.holdProxyOn = null
})

describe('connection queue', () => {
  it('System Proxy comes back when the core cannot start the TUN it is changed to', async () => {
    s.app = { mainSwitchMode: 'sysproxy', proxyMode: true, sysProxy: { enable: true, mode: 'manual' } }
    s.core = { tun: { enable: false }, 'mixed-port': 7897 }
    s.tunFails = true
    await changeConnectionMethod('tun')
    expect(s.app.proxyMode).toBe(true)
    expect(s.app.mainSwitchMode).toBe('sysproxy')
  })

  it('a Disconnect during a method change leaves the connection off', async () => {
    const h = hold()
    s.holdCorePatch = h.spec // the change's first step, turning TUN off, waits (DNS restore)
    const change = changeConnectionMethod('sysproxy')
    await h.entered
    const disconnect = setConnected(false)
    const opsAtDisconnect = s.ops.length
    h.release()
    await change
    await disconnect
    expect(turnedOnAfter(opsAtDisconnect)).toBe(false)
    expect(s.app.proxyMode).toBe(false)
    expect((s.core.tun as { enable: boolean }).enable).toBe(false)
    expect(s.app.mainSwitchMode).toBe('sysproxy')
  })

  it('a failed new method does not bring the old one back after a Disconnect', async () => {
    const h = hold()
    s.holdProxyOn = { ...h.spec, fail: true }
    const change = changeConnectionMethod('sysproxy')
    await h.entered
    const disconnect = setConnected(false)
    const opsAtDisconnect = s.ops.length
    h.release()
    await expect(change).rejects.toThrow('proxy failed')
    await disconnect
    expect(turnedOnAfter(opsAtDisconnect)).toBe(false)
    expect((s.core.tun as { enable: boolean }).enable).toBe(false)
    expect(s.app.proxyMode).toBe(false)
  })

  it('refuses to switch a working TUN connection to System Proxy without a mixed port', async () => {
    s.core['mixed-port'] = 0
    await expect(changeConnectionMethod('sysproxy')).rejects.toThrow('tray.proxyNeedsPort')
    expect((s.core.tun as { enable: boolean }).enable).toBe(true)
    expect(s.app.mainSwitchMode).toBe('tun')
    expect(s.ops).toEqual([])
  })

  it('reloads the config once, after the TUN is on, when a connection moves from System Proxy to TUN', async () => {
    s.app = { mainSwitchMode: 'sysproxy', proxyMode: true, sysProxy: { enable: true, mode: 'manual' } }
    s.core = { tun: { enable: false }, 'mixed-port': 7897 }
    await changeConnectionMethod('tun')
    expect((s.core.tun as { enable: boolean }).enable).toBe(true)
    expect(reloads()).toHaveLength(1)
    expect(reloads()[0]).toBeGreaterThan(tunPatch())
  })

  it('reloads the config after the TUN switch in Settings, on and off', async () => {
    s.core = { tun: { enable: false }, 'mixed-port': 7897 }
    await setMethodEnabled('tun', true)
    expect(reloads()).toHaveLength(1)
    expect(reloads()[0]).toBeGreaterThan(tunPatch())
    s.ops = []
    await setMethodEnabled('tun', false)
    expect(reloads()).toHaveLength(1)
    expect(reloads()[0]).toBeGreaterThan(tunPatch())
  })
})

describe('connected time', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    s.core = { tun: { enable: false }, 'mixed-port': 7897 }
    await setConnected(false)
  })
  afterEach(() => vi.useRealTimers())

  it('starts again at each new connection', async () => {
    vi.setSystemTime(1_000)
    await setConnected(true)
    expect(connectedSince()).toBe(1_000)
    vi.setSystemTime(2_000)
    await setConnected(false)
    expect(connectedSince()).toBeNull()
    vi.setSystemTime(3_000)
    await setConnected(true)
    expect(connectedSince()).toBe(3_000)
  })

  it('keeps its start through a change of method while connected', async () => {
    vi.setSystemTime(1_000)
    await setConnected(true)
    vi.setSystemTime(2_000)
    await changeConnectionMethod('sysproxy')
    expect(s.app.proxyMode).toBe(true)
    expect(connectedSince()).toBe(1_000)
  })
})
