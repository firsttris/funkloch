// Which pending events of a run go out as one message: the facts for core/outage.ts from the
// database, and the names for the text.
import type { Decision } from '~/core/notify'
import { GROUP_MIN, groupOutages } from '~/core/outage'
import { median } from '~/core/stats'
import { isRoot } from '~/core/topology'
import type { Role } from '~/core/types'
import type { Db } from '~/db/client'
import { activeDevices, displayName, parentsAt } from '~/db/queries'
import type { EventGroup } from './message'
import type { PendingRow } from './pending'

type Group = EventGroup & { members: PendingRow[] }
type DeviceEvent = PendingRow & { deviceId: number }

const isOfDevice = (event: PendingRow): event is DeviceEvent => event.deviceId !== null

/**
 * Who was connected through whom when the devices were last heard: a map made during the outage
 * no longer has them. The median, as a single device may have been silent for days before.
 */
const parentsBefore = (db: Db, offline: readonly DeviceEvent[]) =>
  new Map(
    [...Map.groupBy(offline, (e) => e.protocol)].flatMap(([protocol, events]) => {
      const heard = median(events.map((e) => Number(e.details?.lastSeen ?? e.ts)))
      return protocol === null || heard === null ? [] : [...parentsAt(db, protocol, heard)]
    }),
  )

/** Event id → the group it is sent with; events that go out alone are not in it */
export const eventGroups = (
  db: Db,
  pending: readonly PendingRow[],
  decision: (event: PendingRow) => Decision,
): Map<number, Group> => {
  const decided = pending.filter(isOfDevice).map((event) => ({ event, next: decision(event) }))
  const offline = decided.filter((d) => d.event.type === 'offline' && d.next !== 'skip')
  const back = decided.filter((d) => d.event.type === 'online' && d.next === 'send')
  if (offline.length < GROUP_MIN && back.length < GROUP_MIN) return new Map()

  const devices = new Map(activeDevices(db).map((d) => [d.id, d]))
  const named = (id: number) => {
    const device = devices.get(id)
    return device ? [{ id, name: displayName(device), address: device.address }] : []
  }
  const group = (type: EventGroup['type'], members: DeviceEvent[], cause: number | null) => ({
    id: members[0]?.id ?? 0,
    ts: members[0]?.ts ?? 0,
    type,
    devices: [...new Set(members.map((e) => e.deviceId))].flatMap(named),
    cause: cause === null ? null : (named(cause)[0] ?? null),
    members,
  })

  const events = new Map(offline.map((d) => [d.event.id, d.event]))
  const outages = groupOutages(
    offline.map((d) => ({ id: d.event.id, deviceId: d.event.deviceId, due: d.next === 'send' })),
    new Map([...parentsBefore(db, [...events.values()])].filter(([child]) => devices.has(child))),
    new Set([...devices.values()].filter((d) => !d.online).map((d) => d.id)),
    new Set([...devices.values()].filter((d) => isRoot(d.role as Role)).map((d) => d.id)),
  )
  const groups: Group[] = outages.map((outage) =>
    group(
      'offline_many',
      outage.events.flatMap((id) => events.get(id) ?? []),
      outage.cause,
    ),
  )
  if (new Set(back.map((d) => d.event.deviceId)).size >= GROUP_MIN)
    groups.push(
      group(
        'online_many',
        back.map((d) => d.event),
        null,
      ),
    )
  return new Map(groups.flatMap((g) => g.members.map((e): [number, Group] => [e.id, g])))
}
