// Noctur: the last delay of each server, kept by the main process so it outlives the core's own
// history. The core keeps a delay history per server, but loses it when it restarts or reloads its
// config (after sleep, a subscription update, a profile switch), and Home's memory of results is
// lost with the window. Every /proxies answer and every delay test the app runs teaches the cache;
// a server whose history the core reports empty gets its cached result as a one-entry history, so
// Home, Proxy Groups and the menu bar show it with no change of their own. The core's newer value
// replaces a cached one as soon as it reports it.
//
// A result older than a day is ignored and dropped, and at most MAX_ENTRIES servers are kept (the
// ones updated longest ago go first). Groups get no entry: Home walks from a group to the server it
// uses.
//
// The cache is also kept in a file in the app's data folder, so Noctur has something to show right
// after it starts again. It is read once at start, in the background (a missing or unreadable file
// gives an empty cache), and written as saved-file.ts describes, so a group test of many servers is
// one write. The file holds only what the cache holds: each server's name, its delay and the time
// of the result.
import { readFile } from 'fs/promises'
import { SAVE_DELAY_MS, savedFile } from './saved-file'

export { SAVE_DELAY_MS }

/** A cached result older than this is not shown. */
export const MAX_AGE_MS = 24 * 60 * 60 * 1000
export const MAX_ENTRIES = 5000

interface Entry {
  // Milliseconds; 0 for a failed test, as the core reports it.
  delay: number
  // The core's time string, or the time of the app's own test.
  time: string
  // The same time in milliseconds, for the age limit.
  at: number
}

let cache = new Map<string, Entry>()
// The file the cache is kept in (saved-file.ts); none until loadDelayCache names it.
const file = savedFile(serialize)

function trim(): void {
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

function remember(name: string, delay: number, time: string): void {
  if (!name || typeof delay !== 'number' || !Number.isFinite(delay)) return
  const known = cache.get(name)
  if (known && known.delay === delay && known.time === time) return
  const parsed = Date.parse(time)
  cache.delete(name)
  cache.set(name, { delay, time, at: Number.isNaN(parsed) ? Date.now() : parsed })
  trim()
  file.changed()
}

function serialize(): string {
  const servers: Record<string, { delay: number; time: string }> = {}
  for (const [name, { delay, time }] of cache) servers[name] = { delay, time }
  return JSON.stringify({ version: 1, servers })
}

/**
 * Reads the results saved at `path` into the cache and keeps later changes there. Entries older
 * than MAX_AGE_MS are dropped; results learned while the file was read win over saved ones. A
 * missing, empty or unreadable file leaves the cache as it is.
 */
export async function loadDelayCache(path: string): Promise<void> {
  file.use(path)
  let saved: Record<string, unknown> = {}
  try {
    const data = JSON.parse(await readFile(path, 'utf-8')) as { servers?: unknown }
    if (data && typeof data.servers === 'object' && data.servers !== null) {
      saved = data.servers as Record<string, unknown>
    }
  } catch {
    return
  }
  const now = Date.now()
  const loaded: [string, Entry][] = []
  for (const [name, value] of Object.entries(saved)) {
    const { delay, time } = (value ?? {}) as { delay?: unknown; time?: unknown }
    if (!name || typeof delay !== 'number' || !Number.isFinite(delay) || typeof time !== 'string') {
      continue
    }
    const at = Date.parse(time)
    if (Number.isNaN(at) || now - at > MAX_AGE_MS) continue
    loaded.push([name, { delay, time, at }])
  }
  // Oldest first, so the limit drops the oldest; then what this run learned already.
  loaded.sort((a, b) => a[1].at - b[1].at)
  const merged = new Map<string, Entry>(loaded)
  for (const [name, entry] of cache) {
    merged.delete(name)
    merged.set(name, entry)
  }
  cache = merged
  trim()
}

/** Writes the cache now, when a file was named and a write is due. */
export function saveDelayCacheNow(): void {
  file.saveNow()
}

function fresh(name: string): Entry | undefined {
  const entry = cache.get(name)
  if (!entry) return undefined
  if (Date.now() - entry.at > MAX_AGE_MS) {
    cache.delete(name)
    return undefined
  }
  return entry
}

type Proxy = ControllerProxiesDetail | ControllerGroupDetail

/**
 * Learns the last result of every server in a /proxies answer (or a provider's list) and gives a
 * server with no history its cached result. Changes the proxies in place.
 */
export function applyDelayCache(proxies: Record<string, Proxy> | undefined): void {
  if (!proxies) return
  for (const proxy of Object.values(proxies)) {
    if (!proxy || 'all' in proxy) continue
    const history = proxy.history
    if (history?.length) {
      const last = history[history.length - 1]
      remember(proxy.name, last.delay, last.time)
      continue
    }
    const entry = fresh(proxy.name)
    if (entry) proxy.history = [{ time: entry.time, delay: entry.delay }]
  }
}

/** Learns the result of a delay test of one server. */
export function rememberDelay(name: string, delay: number | undefined): void {
  if (typeof delay === 'number') remember(name, delay, new Date().toISOString())
}

/** Learns the results of a group's delay test; members missing from the answer are left alone. */
export function rememberGroupDelays(results: Record<string, number> | undefined): void {
  if (!results) return
  const time = new Date().toISOString()
  for (const [name, delay] of Object.entries(results)) remember(name, delay, time)
}
