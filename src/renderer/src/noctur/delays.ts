import { create } from 'zustand'
import { useCoreLifecycleStore } from '@renderer/store/core-lifecycle-store'
import { testEach } from './server-test'
import { delayTestTimeout } from '../../../shared/delay-timeout'

// Noctur: the delays Home shows.
//
// `delays` is the last delay of each server on Home. It is filled from the core's delay history and
// from Test All results, so a row keeps its number when a later groups refresh has no history for
// that server. It is cleared on a new core run; the groups the window then receives already carry
// the last result of each server from the main process's cache (main/noctur/delay-cache.ts), which
// outlives core restarts and the window, so rows keep their numbers.
//
// `fresh` holds the results of the tests Home runs one server at a time (a group's menu), with the
// time each arrived, so a row shows its new value as soon as its own answer comes, before the groups
// are fetched again. A later result from the core (a newer history entry) wins over it.
//
// `waiting` marks the servers whose test is under way. The marks live here, outside any component,
// so a menu closed during a test leaves nothing to update, and results that arrive later still land.

interface Fresh {
  delay: number
  at: number
}

interface DelayMemory {
  delays: Record<string, number>
  fresh: Record<string, Fresh>
  // The number of the test that marked the server, so only that test clears the mark.
  waiting: Record<string, number>
  merge: (found: Record<string, number>) => void
}

export const useDelayMemory = create<DelayMemory>((set) => ({
  delays: {},
  fresh: {},
  waiting: {},
  merge: (found) =>
    set((s) => {
      const changed = Object.keys(found).some((k) => s.delays[k] !== found[k])
      return changed ? { delays: { ...s.delays, ...found } } : s
    })
}))

// Home tests every group once per core run, the first time it shows them while connected, so
// delays show without running Test All. A new core run starts over. After a restart this window saw,
// the test waits until the new run's providers have started (the main process then sends
// groupsUpdated), so their servers are tested too; the first run a window sees tests at once, since
// that message may have come before the window listened. The main process allows such a test at most
// once every 10 seconds (main/noctur/auto-test.ts), also across windows.
export const autoTest = { done: false }
export const useAutoTestReady = create<{ ready: boolean }>(() => ({ ready: true }))

useCoreLifecycleStore.subscribe((state, previous) => {
  if (state.run === previous.run) return
  useDelayMemory.setState({ delays: {}, fresh: {} })
  autoTest.done = false
  useAutoTestReady.setState({ ready: previous.run === 0 })
})
window.electron.ipcRenderer.on('groupsUpdated', () => useAutoTestReady.setState({ ready: true }))

/** Whether a test the app starts by itself may run now. */
export async function mayAutoTest(): Promise<boolean> {
  try {
    return (await window.electron.ipcRenderer.invoke('nocturAutoTest')) === true
  } catch {
    return false
  }
}

type History = { time?: string; delay: number }[] | undefined

/**
 * The delay to show for a server: this window's own newer result, else the core's latest, else the
 * remembered one; -1 when there is none.
 */
export function shownDelay(
  name: string,
  history: History,
  memory: Record<string, number>,
  fresh: Record<string, Fresh>
): number {
  const last = history && history.length ? history[history.length - 1] : undefined
  const own = fresh[name]
  if (own && !(last?.time && Date.parse(last.time) > own.at)) return own.delay
  if (last) return last.delay
  return memory[name] ?? -1
}

/** shownDelay with the window's memory, for components. */
export function useShownDelay(): (name: string, history: History) => number {
  const memory = useDelayMemory((s) => s.delays)
  const fresh = useDelayMemory((s) => s.fresh)
  return (name, history) => shownDelay(name, history, memory, fresh)
}

/** True while the server named `name` is being tested. */
export function useWaiting(name: string): boolean {
  return useDelayMemory((s) => s.waiting[name] !== undefined)
}

/** How long after the limit sent to the core a server stops waiting when no answer came. */
export const WAIT_MARGIN_MS = 1000

type Server = ControllerProxiesDetail | ControllerGroupDetail

let tests = 0

/**
 * Tests each server by itself (noctur/server-test.ts) and shows each result as soon as it arrives.
 * A server already being tested is not tested twice. `shownAs` names the server whose row takes the
 * result (for a member that is a group, the server it uses). A server stops waiting when its request
 * ends, or at the latest `timeout` plus WAIT_MARGIN_MS after it was sent (when the core restarted
 * mid-test and no answer comes); it then shows what the core reports next. `refresh` fetches the
 * groups again, after a failed request (the core records the failure itself) and at the end.
 */
export async function testLive(
  servers: Server[],
  options: {
    url?: string
    concurrency?: number
    timeout?: number
    shownAs?: (name: string) => string
    refresh?: () => void
  }
): Promise<void> {
  const test = ++tests
  const { waiting } = useDelayMemory.getState()
  const todo = servers.filter((s) => waiting[s.name] === undefined)
  if (todo.length === 0) return
  const mark: Record<string, number> = {}
  for (const s of todo) mark[s.name] = test
  useDelayMemory.setState((st) => ({ waiting: { ...st.waiting, ...mark } }))

  const release = (name: string): void => {
    if (useDelayMemory.getState().waiting[name] !== test) return
    useDelayMemory.setState((st) => {
      const next = { ...st.waiting }
      delete next[name]
      return { waiting: next }
    })
  }
  const limit = delayTestTimeout(options.timeout) + WAIT_MARGIN_MS
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  let refreshTimer: ReturnType<typeof setTimeout> | null = null
  const refreshSoon = (): void => {
    if (refreshTimer || !options.refresh) return
    refreshTimer = setTimeout(() => {
      refreshTimer = null
      options.refresh?.()
    }, 300)
  }

  await testEach(
    todo,
    options.url,
    options.concurrency,
    (server, delay, failed) => {
      clearTimeout(timers.get(server.name))
      if (typeof delay === 'number') {
        const name = options.shownAs ? options.shownAs(server.name) : server.name
        useDelayMemory.setState((st) => ({
          fresh: { ...st.fresh, [name]: { delay, at: Date.now() } }
        }))
      }
      release(server.name)
      if (failed) refreshSoon()
    },
    (server) => {
      timers.set(
        server.name,
        setTimeout(() => release(server.name), limit)
      )
    }
  )
  if (refreshTimer) clearTimeout(refreshTimer)
  options.refresh?.()
}
