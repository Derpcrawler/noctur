import { create } from 'zustand'

// Noctur: the Home address tiles' results (main/noctur/address.ts does the lookups): a
// result is kept for ten minutes and a failed lookup keeps the last one. The proxied address is kept
// per server traffic leaves through, so switching servers looks it up again and switching back shows
// the earlier one at once. The IPv4 address shows as soon as it is known; the IPv6 one is asked for
// after it, and until it answers the tile keeps the last IPv6 line, so a network without IPv6 does not
// hold the tile back and the line does not blink at each check. The proxied IPv6 line is asked for
// at the same time as the address, so it does not arrive a whole request later. A missing IPv6 line is
// asked for once more at the next check and then only with the next lookup of the address.
//
// The proxied results are also given to the main process, which keeps them past the window
// (main/noctur/address-cache.ts), and a window takes the kept ones when it loads, so the Proxy IP
// tile of a window opened again shows the last address of the server in use at once.

export interface AddressInfo {
  ip: string
  // The IPv6 address, when the network (or, through the server, the exit) has one.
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

type Kind = 'direct' | 'proxied'

interface AddressState {
  direct?: Entry
  proxied: Record<string, Entry>
  busy: Record<Kind, boolean>
  // The last lookup of that kind failed (and none has worked since).
  failed: Record<Kind, boolean>
}

export const MAX_AGE = 10 * 60_000

export const useAddresses = create<AddressState>(() => ({
  proxied: {},
  busy: { direct: false, proxied: false },
  failed: { direct: false, proxied: false }
}))

const invoke = async (kind: string): Promise<unknown> => {
  const res = await window.electron.ipcRenderer.invoke('nocturAddress', kind)
  if (res && typeof res === 'object' && 'invokeError' in res) throw res.invokeError
  return res
}

const entryOf = (kind: Kind, server: string): Entry | undefined => {
  const s = useAddresses.getState()
  return kind === 'direct' ? s.direct : s.proxied[server]
}

const store = (kind: Kind, server: string, entry: Entry): void => {
  useAddresses.setState((st) =>
    kind === 'direct' ? { direct: entry } : { proxied: { ...st.proxied, [server]: entry } }
  )
  if (kind === 'proxied') {
    void window.electron.ipcRenderer.invoke('nocturAddressRemember', server, entry).catch(() => {})
  }
}

// Takes the proxied results the main process kept. A result this window already has, when it is the
// newer one, stays.
async function takeKept(): Promise<void> {
  let kept: unknown
  try {
    kept = await window.electron.ipcRenderer.invoke('nocturAddressCached')
  } catch {
    return
  }
  if (!kept || typeof kept !== 'object') return
  useAddresses.setState((st) => {
    const proxied = { ...st.proxied }
    for (const [server, value] of Object.entries(kept as Record<string, unknown>)) {
      const entry = value as Partial<Entry> | null
      if (!entry || typeof entry.at !== 'number' || typeof entry.info?.ip !== 'string') continue
      if (!proxied[server] || proxied[server].at < entry.at) proxied[server] = entry as Entry
    }
    return { proxied }
  })
}
void takeKept()

// The server the latest proxied request named. After a switch traffic may already leave through the
// new server, so a proxied answer is kept only while the server it was asked for is still this one.
let wanted = ''

// Looks the address up when there is no result younger than MAX_AGE, or always with `force`.
// `server` names the server a proxied lookup goes through. One lookup of each kind runs at a time; a
// proxied lookup for a server other than the wanted one drops its answer and then asks for the
// wanted one, so a request made during it is served when it ends.
export async function refreshAddress(kind: Kind, server = '', force = false): Promise<void> {
  if (kind === 'proxied') wanted = server
  const s = useAddresses.getState()
  if (s.busy[kind]) return
  const cached = entryOf(kind, server)
  if (!force && cached && Date.now() - cached.at < MAX_AGE) {
    // A fresh address without its IPv6 line asks for that line once more, at the next check: the
    // first try can fail while the route is still coming up after a launch. After that the line
    // waits for the next lookup of the address, so a network without IPv6 is not asked every minute.
    const key = `${kind}:${server}`
    if (!cached.info.ipv6 && retried6[key] !== cached.at) {
      retried6[key] = cached.at
      await askIPv6(kind, server, cached.info.ip)
    }
    return
  }
  useAddresses.setState((st) => ({ busy: { ...st.busy, [kind]: true } }))
  // The proxied IPv6 line, asked for now; the direct one often comes with the address itself.
  const early = kind === 'proxied' ? fetchIPv6(kind) : null
  let info: AddressInfo | null
  try {
    info = (await invoke(kind)) as AddressInfo
  } catch {
    info = null
  }
  if (kind === 'proxied' && server !== wanted) {
    useAddresses.setState((st) => ({ busy: { ...st.busy, [kind]: false } }))
    return refreshAddress(kind, wanted)
  }
  if (info) {
    store(kind, server, { info: { ...info, ipv6: info.ipv6 ?? cached?.info.ipv6 }, at: Date.now() })
  }
  useAddresses.setState((st) => ({
    busy: { ...st.busy, [kind]: false },
    failed: { ...st.failed, [kind]: !info }
  }))
  if (!info) return
  // The IPv6 line: from the IPv4 answer when it came over IPv6, else from the request made with
  // it, else asked for now.
  if (info.ipv6) return
  if (early) applyIPv6(kind, server, info.ip, await early)
  else await askIPv6(kind, server, info.ip)
}

const asking6: Record<Kind, boolean> = { direct: false, proxied: false }
// The lookup (by its time) whose missing IPv6 line was already asked for a second time.
const retried6: Record<string, number> = {}

// Asks the IPv6-only host. Undefined means no IPv6; null means a request is already under way and
// this call learned nothing.
async function fetchIPv6(kind: Kind): Promise<string | undefined | null> {
  if (asking6[kind]) return null
  asking6[kind] = true
  try {
    const v6 = await invoke(`${kind}6`)
    return typeof v6 === 'string' && v6.includes(':') ? v6 : undefined
  } catch {
    return undefined
  } finally {
    asking6[kind] = false
  }
}

// Sets the IPv6 line of the address `ip`, while that address is still the one shown for the server
// still asked for. No answer means the address has no IPv6, and the line is removed.
function applyIPv6(kind: Kind, server: string, ip: string, ipv6: string | undefined | null): void {
  if (ipv6 === null) return
  if (kind === 'proxied' && server !== wanted) return
  const now = entryOf(kind, server)
  if (now && now.info.ip === ip && now.info.ipv6 !== ipv6) {
    store(kind, server, { ...now, info: { ...now.info, ipv6 } })
  }
}

// Asks for the IPv6 line of the address `ip` and sets it.
async function askIPv6(kind: Kind, server: string, ip: string): Promise<void> {
  applyIPv6(kind, server, ip, await fetchIPv6(kind))
}

// The city as shown: without the district some lookups add in parentheses at the end
// ("Newcastle upon Tyne (Jesmond)"), which would take the room of the country and flag.
export function shortCity(city?: string): string | undefined {
  if (!city?.endsWith(')')) return city
  const short = city.slice(0, city.lastIndexOf('(')).trim()
  return short || city
}

// "Amsterdam, Netherlands 🇳🇱", the flag last since the tiles are aligned to the left, in two parts:
// the city, which the tile shortens when the line is too long, and the rest, which it always shows.
export function placeOf(info: AddressInfo): [string, string] {
  const city = shortCity(info.city) ?? ''
  const rest = [info.country, info.flag].filter(Boolean).join(' ')
  if (!city) return [rest, '']
  return [city, rest && `, ${rest}`]
}
