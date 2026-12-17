// Noctur: the route from a proxy group down to the server in use. A group's selection can be another
// group (a Selector set to a fastest-server group, for example), so the route follows the selections
// until it reaches something that is not a group. That group can be hidden (`hidden: true`), and hidden
// groups are not in the list Home gets, so the walk also looks at the entries of every group's member
// list, where a hidden group appears with its own selection. Group setups can point in a circle, so
// the walk stops at the first group it has already seen. A member that is a group lists its own
// members as names only, so the server it uses may have an entry nowhere; the main process gives
// such a member that server's entry as `routeEnd` (main/noctur/route-end.ts), and the walk ends on
// it when a selection is listed nowhere.

interface Entry {
  name: string
  type: string
  now?: string
  history?: { delay: number }[]
  // On a member that is a group: the server its route ends on.
  routeEnd?: Entry
}

interface Step extends Entry {
  // Group members: objects in the list Home gets, names inside a nested group's entry.
  all?: (Entry | string)[]
}

export interface Route {
  // The starting group's own selection: a server, or a group.
  selection: string
  // The server the route ends on, or the last group's selection when it is not listed anywhere.
  server: { name: string; type: string; delay: number }
}

export function lastDelay(p?: { history?: { delay: number }[] }): number {
  const h = p?.history
  return h && h.length ? h[h.length - 1].delay : -1
}

// Every group and member by name. A listed group comes first, as it carries the member objects.
export function indexOf(groups: Step[]): Map<string, Step> {
  const byName = new Map<string, Step>()
  for (const g of groups) byName.set(g.name, g)
  for (const g of groups) {
    for (const p of g.all ?? []) {
      if (typeof p === 'string') continue
      if (!byName.has(p.name)) byName.set(p.name, p)
      if (p.routeEnd && !byName.has(p.routeEnd.name)) byName.set(p.routeEnd.name, p.routeEnd)
    }
  }
  return byName
}

export function routeOf(groups: Step[], start: Step, index = indexOf(groups)): Route {
  const seen = new Set([start.name])
  let cur: Step = start
  // The end the main process resolved, used when the walk meets a selection that is listed nowhere
  // (a group nested inside a hidden group).
  let end: Entry | undefined
  for (;;) {
    const next = cur.now ? index.get(cur.now) : undefined
    if (!next) {
      end = cur.routeEnd
      break
    }
    // A group has a selection of its own; a server does not.
    if (next.now === undefined || seen.has(next.name)) break
    seen.add(next.name)
    cur = next
  }
  const name = end?.name ?? cur.now ?? ''
  const leaf = end ?? index.get(name)
  // A server listed only inside a hidden group has no entry, so its type is unknown, except for the
  // core's built-in direct connection, which always has this name.
  const type = leaf?.type ?? (name === 'DIRECT' ? 'Direct' : '')
  return {
    selection: start.now ?? '',
    server: { name, type, delay: lastDelay(leaf) }
  }
}

// A route can end on the core's direct connection (type Direct: no proxy), as a group for traffic
// that should not go through a proxy does. The core tests it like a server, but that result is the
// test address reached from this computer, which says nothing about a proxy, and it is a timeout
// wherever that address is blocked. Home shows "Direct" for such a route in place of a delay.

/** Stands for "Direct" where Home expects a delay. */
export const DIRECT = -2

/** True when the member named `name` is the direct connection, or a group whose route ends on it. */
export function endsDirect(groups: Step[], name: string, index = indexOf(groups)): boolean {
  const entry = index.get(name)
  if (!entry) return false
  const type = entry.now === undefined ? entry.type : routeOf(groups, entry, index).server.type
  return type === 'Direct'
}

