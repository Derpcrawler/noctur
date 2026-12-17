// The last delay of each server outlives the core's own history: after a core restart or config
// reload the core reports no history, and the groups the window receives still carry each server's
// last result for a day. Runs the real mihomoGroups against a faked controller answer. The results
// are also kept in a file, read when Noctur starts again; those tests use the real cache module in
// a fresh module state and a temporary folder, with the file writes counted.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const s = vi.hoisted(() => ({ proxies: {} as Record<string, unknown>, writes: [] as string[] }))

vi.mock('fs/promises', async (orig) => {
  const real = await orig<typeof import('fs/promises')>()
  return {
    ...real,
    writeFile: (...args: Parameters<typeof real.writeFile>) => {
      s.writes.push(String(args[0]))
      return real.writeFile(...args)
    }
  }
})

vi.mock('axios', () => ({
  default: {
    create: () => ({
      defaults: { socketPath: '' },
      interceptors: { response: { use: () => {} } },
      get: async (url: string) => {
        if (url === '/proxies') return structuredClone({ proxies: s.proxies })
        throw new Error(`not faked: ${url}`)
      }
    })
  }
}))
vi.mock('../src/main/config', () => ({
  getAppConfig: async () => ({}),
  getControledMihomoConfig: async () => ({ mode: 'rule' })
}))
vi.mock('../src/main/core/factory', () => ({
  getRuntimeConfig: async () => ({ 'proxy-groups': [{ name: 'Proxy' }] })
}))
vi.mock('../src/main/index', () => ({ mainWindow: null }))
vi.mock('../src/main/resolve/tray', () => ({ tray: null }))
vi.mock('../src/main/resolve/floatingWindow', () => ({ floatingWindow: null }))
vi.mock('../src/main/utils/dirs', () => ({ mihomoIpcPath: () => '/nonexistent/api.sock' }))

const { mihomoGroups } = await import('../src/main/core/mihomoApi')

const group = { name: 'Proxy', type: 'Selector', all: ['Amsterdam'], now: 'Amsterdam', history: [] }
const server = (history: { time: string; delay: number }[]): Record<string, unknown> => ({
  Proxy: group,
  Amsterdam: { name: 'Amsterdam', type: 'Vless', history }
})
const amsterdam = async (): Promise<{ history?: { delay: number }[] }> =>
  (await mihomoGroups())[0].all[0] as { history?: { delay: number }[] }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-10T12:00:00Z'))
})
afterEach(() => vi.useRealTimers())

describe('last delay across core restarts', () => {
  it('shows the last result of a server the restarted core has no history for', async () => {
    s.proxies = server([{ time: '2026-11-10T11:59:00Z', delay: 123 }])
    await mihomoGroups()
    s.proxies = server([]) // the core restarted
    expect((await amsterdam()).history?.at(-1)?.delay).toBe(123)
  })

  it('does not show a result older than a day', async () => {
    s.proxies = server([{ time: '2026-11-10T11:59:00Z', delay: 321 }])
    await mihomoGroups()
    vi.setSystemTime(new Date('2026-11-11T12:30:00Z'))
    s.proxies = server([])
    expect((await amsterdam()).history ?? []).toEqual([])
  })
})

describe('saved delays', () => {
  let file = ''
  const freshModule = async (): Promise<typeof import('../src/main/noctur/delay-cache')> => {
    vi.resetModules()
    return import('../src/main/noctur/delay-cache')
  }
  const proxies = (history: { time: string; delay: number }[]) => ({
    Amsterdam: { name: 'Amsterdam', type: 'Vless', history }
  })
  beforeEach(() => {
    file = join(mkdtempSync(join(tmpdir(), 'noctur-delays-')), 'delays.json')
    s.writes = []
  })

  it('shows the last result of a server after Noctur starts again', async () => {
    const before = await freshModule()
    await before.loadDelayCache(file)
    before.applyDelayCache(proxies([{ time: '2026-11-10T11:59:00Z', delay: 123 }]) as never)
    before.saveDelayCacheNow() // quit
    const after = await freshModule()
    await after.loadDelayCache(file)
    const answer = proxies([])
    after.applyDelayCache(answer as never)
    expect(answer.Amsterdam.history.at(-1)?.delay).toBe(123)
  })

  it('starts with an empty cache from a truncated file', async () => {
    writeFileSync(file, '{"version":1,"servers":{"Amsterdam":{"del')
    const after = await freshModule()
    await expect(after.loadDelayCache(file)).resolves.toBeUndefined()
    const answer = proxies([])
    after.applyDelayCache(answer as never)
    expect(answer.Amsterdam.history).toEqual([])
  })

  it('does not bring back a saved result older than a day', async () => {
    const old = { version: 1, servers: { Amsterdam: { delay: 77, time: '2026-11-09T11:00:00Z' } } }
    writeFileSync(file, JSON.stringify(old))
    const after = await freshModule()
    await after.loadDelayCache(file)
    const answer = proxies([])
    after.applyDelayCache(answer as never)
    expect(answer.Amsterdam.history).toEqual([])
  })

  it('writes the file once for a burst of results', async () => {
    vi.useRealTimers() // the file's fake clock fakes Date only
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date('2026-11-10T12:00:00Z'))
    const cache = await freshModule()
    await cache.loadDelayCache(file)
    for (let i = 0; i < 50; i++) cache.rememberDelay(`Server ${i}`, 100 + i)
    cache.rememberGroupDelays(Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`Node ${i}`, i])))
    await vi.advanceTimersByTimeAsync(cache.SAVE_DELAY_MS + 100)
    expect(s.writes.filter((path) => path.startsWith(file))).toHaveLength(1)
  })

  it('writes the file at most once every 10 seconds while results keep coming', async () => {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date('2026-11-10T12:00:00Z'))
    const cache = await freshModule()
    await cache.loadDelayCache(file)
    // One new result every second for 30 seconds, as automatic tests and menus would bring.
    for (let i = 0; i < 30; i++) {
      cache.rememberDelay('Amsterdam', 100 + i)
      await vi.advanceTimersByTimeAsync(1000)
    }
    expect(s.writes.filter((path) => path.startsWith(file)).length).toBeLessThanOrEqual(3)
  })
})

