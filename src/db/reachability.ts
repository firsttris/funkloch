import { and, eq, isNull, notInArray } from 'drizzle-orm'
import { reachability } from '~/core/reachability'
import { ROOT_ROLES } from '~/core/topology'
import type { Db } from './client'
import { devices } from './schema'
import { addEvent } from './store'

/**
 * Applies the reachability rule to every device and records a change as an offline or online
 * event (or "unverified", when an offline device turns out not to have been checked). Devices
 * never seen since Funkloch started keep their state, and so do silent ones while Funkloch has not
 * listened to their network long enough to tell.
 */
export const checkReachability = (
  db: Db,
  now: number,
  /** Since when a protocol is heard without a break, null while it is not */
  listeningSince: (protocol: string) => number | null = () => 0,
) => {
  const rows = db
    .select()
    .from(devices)
    .where(and(isNull(devices.removedAt), notInArray(devices.role, ROOT_ROLES)))
    .all()
  let changed = 0
  db.transaction((tx) => {
    for (const device of rows) {
      const result = reachability({
        reported: device.reportedOnline,
        lastSeen: device.lastSeen,
        interval: device.typicalInterval,
        now,
        unverified: device.unverifiedSince !== null,
        listeningSince: listeningSince(device.protocol),
      })
      if (result.reason === 'unknown' || result.reason === 'undecided') continue
      if (result.online === device.online) continue
      changed++
      tx.update(devices).set({ online: result.online }).where(eq(devices.id, device.id)).run()
      addEvent(tx, {
        ts: now,
        kind: 'offline',
        // Not heard from, but not checked either: the outage ends without saying it is reachable
        type: result.reason === 'unverified' ? 'unverified' : result.online ? 'online' : 'offline',
        protocol: device.protocol,
        deviceId: device.id,
        details: {
          reason: result.reason,
          lastSeen: device.lastSeen,
          interval: device.typicalInterval,
        },
      })
    }
  })
  return changed
}
