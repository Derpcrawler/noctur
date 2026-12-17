// Noctur: the delay to show for a member of a group, in the menu bar menu and on Proxy Groups.
//
// A server shows its own last result. A member that is a group has two results: its own, from a
// test of it by name, and that of the server its route ends on (`routeEnd`, set by the main
// process, main/noctur/route-end.ts). The core drops every result when it reloads its config, which
// the app asks for after each wake from sleep. The servers' results come back, from the core's own
// checks and from the delay cache; a group's own result does not, until the group is tested by name
// again. So a member group shows the newer of the two, and is blank only when it has neither.

type History = { time?: string; delay: number }[] | undefined

interface Member {
  history?: History
  routeEnd?: { history?: History }
}

function last(history: History): { delay: number; at: number } | undefined {
  const entry = history && history.length ? history[history.length - 1] : undefined
  if (!entry) return undefined
  const at = entry.time ? Date.parse(entry.time) : NaN
  return { delay: entry.delay, at: Number.isNaN(at) ? 0 : at }
}

/** The member's delay in ms; 0 for a failed test, -1 when there is no result. */
export function memberDelay(member: Member): number {
  const own = last(member.history)
  const end = last(member.routeEnd?.history)
  if (own && end) return end.at > own.at ? end.delay : own.delay
  return (own ?? end)?.delay ?? -1
}
