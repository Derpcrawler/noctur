// Noctur: the server a group's route ends on, for the group list the pages get. That list holds the
// visible groups with their members as entries. A member can be a group, often a hidden one, whose
// own members are names only, so the server such a group uses has an entry nowhere in the list and
// the pages could show neither its delay nor its type (a group for direct traffic set to a hidden
// group, a hidden fastest-server group that picked a server no visible group lists). Each member
// that is a group carries that server's entry as `routeEnd`.

type Proxy = ControllerProxiesDetail | ControllerGroupDetail

/**
 * Follows the selections from `group` through nested groups to the first entry that is not a group.
 * Undefined when a selection is not known or the groups select each other in a circle.
 */
export function routeEnd(
  group: ControllerGroupDetail,
  find: (name: string) => Proxy | undefined
): ControllerProxiesDetail | undefined {
  const seen = new Set([group.name])
  let name = group.now
  for (;;) {
    const next = name ? find(name) : undefined
    if (!next) return undefined
    if (!('all' in next)) return next
    if (seen.has(next.name)) return undefined
    seen.add(next.name)
    name = next.now
  }
}

/**
 * True when a group's member is the direct connection, or a group whose route ends on it. Such a
 * member has no server delay to show: the core's test of the direct connection is the test address
 * reached from this computer.
 */
export function memberEndsDirect(member: Proxy): boolean {
  return ('all' in member ? member.routeEnd?.type : member.type) === 'Direct'
}

