import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ net: { fetch: vi.fn() } }))
// delays.ts imports the lifecycle store through the renderer's path alias.
vi.mock(
  '@renderer/store/core-lifecycle-store',
  () => import('../src/renderer/src/store/core-lifecycle-store')
)

import { net } from 'electron'
import { addressRules, lookUpAddress } from '../src/main/noctur/address'
import { clampFps } from '../src/renderer/src/noctur/fps'
import { fixedBytes } from '../src/renderer/src/noctur/format'

// Home's address tiles, the fixed-width speed readout, Home's automatic delay test after a core
// restart, and the moving background's frame rate and dot resolution.

describe('addressRules', () => {
  it('sends the proxied lookup through the first group, the one whose route Home shows', () => {
    // The profile lists its fastest-server group before the select group.
    const rules = addressRules([
      { name: 'Auto', type: 'url-test' },
      { name: 'Proxy', type: 'select' }
    ])
    expect(rules).toContain('DOMAIN,api-ipv4.ip.sb,Auto')
    expect(rules).toContain('DOMAIN,ipwho.is,DIRECT')
  })

  it('skips a hidden group, which Home does not list', () => {
    const rules = addressRules([
      { name: 'Fallback', type: 'select', hidden: true },
      { name: 'Proxy', type: 'select' }
    ])
    expect(rules).toContain('DOMAIN,api-ipv4.ip.sb,Proxy')
  })

  it('sends the fallback lookup direct, so Your IP does not show the proxy address', () => {
    expect(addressRules([{ name: 'Proxy', type: 'select' }])).toContain('DOMAIN,ipinfo.io,DIRECT')
  })

  it('writes no rule for a group whose name has a comma, which mihomo would refuse at start', () => {
    const rules = addressRules([{ name: 'Fast, cheap', type: 'select' }])
    expect(rules.every((r) => r.split(',').length === 3)).toBe(true)
  })
})

describe('lookUpAddress', () => {
  afterEach(() => vi.mocked(net.fetch).mockReset())

  it('answers Your IP from the fallback when ipwho.is cannot be reached', async () => {
    // Some networks cut off Cloudflare, where ipwho.is and ipify are, for minutes at a time.
    vi.mocked(net.fetch).mockImplementation(async (url) => {
      if (String(url).includes('ipinfo.io')) {
        return Response.json({
          ip: '203.0.113.24',
          city: 'Moscow',
          country: 'RU',
          org: 'AS25513 PJSC Moscow city telephone network'
        })
      }
      throw new TypeError('net::ERR_CONNECTION_TIMED_OUT')
    })
    expect(await lookUpAddress('direct')).toEqual({
      ip: '203.0.113.24',
      provider: 'PJSC Moscow city telephone network',
      city: 'Moscow',
      country: 'Russia',
      flag: '🇷🇺'
    })
  })
})

describe('fixedBytes', () => {
  it('keeps its width for values that round up to the next width', () => {
    // 9.999 rounds to 10.00 and 99.95 to 100.0 with the format of the smaller values.
    const width = fixedBytes(0, true).length
    for (const v of [9.999, 99.95, 99.99, 1024 * 9.999, 1024 * 99.99]) {
      expect(fixedBytes(v, true)).toHaveLength(width)
    }
  })
})

describe('clampFps', () => {
  it('keeps a custom rate the timer can use', () => {
    // 0 or text in the custom field would make setInterval fire as fast as it can.
    expect(clampFps(0)).toBe(1)
    expect(clampFps(Number.NaN)).toBe(24)
    expect(clampFps(500)).toBe(120)
    expect(clampFps(29.6)).toBe(30)
  })
})

describe('refreshAddress', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the last address when a later lookup fails', async () => {
    let direct = 0
    const invoke = vi.fn(async (_ch: string, kind: string) => {
      if (kind !== 'direct') throw new Error('no IPv6')
      direct += 1
      if (direct > 1) throw new Error('offline')
      return { ip: '203.0.113.24' }
    })
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke } } })
    const { refreshAddress, useAddresses } = await import('../src/renderer/src/noctur/addresses')
    await refreshAddress('direct')
    await refreshAddress('direct', '', true)
    expect(useAddresses.getState().direct?.info.ip).toBe('203.0.113.24')
    expect(useAddresses.getState().failed.direct).toBe(true)
  })

  it('shows the IPv4 address on a network without IPv6, without calling the lookup failed', async () => {
    vi.resetModules()
    const invoke = vi.fn(async (_ch: string, kind: string) => {
      if (kind === 'direct6') throw new Error('no route to host')
      return { ip: '198.51.100.20' }
    })
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke } } })
    const { refreshAddress, useAddresses } = await import('../src/renderer/src/noctur/addresses')
    await refreshAddress('direct', '', true)
    expect(useAddresses.getState().direct?.info).toEqual({ ip: '198.51.100.20', ipv6: undefined })
    expect(useAddresses.getState().failed.direct).toBe(false)
  })

  it('asks for a missing IPv6 line again at the next check, not only after ten minutes', async () => {
    // The first IPv6 try fails while the route comes up.
    vi.resetModules()
    let v6 = 0
    const invoke = vi.fn(async (_ch: string, kind: string) => {
      if (kind === 'proxied6') {
        v6 += 1
        if (v6 === 1) throw new Error('route not ready')
        return '2001:db8::7'
      }
      return { ip: '198.51.100.7' }
    })
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke } } })
    const { refreshAddress, useAddresses } = await import('../src/renderer/src/noctur/addresses')
    await refreshAddress('proxied', 'Amsterdam')
    expect(useAddresses.getState().proxied.Amsterdam?.info.ipv6).toBeUndefined()
    await refreshAddress('proxied', 'Amsterdam')
    expect(useAddresses.getState().proxied.Amsterdam?.info.ipv6).toBe('2001:db8::7')
  })

  it('stops asking for an IPv6 line that does not come, until the address is looked up again', async () => {
    // A route without IPv6, with Home open: a check every minute.
    vi.resetModules()
    let v6 = 0
    const invoke = vi.fn(async (channel: string, kind: string) => {
      if (channel !== 'nocturAddress') return undefined
      if (kind === 'proxied6') {
        v6 += 1
        throw new Error('no IPv6')
      }
      return { ip: '198.51.100.7' }
    })
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke } } })
    const { refreshAddress } = await import('../src/renderer/src/noctur/addresses')
    for (let minute = 0; minute < 6; minute++) await refreshAddress('proxied', 'Amsterdam')
    // Once with the address and once more at the next check.
    expect(v6).toBe(2)
  })

  it('keeps an answer only for the server still asked for, and then asks for that one', async () => {
    // The user switches from Server A to Server B while A's lookup runs; B's request comes during it.
    vi.resetModules()
    let release: (v: unknown) => void = () => {}
    let proxied = 0
    const invoke = vi.fn(async (_ch: string, kind: string) => {
      if (kind !== 'proxied') throw new Error('no IPv6')
      proxied += 1
      if (proxied === 1) return new Promise((r) => (release = r))
      return { ip: '198.51.100.2' }
    })
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke } } })
    const { refreshAddress, useAddresses } = await import('../src/renderer/src/noctur/addresses')
    const first = refreshAddress('proxied', 'Server A')
    await refreshAddress('proxied', 'Server B')
    release({ ip: '198.51.100.1' })
    await first
    const { proxied: entries } = useAddresses.getState()
    expect(entries['Server A']).toBeUndefined()
    expect(entries['Server B']?.info.ip).toBe('198.51.100.2')
  })
})

// Lightweight mode closes the window after a few minutes. Address results held only in the window's
// own memory would leave a window opened again with an empty Proxy IP tile until the lookups answer.
describe('Proxy IP kept past the window', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows the address and its IPv6 line in a window opened again, before any lookup', async () => {
    vi.resetModules()
    const main = await import('../src/main/noctur/address-cache')
    const lookups: string[] = []
    const invoke = vi.fn(async (channel: string, ...args: unknown[]) => {
      if (channel === 'nocturAddressCached') return main.cachedAddresses()
      if (channel === 'nocturAddressRemember') return main.rememberAddress(args[0], args[1])
      lookups.push(String(args[0]))
      return args[0] === 'proxied6' ? '2001:db8::7' : { ip: '198.51.100.7', city: 'Amsterdam' }
    })
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke } } })
    const first = await import('../src/renderer/src/noctur/addresses')
    await first.refreshAddress('proxied', 'Amsterdam')

    // The window is closed and opened again: the page's own memory starts empty.
    vi.resetModules()
    lookups.length = 0
    const second = await import('../src/renderer/src/noctur/addresses')
    await vi.waitFor(() => expect(second.useAddresses.getState().proxied.Amsterdam).toBeDefined())
    expect(second.useAddresses.getState().proxied.Amsterdam.info).toMatchObject({
      ip: '198.51.100.7',
      ipv6: '2001:db8::7',
      city: 'Amsterdam'
    })
    expect(lookups).toEqual([])
  })

  it('does not bring back an address older than a day', async () => {
    vi.resetModules()
    const main = await import('../src/main/noctur/address-cache')
    const now = Date.now()
    main.rememberAddress('Old', { info: { ip: '198.51.100.1' }, at: now - 25 * 3600_000 })
    main.rememberAddress('Recent', { info: { ip: '198.51.100.2' }, at: now - 3600_000 })
    expect(Object.keys(main.cachedAddresses(now))).toEqual(['Recent'])
  })
})

// Proxy IP results kept only in the main process's memory would leave the tile empty after Noctur
// itself starts again, until the lookups answer.
describe('Proxy IP kept past a restart of Noctur', () => {
  it('has the address after Noctur starts again, and starts empty from an unreadable file', async () => {
    const { mkdtempSync, rmSync, writeFileSync } = await import('fs')
    const { join } = await import('path')
    const { tmpdir } = await import('os')
    const dir = mkdtempSync(join(tmpdir(), 'noctur-addresses-'))
    const file = join(dir, 'addresses.json')

    vi.resetModules()
    const before = await import('../src/main/noctur/address-cache')
    await before.loadAddressCache(file)
    before.rememberAddress('Amsterdam', {
      info: { ip: '198.51.100.7', ipv6: '2001:db8::7' },
      at: Date.now()
    })
    ;(await import('../src/main/noctur/saved-file')).saveKeptFilesNow() // quit

    vi.resetModules()
    const after = await import('../src/main/noctur/address-cache')
    await after.loadAddressCache(file)
    expect(after.cachedAddresses().Amsterdam?.info).toMatchObject({
      ip: '198.51.100.7',
      ipv6: '2001:db8::7'
    })

    writeFileSync(file, '{"version":1,"servers":{"Amsterdam":{"info":{"ip":"198.5')
    vi.resetModules()
    const broken = await import('../src/main/noctur/address-cache')
    await expect(broken.loadAddressCache(file)).resolves.toBeUndefined()
    expect(broken.cachedAddresses()).toEqual({})
    rmSync(dir, { recursive: true, force: true })
  })
})

// The proxied IPv6 line is asked for with the address, not after it has answered, which would show it
// a whole request later than the address.
describe('the proxied IPv6 line', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('is asked for while the address lookup is still under way', async () => {
    vi.resetModules()
    let release: (v: unknown) => void = () => {}
    const asked: string[] = []
    const invoke = vi.fn(async (channel: string, kind: string) => {
      if (channel !== 'nocturAddress') return undefined
      asked.push(kind)
      if (kind === 'proxied') return new Promise((r) => (release = r))
      return '2001:db8::7'
    })
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke } } })
    const { refreshAddress, useAddresses } = await import('../src/renderer/src/noctur/addresses')
    const lookup = refreshAddress('proxied', 'Amsterdam')
    await vi.waitFor(() => expect(asked).toContain('proxied'))
    expect(asked).toContain('proxied6')
    release({ ip: '198.51.100.7' })
    await lookup
    expect(useAddresses.getState().proxied.Amsterdam.info).toMatchObject({
      ip: '198.51.100.7',
      ipv6: '2001:db8::7'
    })
  })
})

describe('automatic delay test after a core restart', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('waits for the new run in a window that loaded after the core started', async () => {
    // Lightweight mode made this window while core run 1 was up; the core then restarts as run 2.
    vi.resetModules()
    const listeners = new Map<string, (e: unknown, ...a: unknown[]) => void>()
    const ipcRenderer = {
      on: (ch: string, fn: (e: unknown, ...a: unknown[]) => void) => listeners.set(ch, fn),
      removeListener: () => {},
      invoke: async (ch: string) => (ch === 'coreRun' ? 1 : undefined)
    }
    vi.stubGlobal('window', { electron: { ipcRenderer } })
    const { attachCoreLifecycleStore } =
      await import('../src/renderer/src/store/core-lifecycle-store')
    const { useAutoTestReady } = await import('../src/renderer/src/noctur/delays')
    attachCoreLifecycleStore()
    await new Promise((r) => setTimeout(r, 0))
    listeners.get('core-started')?.(null, 2)
    expect(useAutoTestReady.getState().ready).toBe(false)
    listeners.get('groupsUpdated')?.(null)
    expect(useAutoTestReady.getState().ready).toBe(true)
  })
})

// A lookup can name a town with its district, "Newcastle upon Tyne (Jesmond)", which is too long for
// the Proxy IP tile to show the country and the flag after it.
describe('placeOf', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('drops the district in parentheses and keeps the country and flag apart from the city', async () => {
    vi.resetModules()
    vi.stubGlobal('window', { electron: { ipcRenderer: { invoke: vi.fn(async () => undefined) } } })
    const { placeOf } = await import('../src/renderer/src/noctur/addresses')
    const info = {
      ip: '198.51.100.7',
      city: 'Newcastle upon Tyne (Jesmond)',
      country: 'United Kingdom',
      flag: '🇬🇧'
    }
    expect(placeOf(info)).toEqual(['Newcastle upon Tyne', ', United Kingdom 🇬🇧'])
  })
})
