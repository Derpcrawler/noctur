// Home's group menu tests each server by itself and shows each result as it arrives. Runs the
// window's delay memory (noctur/delays.ts) and the shared per-server test (noctur/server-test.ts)
// with the IPC call to the core faked and a fake clock.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const s = vi.hoisted(() => {
  const state = {
    // Answers by server name: after how many ms, with which delay; no entry never answers.
    answers: {} as Record<string, { after: number; delay: number }>,
    inFlight: 0,
    maxInFlight: 0,
    calls: [] as string[]
  }
  ;(globalThis as unknown as { window: unknown }).window = {
    electron: { ipcRenderer: { on: () => {}, invoke: async () => undefined } }
  }
  return state
})

vi.mock('@renderer/utils/ipc', () => ({
  mihomoProxyDelay: (name: string) => {
    s.calls.push(name)
    s.inFlight++
    s.maxInFlight = Math.max(s.maxInFlight, s.inFlight)
    const answer = s.answers[name]
    if (!answer) return new Promise(() => {})
    return new Promise((done) =>
      setTimeout(() => {
        s.inFlight--
        done({ delay: answer.delay })
      }, answer.after)
    )
  }
}))

const { shownDelay, testLive, useDelayMemory, WAIT_MARGIN_MS } = await import(
  '../src/renderer/src/noctur/delays'
)
const { testEach } = await import('../src/renderer/src/noctur/server-test')

const server = (name: string, delay = 100, time = '2026-11-10T11:00:00Z') =>
  ({ name, type: 'Vless', history: [{ time, delay }] }) as unknown as ControllerProxiesDetail
const shown = (p: ControllerProxiesDetail): number => {
  const { delays, fresh } = useDelayMemory.getState()
  return shownDelay(p.name, p.history, delays, fresh)
}
const waiting = (name: string): boolean => useDelayMemory.getState().waiting[name] !== undefined

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-11-10T12:00:00Z'))
  s.answers = {}
  s.inFlight = 0
  s.maxInFlight = 0
  s.calls = []
  useDelayMemory.setState({ delays: {}, fresh: {}, waiting: {} })
})
afterEach(() => vi.useRealTimers())

describe('live delays in a group menu', () => {
  it("shows a server's new value as soon as its own answer arrives", async () => {
    const fast = server('Amsterdam')
    const slow = server('New York')
    s.answers = { Amsterdam: { after: 200, delay: 41 }, 'New York': { after: 3000, delay: 118 } }
    void testLive([fast, slow], {})
    await vi.advanceTimersByTimeAsync(250)
    expect(shown(fast)).toBe(41)
    expect(waiting('Amsterdam')).toBe(false)
    expect(waiting('New York')).toBe(true)
  })

  it('stops waiting at the time limit when no answer comes, without inventing a timeout', async () => {
    const lost = server('Frankfurt', 90)
    void testLive([lost], { timeout: 2000 })
    await vi.advanceTimersByTimeAsync(2000 + WAIT_MARGIN_MS - 10)
    expect(waiting('Frankfurt')).toBe(true)
    await vi.advanceTimersByTimeAsync(20)
    expect(waiting('Frankfurt')).toBe(false)
    expect(shown(lost)).toBe(90)
  })

  it("shows the core's newer result over the menu's older one", async () => {
    s.answers = { Amsterdam: { after: 100, delay: 41 } }
    const done = testLive([server('Amsterdam')], {})
    await vi.advanceTimersByTimeAsync(200)
    await done
    expect(shown(server('Amsterdam'))).toBe(41)
    // The core tested the server again later (its own interval test).
    const later = new Date(Date.now() + 5000).toISOString()
    expect(shown(server('Amsterdam', 77, later))).toBe(77)
  })

  it('keeps to the concurrency setting', async () => {
    const many = Array.from({ length: 120 }, (_, i) => server(`Server ${i}`))
    for (const p of many) s.answers[p.name] = { after: 100, delay: 50 }
    const done = testEach(many, undefined, 50, () => {})
    await vi.advanceTimersByTimeAsync(1000)
    await done
    expect(s.calls).toHaveLength(120)
    expect(s.maxInFlight).toBe(50)
  })
})
