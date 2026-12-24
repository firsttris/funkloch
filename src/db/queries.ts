// Reads for the pages. The shaping into rows and numbers is done by the pure functions in
// src/core; these only fetch.
import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, notInArray, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { hourStart } from '~/core/rollup'
import { median } from '~/core/stats'
import { ROOT_ROLES } from '~/core/topology'
import type { Db } from './client'
import { counters, devices, events, hourly, links, samples, snapshots } from './schema'

export const displayName = (d: { name: string; customName: string | null }) =>
  d.customName ?? d.name

/** Devices with a signal of their own, i.e. no coordinators or border routers */
export const listedDevices = (db: Db) =>
  db
    .select()
    .from(devices)
    .where(and(isNull(devices.removedAt), notInArray(devices.role, ROOT_ROLES)))
    .all()

export const recentScores = (db: Db, since: number) => {
  const rows = db
    .select({ deviceId: samples.deviceId, score: samples.score })
    .from(samples)
    .where(gte(samples.ts, since))
    .all()
  // Appending in place: a copy per row grows with the square of a busy device's readings
  const byDevice = new Map<number, number[]>()
  for (const row of rows) {
    const list = byDevice.get(row.deviceId)
    if (list) list.push(row.score)
    else byDevice.set(row.deviceId, [row.score])
  }
  return byDevice
}

/** Hourly score medians since `since`, with the running hour computed from its samples. */
export const hourlyMedians = (db: Db, since: number, now: number) => {
  const rows = db
    .select({ deviceId: hourly.deviceId, hour: hourly.hour, median: hourly.median })
    .from(hourly)
    .where(and(gte(hourly.hour, hourStart(since)), sql`${hourly.median} is not null`))
    .orderBy(asc(hourly.hour))
    .all()
  const byDevice = new Map<number, { hour: number; median: number }[]>()
  for (const row of rows) {
    if (row.median === null) continue
    const point = { hour: row.hour, median: row.median }
    const list = byDevice.get(row.deviceId)
    if (list) list.push(point)
    else byDevice.set(row.deviceId, [point])
  }
  const running = hourStart(now)
  for (const [deviceId, scores] of recentScores(db, running)) {
    const value = median(scores)
    if (value === null) continue
    const list = (byDevice.get(deviceId) ?? []).filter((h) => h.hour !== running)
    byDevice.set(deviceId, [...list, { hour: running, median: value }])
  }
  return byDevice
}

/** The newest topology snapshot of a protocol */
export const latestSnapshot = (db: Db, protocol: string) =>
  db
    .select()
    .from(snapshots)
    .where(eq(snapshots.protocol, protocol))
    .orderBy(desc(snapshots.ts))
    .limit(1)
    .get()

/** Device id → name of its parent, from the newest snapshot of every protocol */
export const parentNames = (db: Db) => {
  const parent = alias(devices, 'parent')
  const protocols = db.selectDistinct({ protocol: snapshots.protocol }).from(snapshots).all()
  const ids = protocols.flatMap((p) => {
    const snapshot = latestSnapshot(db, p.protocol)
    return snapshot ? [snapshot.id] : []
  })
  if (ids.length === 0) return new Map<number, string>()
  const rows = db
    .select({ fromId: links.fromId, name: parent.name, customName: parent.customName })
    .from(links)
    .innerJoin(parent, eq(parent.id, links.toId))
    .where(and(inArray(links.snapshotId, ids), eq(links.parent, true)))
    .all()
  return new Map(rows.map((r) => [r.fromId, displayName(r)]))
}

/** Device id → its parent, from the last snapshot of a protocol up to `ts` */
export const parentsAt = (db: Db, protocol: string, ts: number) => {
  const snapshot = db
    .select({ id: snapshots.id })
    .from(snapshots)
    .where(and(eq(snapshots.protocol, protocol), lte(snapshots.ts, ts)))
    .orderBy(desc(snapshots.ts))
    .limit(1)
    .get()
  if (!snapshot) return new Map<number, number>()
  return new Map(
    db
      .select({ from: links.fromId, to: links.toId })
      .from(links)
      .where(and(eq(links.snapshotId, snapshot.id), eq(links.parent, true)))
      .all()
      .map((l) => [l.from, l.to]),
  )
}

type LatestSample = { raw: number; lqi: number | null; rssi: number | null; ts: number }

/**
 * The newest reading of a device. One lookup per device in the primary key instead of a
 * `group by device_id`, which reads the whole index: a million readings in two weeks.
 */
export const latestSample = (db: Db, deviceId: number) =>
  db
    .select({ raw: samples.raw, lqi: samples.lqi, rssi: samples.rssi, ts: samples.ts })
    .from(samples)
    .where(eq(samples.deviceId, deviceId))
    .orderBy(desc(samples.ts))
    .limit(1)
    .get()

export const latestSamples = (db: Db, deviceIds: readonly number[]) =>
  new Map(
    deviceIds.flatMap((id): [number, LatestSample][] => {
      const sample = latestSample(db, id)
      return sample ? [[id, sample]] : []
    }),
  )

export const deviceById = (db: Db, id: number) =>
  db.select().from(devices).where(eq(devices.id, id)).get()

export const rawSamples = (db: Db, deviceId: number, from: number) =>
  db
    .select({ ts: samples.ts, raw: samples.raw, score: samples.score })
    .from(samples)
    .where(and(eq(samples.deviceId, deviceId), gte(samples.ts, from)))
    .orderBy(asc(samples.ts))
    .all()

export const hourlyOf = (db: Db, deviceId: number, from: number) =>
  db
    .select()
    .from(hourly)
    .where(and(eq(hourly.deviceId, deviceId), gte(hourly.hour, hourStart(from))))
    .orderBy(asc(hourly.hour))
    .all()

/** Offline and online changes of a device in [from, to] and its state at `from` */
export const availabilityOf = (db: Db, deviceId: number, from: number, to: number) => {
  const offline = and(eq(events.deviceId, deviceId), eq(events.kind, 'offline'))
  const before = db
    .select({ type: events.type })
    .from(events)
    .where(and(offline, lt(events.ts, from)))
    .orderBy(desc(events.ts))
    .limit(1)
    .get()
  const changes = db
    .select({ ts: events.ts, type: events.type })
    .from(events)
    .where(and(offline, gte(events.ts, from), lt(events.ts, to)))
    .orderBy(asc(events.ts))
    .all()
    .map((e) => ({ ts: e.ts, online: e.type !== 'offline' }))
  return { onlineAtStart: before?.type !== 'offline', changes }
}

/** The parent of a device in each snapshot of its protocol since `from`, oldest first */
export const parentsOverTime = (db: Db, deviceId: number, protocol: string, from: number) =>
  db
    .all<{ ts: number; to_id: number | null }>(sql`
      select s.ts, l.to_id from snapshots s
      left join links l on l.snapshot_id = s.id and l.from_id = ${deviceId} and l.parent = 1
      where s.protocol = ${protocol} and s.ts >= ${from}
      order by s.ts`)
    .map((r) => ({ ts: r.ts, parent: r.to_id === null ? null : String(r.to_id) }))

export const linksOf = (db: Db, deviceId: number, snapshotId: number) => {
  const other = alias(devices, 'other')
  return db
    .select({
      fromId: links.fromId,
      toId: links.toId,
      lqi: links.lqi,
      rssi: links.rssi,
      parent: links.parent,
      otherId: other.id,
      name: other.name,
      customName: other.customName,
      role: other.role,
    })
    .from(links)
    .innerJoin(
      other,
      or(
        and(eq(links.fromId, deviceId), eq(other.id, links.toId)),
        and(eq(links.toId, deviceId), eq(other.id, links.fromId)),
      ),
    )
    .where(
      and(
        eq(links.snapshotId, snapshotId),
        or(eq(links.fromId, deviceId), eq(links.toId, deviceId)),
      ),
    )
    .all()
}

export const eventsOf = (db: Db, deviceId: number, limit = 20) =>
  db
    .select()
    .from(events)
    .where(eq(events.deviceId, deviceId))
    .orderBy(desc(events.ts), desc(events.id))
    .limit(limit)
    .all()

/** The newest events of a device, and every note since `from`: it marks its moment in the chart */
export const eventsWithNotes = (db: Db, deviceId: number, from: number) => {
  const newest = eventsOf(db, deviceId)
  const shown = newest.map((e) => e.id)
  const olderNotes = db
    .select()
    .from(events)
    .where(
      and(
        eq(events.deviceId, deviceId),
        eq(events.kind, 'note'),
        gte(events.ts, from),
        notInArray(events.id, shown),
      ),
    )
    .orderBy(desc(events.ts), desc(events.id))
    .all()
  return [...newest, ...olderNotes]
}

export const samplesSince = (db: Db, deviceId: number, from: number) =>
  db
    .select({ count: sql<number>`count(*)` })
    .from(samples)
    .where(and(eq(samples.deviceId, deviceId), gte(samples.ts, from)))
    .get()?.count ?? 0

/** Messages per hour from `from` on: the rollups, plus the running hour from its samples */
export const messagesPerHour = (db: Db, deviceId: number, from: number, now: number) => {
  const rows = hourlyOf(db, deviceId, from).map((h) => ({ hour: h.hour, value: h.count }))
  const running = hourStart(now)
  return [
    ...rows.filter((r) => r.hour !== running),
    { hour: running, value: samplesSince(db, deviceId, running) },
  ]
}

/** Snapshots of a protocol since `from`, oldest first */
export const snapshotsOf = (db: Db, protocol: string, from: number) =>
  db
    .select()
    .from(snapshots)
    .where(and(eq(snapshots.protocol, protocol), gte(snapshots.ts, from)))
    .orderBy(asc(snapshots.ts))
    .all()

export const linksOfSnapshot = (db: Db, snapshotId: number) =>
  db.select().from(links).where(eq(links.snapshotId, snapshotId)).all()

/** Every device of a protocol that is not removed, coordinators included */
export const devicesOfProtocol = (db: Db, protocol: string) =>
  db
    .select()
    .from(devices)
    .where(and(eq(devices.protocol, protocol), isNull(devices.removedAt)))
    .all()

/** Events since `from`, newest first, with the device's name and address */
export const eventsSince = (db: Db, from: number, kind: string | null, limit = 1000) =>
  db
    .select({
      id: events.id,
      ts: events.ts,
      kind: events.kind,
      type: events.type,
      protocol: events.protocol,
      details: events.details,
      deviceId: events.deviceId,
      name: devices.name,
      customName: devices.customName,
      address: devices.address,
    })
    .from(events)
    .leftJoin(devices, eq(devices.id, events.deviceId))
    .where(and(gte(events.ts, from), kind ? eq(events.kind, kind) : undefined))
    .orderBy(desc(events.ts), desc(events.id))
    .limit(limit)
    .all()

export const eventCounts = (db: Db, from: number) =>
  Object.fromEntries(
    db
      .select({ kind: events.kind, count: sql<number>`count(*)` })
      .from(events)
      .where(gte(events.ts, from))
      .groupBy(events.kind)
      .all()
      .map((r) => [r.kind, r.count]),
  )

/** Hourly cells of every device since `from` */
export const hourlyCells = (db: Db, from: number) =>
  db
    .select({
      deviceId: hourly.deviceId,
      hour: hourly.hour,
      median: hourly.median,
      offlineMinutes: hourly.offlineMinutes,
      count: hourly.count,
    })
    .from(hourly)
    .where(gte(hourly.hour, from))
    .all()

/** Events of one type since `from`, newest first */
export const eventsOfType = (db: Db, type: string, from: number) =>
  db
    .select()
    .from(events)
    .where(and(eq(events.type, type), gte(events.ts, from)))
    .orderBy(desc(events.ts))
    .all()

/** Every device that is not removed, for the names in the settings */
export const activeDevices = (db: Db) =>
  db
    .select()
    .from(devices)
    .where(isNull(devices.removedAt))
    .orderBy(asc(devices.protocol), asc(devices.name))
    .all()

/** Counter readings of a device since `from`, oldest first, with the last one before as a base */
export const countersOf = (db: Db, deviceId: number, from: number) => {
  const columns = {
    ts: counters.ts,
    unicast: counters.unicast,
    broadcast: counters.broadcast,
    errors: counters.errors,
  }
  const base = db
    .select(columns)
    .from(counters)
    .where(and(eq(counters.deviceId, deviceId), lt(counters.ts, from)))
    .orderBy(desc(counters.ts))
    .limit(1)
    .get()
  const since = db
    .select(columns)
    .from(counters)
    .where(and(eq(counters.deviceId, deviceId), gte(counters.ts, from)))
    .orderBy(asc(counters.ts))
    .all()
  return base ? [base, ...since] : since
}

/** Devices with counter readings since `from` */
export const devicesWithCounters = (db: Db, from: number) =>
  db
    .selectDistinct({ deviceId: counters.deviceId })
    .from(counters)
    .where(gte(counters.ts, from))
    .all()
    .map((r) => r.deviceId)
