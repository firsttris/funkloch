// Devices that could not be checked: their parent did not answer when it was asked for its
// children, so their silence says nothing (issue #28). The reachability check does not turn them
// offline; they show as unknown until they are heard again or their parent answers.
import { and, eq, isNull, sql } from 'drizzle-orm'
import { DAY } from '~/core/types'
import type { Db } from './client'
import { devices } from './schema'

/** How far back the parent of a device is looked up in the topology snapshots */
export const PARENT_WINDOW = 7 * DAY

/** Device id → id of its parent in the newest snapshot (within the window) that names one */
export const latestParents = (db: Db, protocol: string, since: number) =>
  new Map(
    db
      .all<{ from_id: number; to_id: number }>(sql`
        select l.from_id, l.to_id, max(s.ts) ts from links l
        join snapshots s on s.id = l.snapshot_id
        where s.protocol = ${protocol} and s.ts >= ${since} and l.parent = 1
        group by l.from_id`)
      .map((r) => [r.from_id, r.to_id]),
  )

/**
 * After a run that asked the parents for their children: a device whose parent did not answer and
 * that was not heard in the run is unverified from then on; a device whose parent answered is
 * checked again. A device without a known parent keeps its state.
 */
export const storeUnanswered = (
  db: Db,
  protocol: string,
  parents: readonly string[],
  ts: number,
) => {
  const parentOf = latestParents(db, protocol, ts - PARENT_WINDOW)
  const silentParents = new Set(parents)
  db.transaction((tx) => {
    const rows = tx
      .select({
        id: devices.id,
        address: devices.address,
        lastSeen: devices.lastSeen,
        unverifiedSince: devices.unverifiedSince,
      })
      .from(devices)
      .where(and(eq(devices.protocol, protocol), isNull(devices.removedAt)))
      .all()
    const addressOf = new Map(rows.map((r) => [r.id, r.address]))
    for (const row of rows) {
      const parent = parentOf.get(row.id)
      if (parent === undefined) continue
      const parentAddress = addressOf.get(parent)
      const unchecked = parentAddress !== undefined && silentParents.has(parentAddress)
      const heard = row.lastSeen !== null && row.lastSeen >= ts
      const unverified = unchecked && !heard
      if (unverified === (row.unverifiedSince !== null)) continue
      tx.update(devices)
        .set({ unverifiedSince: unverified ? ts : null })
        .where(eq(devices.id, row.id))
        .run()
    }
  })
}
