// Many devices offline at once usually have one cause: a socket that routes for them lost its
// power. One message that names it says more than twelve.

/** From this many devices on, one message speaks for all */
export const GROUP_MIN = 3

export type OfflineEvent = {
  id: number
  deviceId: number
  /** Its wait is over; the others only join a group with the same cause */
  due: boolean
}

export type Outage = {
  /** The router everything offline is behind, null when they have none in common */
  cause: number | null
  events: number[]
}

/** The device, then each parent up to but without the root */
const chain = (
  id: number,
  parents: ReadonlyMap<number, number>,
  roots: ReadonlySet<number>,
): number[] => {
  const way: number[] = []
  let next: number | undefined = id
  while (next !== undefined && !roots.has(next) && !way.includes(next)) {
    way.push(next)
    next = parents.get(next)
  }
  return way
}

/**
 * Groups the offline events of one run. The cause is the router closest to the root behind which
 * every device is offline; whether it is offline itself does not matter, since a mains device
 * may count as online for a day after its last word. Due events without a cause in common are one
 * group when there are enough of them. What is in no group is sent on its own.
 */
export const groupOutages = (
  events: readonly OfflineEvent[],
  parents: ReadonlyMap<number, number>,
  offline: ReadonlySet<number>,
  roots: ReadonlySet<number>,
): Outage[] => {
  const behind = new Map<number, Set<number>>()
  for (const id of parents.keys())
    for (const router of chain(id, parents, roots).slice(1))
      behind.set(router, (behind.get(router) ?? new Set()).add(id))

  const affected = new Set(events.map((e) => e.deviceId))
  const isCause = (router: number) => {
    const children = [...(behind.get(router) ?? [])]
    return (
      children.length > 0 &&
      children.every((id) => offline.has(id)) &&
      [router, ...children].filter((id) => affected.has(id)).length >= GROUP_MIN
    )
  }
  const causeOf = (event: OfflineEvent) =>
    chain(event.deviceId, parents, roots).filter(isCause).at(-1) ?? null

  const groups = Map.groupBy(events, causeOf)
  return [...groups].flatMap(([cause, members]) => {
    const due = members.filter((e) => e.due)
    const joined = cause === null ? due : members
    const enough = new Set(joined.map((e) => e.deviceId)).size >= GROUP_MIN
    return due.length > 0 && enough ? [{ cause, events: joined.map((e) => e.id) }] : []
  })
}
