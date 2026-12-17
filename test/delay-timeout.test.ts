// The time limit the app sends with a delay test stays below what the app's own HTTP client waits
// for the core's answer, whatever the setting says. Runs the real mihomoProxyDelay and
// mihomoGroupDelay against a faked controller that records the requests.
import { describe, expect, it, vi } from 'vitest'

const s = vi.hoisted(() => ({ requests: [] as { url: string; timeout: number }[], clientWait: 0 }))

vi.mock('axios', () => ({
  default: {
    create: (options: { timeout: number }) => {
      s.clientWait = options.timeout
      return {
        defaults: { socketPath: '' },
        interceptors: { response: { use: () => {} } },
        get: async (url: string, config: { params: { timeout: number } }) => {
          s.requests.push({ url, timeout: config.params.timeout })
          return url.includes('/group/') ? {} : { delay: 10 }
        }
      }
    }
  }
}))
vi.mock('../src/main/config', () => ({
  getAppConfig: async () => ({ delayTestTimeout: 20000 }),
  getControledMihomoConfig: async () => ({ mode: 'rule' })
}))
vi.mock('../src/main/core/factory', () => ({ getRuntimeConfig: async () => ({}) }))
vi.mock('../src/main/index', () => ({ mainWindow: null }))
vi.mock('../src/main/resolve/tray', () => ({ tray: null }))
vi.mock('../src/main/resolve/floatingWindow', () => ({ floatingWindow: null }))
vi.mock('../src/main/utils/dirs', () => ({ mihomoIpcPath: () => '/nonexistent/api.sock' }))
vi.mock('../src/main/noctur/delay-cache', () => ({
  applyDelayCache: () => {},
  rememberDelay: () => {},
  rememberGroupDelays: () => {}
}))

const { mihomoGroupDelay, mihomoProxyDelay } = await import('../src/main/core/mihomoApi')

describe('delay test time limit', () => {
  it('sends a limit shorter than the client waits when the setting is longer', async () => {
    await mihomoProxyDelay('Amsterdam')
    await mihomoGroupDelay('Proxy')
    expect(s.requests).toHaveLength(2)
    for (const r of s.requests) expect(r.timeout).toBeLessThan(s.clientWait)
  })
})
