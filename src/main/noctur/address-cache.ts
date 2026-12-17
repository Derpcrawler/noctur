// Noctur: the Proxy IP results Home has looked up, kept by the main process so they outlive the
// window. The window holds its results in its own memory, and lightweight mode closes the window
// after a few minutes, so a window opened again would show an empty Proxy IP tile until both lookups
// had answered. Home gives each result to this cache and takes the cached ones when it loads, so
// the tile shows the last address of the server in use at once; Home still looks it up again when
// the result is older than its own limit.
//
// Kept per server name, for at most a day and at most MAX_SERVERS servers (the ones stored longest
// ago go first), so going back to a server used a few minutes ago needs no new lookup. The cache is
// also kept in a file in the app's data folder (saved-file.ts), read once at start, so the tile has
// its address right after Noctur starts again; a missing or unreadable file gives an empty cache.
// "Your IP" is not kept: it changes with the network the computer is on, and an address from
// another network would be wrong, not just old.
import { readFile } from 'fs/promises'
import { savedFile } from './saved-file'

export const ADDRESS_MAX_AGE_MS = 24 * 60 * 60 * 1000
export const MAX_SERVERS = 50

interface AddressInfo {
  ip: string
  ipv6?: string
  provider?: string
  city?: string
  country?: string
  flag?: string
}
interface Entry {
  info: AddressInfo
  at: number
}

const cache = new Map<string, Entry>()
const file = savedFile(() => JSON.stringify({ version: 1, servers: Object.fromEntries(cache) }))

const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined)

/** Keeps a result for `server`. Anything that is not a result with an address is ignored. */
export function rememberAddress(server: unknown, entry: unknown): void {
  if (typeof server !== 'string' || !server || !entry || typeof entry !== 'object') return
  const { info, at } = entry as { info?: Record<string, unknown>; at?: unknown }
  const ip = text(info?.ip)
  if (!info || !ip || typeof at !== 'number' || !Number.isFinite(at)) return
  cache.delete(server)
  cache.set(server, {
    at,
    info: {
      ip,
      ipv6: text(info.ipv6),
      provider: text(info.provider),
      city: text(info.city),
      country: text(info.country),
      flag: text(info.flag)
    }
  })
  while (cache.size > MAX_SERVERS) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
  file.changed()
}

/**
 * Reads the results saved at `path` and keeps later changes there. A result this run already has
 * stays; results older than a day are left out when they are asked for.
 */
export async function loadAddressCache(path: string): Promise<void> {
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
  const known = new Map(cache)
  cache.clear()
  // Oldest first, so the limit drops the oldest; then what this run learned already.
  const loaded = Object.entries(saved).sort(
    (a, b) => ((a[1] as Entry)?.at ?? 0) - ((b[1] as Entry)?.at ?? 0)
  )
  for (const [server, entry] of loaded) rememberAddress(server, entry)
  for (const [server, entry] of known) rememberAddress(server, entry)
}

/** The results not older than a day, by server name. */
export function cachedAddresses(now = Date.now()): Record<string, Entry> {
  const out: Record<string, Entry> = {}
  for (const [server, entry] of cache) {
    if (now - entry.at > ADDRESS_MAX_AGE_MS) cache.delete(server)
    else out[server] = entry
  }
  return out
}
