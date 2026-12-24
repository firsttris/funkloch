// Writes observations into the database. Each function is one step; the ingest in
// src/server/ingest.ts decides when to call which.
import { and, desc, eq, inArray, isNull, lt, sql } from 'drizzle-orm'
import type { DeviceRules } from '~/core/device-rules'
import { diffDevices } from '~/core/devices'
import { type EventKind, parentChangesBetween } from '~/core/events'
import type { DeviceInfo, Measurement, PowerSource, Role, Topology, TxCounters } from '~/core/types'
import type { Db } from './client'
import { adoptHardwareMatches } from './merge'
import {
  counters,
  devices,
  type EventDetails,
  events,
  links,
  samples,
  settings,
  snapshots,
} from './schema'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Conn = Db | Tx

export type EventInput = {
  ts: number
  kind: EventKind
  type: string
  protocol: string | null
  deviceId: number | null
  details?: EventDetails
}

export const addEvent = (db: Conn, event: EventInput) =>
  db
    .insert(events)
    .values({ ...event, details: event.details ?? {} })
    .run()

const toInfo = (row: typeof devices.$inferSelect): DeviceInfo => ({
  protocol: row.protocol,
  address: row.address,
  name: row.name,
  role: row.role as Role,
  model: row.model,
  vendor: row.vendor,
  power: row.power as PowerSource,
  networkAddress: row.networkAddress,
  hardwareAddress: row.hardwareAddress,
})

const infoColumns = (d: DeviceInfo) => ({
  name: d.name,
  role: d.role,
  model: d.model,
  vendor: d.vendor,
  power: d.power,
  networkAddress: d.networkAddress,
  // Unknown is no news: a list without it keeps the one known
  ...(d.hardwareAddress ? { hardwareAddress: d.hardwareAddress } : {}),
})

/**
 * Applies a full device list of one protocol: new devices are inserted (or come back from
 * removed), changed ones updated, missing ones marked removed. The very first list of a protocol
 * makes no "new device" events, otherwise the first start would report every device as new. A
 * device whose hardware address an entry under another address has takes that entry over
 * (db/merge.ts), so its history goes on.
 */
export const applyDevices = (
  db: Db,
  protocol: string,
  incoming: DeviceInfo[],
  ts: number,
  /** false: the list may miss devices, so nothing is removed */
  complete = true,
) =>
  db.transaction((tx) => {
    for (const change of adoptHardwareMatches(tx, protocol, incoming)) {
      addEvent(tx, {
        ts,
        kind: 'network',
        type: 'address_changed',
        protocol,
        deviceId: change.id,
        details: { from: change.from, to: change.to },
      })
    }
    const known = tx
      .select()
      .from(devices)
      .where(and(eq(devices.protocol, protocol), isNull(devices.removedAt)))
      .all()
    const firstList = known.length === 0
    const { added, changed, removed } = diffDevices(known.map(toInfo), incoming)

    for (const device of added) {
      const row = tx
        .insert(devices)
        .values({ protocol, address: device.address, firstSeen: ts, ...infoColumns(device) })
        .onConflictDoUpdate({
          target: [devices.protocol, devices.address],
          set: { ...infoColumns(device), removedAt: null },
        })
        .returning({ id: devices.id })
        .get()
      if (!firstList) {
        addEvent(tx, {
          ts,
          kind: 'network',
          type: 'device_added',
          protocol,
          deviceId: row.id,
          details: { role: device.role },
        })
      }
    }
    const before = new Map(known.map((d) => [d.address, d]))
    for (const device of changed) {
      const row = tx
        .update(devices)
        .set(infoColumns(device))
        .where(and(eq(devices.protocol, protocol), eq(devices.address, device.address)))
        .returning({ id: devices.id })
        .get()
      const oldRole = before.get(device.address)?.role
      if (row && oldRole && oldRole !== device.role) {
        addEvent(tx, {
          ts,
          kind: 'topology',
          type: 'role_changed',
          protocol,
          deviceId: row.id,
          details: { from: oldRole, to: device.role },
        })
      }
    }
    if (complete && removed.length > 0) {
      const gone = tx
        .update(devices)
        .set({ removedAt: ts })
        .where(and(eq(devices.protocol, protocol), inArray(devices.address, removed)))
        .returning({ id: devices.id })
        .all()
      for (const { id } of gone) {
        addEvent(tx, { ts, kind: 'network', type: 'device_removed', protocol, deviceId: id })
      }
    }
  })

/** The id of a device, inserting a bare one (named by its address) if it is not known yet. */
export const ensureDevice = (db: Conn, protocol: string, address: string, ts: number) => {
  const existing = db
    .select({ id: devices.id })
    .from(devices)
    .where(and(eq(devices.protocol, protocol), eq(devices.address, address)))
    .get()
  if (existing) return existing.id
  return db
    .insert(devices)
    .values({ protocol, address, name: address, firstSeen: ts })
    .returning({ id: devices.id })
    .get().id
}

export type SeenInput = { protocol: string; address: string; ts: number; battery: number | null }

/** A battery level that is no sign of life (a controller's cached value) */
export type BatteryInput = { protocol: string; address: string; ts: number; battery: number }

const SAMPLE_CHUNK = 500

type Latest = {
  protocol: string
  address: string
  /** The newest message, null when the batch holds only battery levels */
  ts: number | null
  battery: number | null
  batteryTs: number
}

/** Per device in a batch: the newest message time and the newest battery level reported */
const latestPerDevice = (rows: readonly (SeenInput & { alive: boolean })[]) => {
  const latest = new Map<string, Latest>()
  for (const row of rows) {
    const key = `${row.protocol}|${row.address}`
    const before = latest.get(key)
    const newerBattery = row.battery !== null && row.ts >= (before?.batteryTs ?? -Infinity)
    const ts = row.alive ? Math.max(row.ts, before?.ts ?? -Infinity) : (before?.ts ?? null)
    latest.set(key, {
      protocol: row.protocol,
      address: row.address,
      ts,
      battery: newerBattery ? row.battery : (before?.battery ?? null),
      batteryTs: newerBattery ? row.ts : (before?.batteryTs ?? -Infinity),
    })
  }
  return [...latest.values()]
}

/**
 * Stores a batch of measurements, signs of life and battery levels in one transaction; of a
 * device's battery levels the newest wins, whichever of the three it came with.
 */
export const storeBatch = (
  db: Db,
  measurements: Measurement[],
  seen: SeenInput[],
  batteries: BatteryInput[] = [],
) =>
  db.transaction((tx) => {
    const ids = new Map<string, number>()
    const idOf = (protocol: string, address: string, ts: number) => {
      const key = `${protocol}|${address}`
      const id = ids.get(key) ?? ensureDevice(tx, protocol, address, ts)
      ids.set(key, id)
      return id
    }
    const rows = measurements.map((m) => ({
      deviceId: idOf(m.protocol, m.address, m.ts),
      ts: m.ts,
      score: m.score,
      raw: m.raw,
      lqi: m.lqi,
      rssi: m.rssi,
      source: m.source,
    }))
    for (let i = 0; i < rows.length; i += SAMPLE_CHUNK) {
      tx.insert(samples)
        .values(rows.slice(i, i + SAMPLE_CHUNK))
        .onConflictDoNothing()
        .run()
    }
    const alive = [...measurements, ...seen].map((row) => ({ ...row, alive: true }))
    const levels = batteries.map((row) => ({ ...row, alive: false }))
    for (const s of latestPerDevice([...alive, ...levels])) {
      tx.update(devices)
        .set({
          ...(s.ts === null
            ? {}
            : { lastSeen: sql`max(coalesce(${devices.lastSeen}, 0), ${s.ts})` }),
          ...(s.battery === null ? {} : { battery: s.battery }),
          // Heard: whatever its parent says, the device is checked
          ...(s.ts === null ? {} : { unverifiedSince: null }),
        })
        .where(and(eq(devices.protocol, s.protocol), eq(devices.address, s.address)))
        .run()
    }
  })

/** Stores one reading of a device's transmit counters */
export const storeCounters = (db: Db, reading: TxCounters) => {
  const deviceId = ensureDevice(db, reading.protocol, reading.address, reading.ts)
  db.insert(counters)
    .values({
      deviceId,
      ts: reading.ts,
      unicast: reading.unicast,
      broadcast: reading.broadcast,
      errors: reading.errors,
    })
    .onConflictDoNothing()
    .run()
}

/** Remembers what the protocol reports; the effective state follows in the reachability check. */
export const storeReportedAvailability = (
  db: Db,
  protocol: string,
  address: string,
  online: boolean,
  ts: number,
) => {
  const deviceId = ensureDevice(db, protocol, address, ts)
  db.update(devices).set({ reportedOnline: online }).where(eq(devices.id, deviceId)).run()
  return deviceId
}

/**
 * Stores a topology snapshot; links to devices Funkloch does not know are left out. A device
 * whose parent differs from the previous snapshot of the protocol gets a topology event.
 */
export const storeTopology = (db: Db, topology: Topology) =>
  db.transaction((tx) => {
    const previous = tx
      .select({ id: snapshots.id })
      .from(snapshots)
      .where(and(eq(snapshots.protocol, topology.protocol), lt(snapshots.ts, topology.ts)))
      .orderBy(desc(snapshots.ts))
      .limit(1)
      .get()
    const ids = new Map(
      tx
        .select({ id: devices.id, address: devices.address })
        .from(devices)
        .where(eq(devices.protocol, topology.protocol))
        .all()
        .map((d) => [d.address, d.id]),
    )
    const snapshot = tx
      .insert(snapshots)
      .values({ protocol: topology.protocol, ts: topology.ts })
      .returning({ id: snapshots.id })
      .get()
    for (const link of topology.links) {
      const fromId = ids.get(link.from)
      const toId = ids.get(link.to)
      if (fromId === undefined || toId === undefined) continue
      tx.insert(links)
        .values({
          snapshotId: snapshot.id,
          fromId,
          toId,
          lqi: link.lqi,
          rssi: link.rssi,
          parent: link.parent,
        })
        .onConflictDoNothing()
        .run()
    }
    if (previous) {
      const linksOf = (snapshotId: number) =>
        tx
          .select({ from: links.fromId, to: links.toId, parent: links.parent })
          .from(links)
          .where(eq(links.snapshotId, snapshotId))
          .all()
      const names = new Map(
        tx
          .select({ id: devices.id, name: devices.name, customName: devices.customName })
          .from(devices)
          .where(eq(devices.protocol, topology.protocol))
          .all()
          .map((d) => [d.id, d.customName ?? d.name]),
      )
      for (const change of parentChangesBetween(linksOf(previous.id), linksOf(snapshot.id))) {
        addEvent(tx, {
          ts: topology.ts,
          kind: 'topology',
          type: 'parent_changed',
          protocol: topology.protocol,
          deviceId: change.device,
          details: { from: names.get(change.from) ?? null, to: names.get(change.to) ?? null },
        })
      }
    }
    return snapshot.id
  })

export const getSetting = <T>(db: Conn, key: string): T | undefined =>
  db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).get()?.value as
    | T
    | undefined

export const setSetting = (db: Conn, key: string, value: unknown) =>
  db
    .insert(settings)
    .values({ key, value, updatedAt: Date.now() })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: Date.now() } })
    .run()

/** Records the bridge state of a protocol and makes an event when it changes. */
export const storeBridgeState = (db: Db, protocol: string, online: boolean, ts: number) => {
  const key = `bridge:${protocol}`
  const before = getSetting<boolean>(db, key)
  if (before === online) return
  setSetting(db, key, online)
  if (before === undefined) return
  addEvent(db, {
    ts,
    kind: 'network',
    type: online ? 'bridge_online' : 'bridge_offline',
    protocol,
    deviceId: null,
  })
}

/** What the user set for this device alone */
export const setDeviceRules = (db: Db, deviceId: number, rules: DeviceRules) =>
  db
    .update(devices)
    .set({ rules })
    .where(eq(devices.id, deviceId))
    .returning({ id: devices.id })
    .get() !== undefined

/**
 * A name of the user's own, e.g. for Thread devices that only have an address, and the room; empty
 * clears it, undefined leaves it as it is
 */
export const nameDevice = (db: Db, deviceId: number, names: { name?: string; room?: string }) => {
  const orNull = (text: string | undefined) =>
    text === undefined ? undefined : text.trim() || null
  return (
    db
      .update(devices)
      .set({ customName: orNull(names.name), room: orNull(names.room) })
      .where(eq(devices.id, deviceId))
      .returning({ id: devices.id })
      .get() !== undefined
  )
}

/** What the user did, as an event among the others; it is no news to them, so nothing is sent */
export const addNote = (
  db: Db,
  note: { ts: number; text: string; deviceId: number | null },
): number => {
  const device =
    note.deviceId === null
      ? undefined
      : db.select().from(devices).where(eq(devices.id, note.deviceId)).get()
  return db
    .insert(events)
    .values({
      ts: note.ts,
      kind: 'note' satisfies EventKind,
      type: 'note',
      protocol: device?.protocol ?? null,
      deviceId: device?.id ?? null,
      details: { text: note.text },
      delivery: 'skipped',
    })
    .returning({ id: events.id })
    .get().id
}

export const deleteNote = (db: Db, id: number) =>
  db
    .delete(events)
    .where(and(eq(events.id, id), eq(events.kind, 'note')))
    .returning({ id: events.id })
    .get() !== undefined
