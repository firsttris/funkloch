// One device under two entries: a Thread device that got a new extended address (firmware update,
// re-commission) shows up as a new device while the old entry stays silent. Merging moves the
// history of the old entry to the new one, so it goes on under one name.
import { and, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm'
import type { DeviceInfo } from '~/core/types'
import type { Db } from './client'
import { counters, devices, events, hourly, links, samples } from './schema'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Conn = Db | Tx

/**
 * Moves everything of device `fromId` to `intoId` and deletes `fromId`. Where both have a row for
 * the same moment (a sample, an hour, a link of one snapshot) the one of `intoId` stays. The own
 * name, room and rules, first and last message, battery and usual interval go over where `intoId` has none.
 */
export const mergeDevices = (db: Conn, fromId: number, intoId: number) => {
  if (fromId === intoId) return false
  const from = db.select().from(devices).where(eq(devices.id, fromId)).get()
  const into = db.select().from(devices).where(eq(devices.id, intoId)).get()
  if (!from || !into || from.protocol !== into.protocol) return false
  // update or ignore: rows that would collide stay behind and go with the deleted device
  db.run(sql`update or ignore ${samples} set device_id = ${intoId} where device_id = ${fromId}`)
  db.run(sql`update or ignore ${counters} set device_id = ${intoId} where device_id = ${fromId}`)
  db.run(sql`update or ignore ${hourly} set device_id = ${intoId} where device_id = ${fromId}`)
  db.run(sql`update or ignore ${links} set from_id = ${intoId} where from_id = ${fromId}`)
  db.run(sql`update or ignore ${links} set to_id = ${intoId} where to_id = ${fromId}`)
  db.update(events).set({ deviceId: intoId }).where(eq(events.deviceId, fromId)).run()
  db.update(devices)
    .set({
      customName: into.customName ?? from.customName,
      room: into.room ?? from.room,
      rules: into.rules ?? from.rules,
      firstSeen: Math.min(into.firstSeen, from.firstSeen),
      lastSeen:
        into.lastSeen === null || from.lastSeen === null
          ? (into.lastSeen ?? from.lastSeen)
          : Math.max(into.lastSeen, from.lastSeen),
      battery: into.battery ?? from.battery,
      // The level goes over, so what was reported does too; a full battery clears it at the next check
      batteryLow: into.batteryLow || from.batteryLow,
      typicalInterval: into.typicalInterval ?? from.typicalInterval,
      hardwareAddress: into.hardwareAddress ?? from.hardwareAddress,
    })
    .where(eq(devices.id, intoId))
    .run()
  db.delete(devices).where(eq(devices.id, fromId)).run()
  return true
}

/**
 * Before a device list is applied: entries of the protocol under another address with the same
 * hardware address as a listed device are that device. The first one moves to the new address
 * (and is active again); where the new address has an entry already, they are merged into it.
 * Returns the address changes, for the events.
 */
export const adoptHardwareMatches = (tx: Tx, protocol: string, incoming: readonly DeviceInfo[]) => {
  const listed = incoming.filter((d): d is DeviceInfo & { hardwareAddress: string } =>
    Boolean(d.hardwareAddress),
  )
  if (listed.length === 0) return []
  const candidates = tx
    .select({ id: devices.id, address: devices.address, hardware: devices.hardwareAddress })
    .from(devices)
    .where(
      and(
        eq(devices.protocol, protocol),
        isNotNull(devices.hardwareAddress),
        inArray(
          devices.hardwareAddress,
          listed.map((d) => d.hardwareAddress),
        ),
      ),
    )
    .all()
  const changes: { id: number; from: string; to: string }[] = []
  for (const device of listed) {
    const stale = candidates.filter(
      (c) => c.hardware === device.hardwareAddress && c.address !== device.address,
    )
    for (const old of stale) {
      const current = tx
        .select({ id: devices.id })
        .from(devices)
        .where(and(eq(devices.protocol, protocol), eq(devices.address, device.address)))
        .get()
      if (current) mergeDevices(tx, old.id, current.id)
      else
        tx.update(devices)
          .set({ address: device.address, removedAt: null })
          .where(and(eq(devices.id, old.id), ne(devices.address, device.address)))
          .run()
      changes.push({ id: current?.id ?? old.id, from: old.address, to: device.address })
    }
  }
  return changes
}

/** Hides a device until its protocol lists it again; its history stays */
export const removeDevice = (db: Db, deviceId: number, ts: number) =>
  db
    .update(devices)
    .set({ removedAt: ts })
    .where(eq(devices.id, deviceId))
    .returning({ id: devices.id })
    .get() !== undefined
