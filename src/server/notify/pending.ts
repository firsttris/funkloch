import { asc, eq, isNull, or } from 'drizzle-orm'
import type { Db } from '~/db/client'
import { devices, events } from '~/db/schema'

/** The events no decision was made on yet, or that no channel took, oldest first */
export const pendingEvents = (db: Db) =>
  db
    .select({
      id: events.id,
      ts: events.ts,
      kind: events.kind,
      type: events.type,
      protocol: events.protocol,
      deviceId: events.deviceId,
      details: events.details,
      delivery: events.delivery,
      name: devices.name,
      customName: devices.customName,
      address: devices.address,
      online: devices.online,
      rules: devices.rules,
    })
    .from(events)
    .leftJoin(devices, eq(devices.id, events.deviceId))
    .where(or(isNull(events.delivery), eq(events.delivery, 'retry')))
    .orderBy(asc(events.ts), asc(events.id))
    .all()

export type PendingRow = ReturnType<typeof pendingEvents>[number]
