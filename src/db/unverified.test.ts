import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, test } from 'vitest'
import { type DeviceInfo, HOUR, type Measurement, MINUTE } from '~/core/types'
import { availabilityOf } from './queries'
import { checkReachability } from './reachability'
import { devices, events } from './schema'
import { applyDevices, storeBatch, storeTopology } from './store'
import { tempDb } from './test-db'
import { storeUnanswered } from './unverified'

const T0 = Date.UTC(2026, 11, 1)
const ROUTER = 'b800000000000001'
const OTHER = 'c000000000000002'
const CHILD = '7af6105c32c0a84e'

const thread = (address: string, role: DeviceInfo['role']): DeviceInfo => ({
  protocol: 'thread',
  address,
  name: address,
  role,
  model: null,
  vendor: null,
  power: role === 'router' ? 'mains' : 'battery',
  networkAddress: null,
})

const heard = (address: string, ts: number): Measurement => ({
  protocol: 'thread',
  address,
  ts,
  score: 70,
  raw: -70,
  lqi: 3,
  rssi: -70,
  battery: null,
  source: 'diagnostic',
})

let cleanup = () => {}
afterEach(() => cleanup())

/** A sleepy child of ROUTER, heard every 5 min for an hour, so it has a usual interval */
const setup = () => {
  const t = tempDb()
  cleanup = t.cleanup
  const db = t.db
  applyDevices(
    db,
    'thread',
    [thread(ROUTER, 'router'), thread(OTHER, 'router'), thread(CHILD, 'sleepy_end_device')],
    T0,
    false,
  )
  storeBatch(
    db,
    Array.from({ length: 12 }, (_, i) => heard(CHILD, T0 + i * 5 * MINUTE)),
    [],
  )
  db.update(devices)
    .set({ typicalInterval: 5 * MINUTE })
    .where(eq(devices.address, CHILD))
    .run()
  storeTopology(db, {
    protocol: 'thread',
    ts: T0 + HOUR,
    links: [{ from: CHILD, to: ROUTER, lqi: 3, rssi: -70, parent: true }],
  })
  return db
}

const child = (db: ReturnType<typeof setup>) =>
  db.select().from(devices).where(eq(devices.address, CHILD)).get()

describe('a child whose parent does not answer the diagnostics', () => {
  test('is unverified, not offline, and shows no outage', () => {
    const db = setup()
    const run = T0 + 2 * HOUR
    storeUnanswered(db, 'thread', [ROUTER], run)
    expect(child(db)?.unverifiedSince).toBe(run)
    checkReachability(db, T0 + 5 * HOUR)
    expect(child(db)?.online).toBe(true)
    expect(db.select().from(events).all()).toEqual([])
  })

  test('is checked again once its parent answers, and then its silence counts', () => {
    const db = setup()
    storeUnanswered(db, 'thread', [ROUTER], T0 + 2 * HOUR)
    storeUnanswered(db, 'thread', [], T0 + 3 * HOUR)
    expect(child(db)?.unverifiedSince).toBeNull()
    checkReachability(db, T0 + 3 * HOUR)
    expect(child(db)?.online).toBe(false)
  })

  test('is checked again when it is heard', () => {
    const db = setup()
    storeUnanswered(db, 'thread', [ROUTER], T0 + 2 * HOUR)
    storeBatch(db, [heard(CHILD, T0 + 2 * HOUR + MINUTE)], [])
    expect(child(db)?.unverifiedSince).toBeNull()
  })

  test('another router not answering, or a child heard in the run, changes nothing', () => {
    const db = setup()
    storeUnanswered(db, 'thread', [OTHER], T0 + 2 * HOUR)
    expect(child(db)?.unverifiedSince).toBeNull()
    storeBatch(db, [heard(CHILD, T0 + 2 * HOUR + MINUTE)], [])
    storeUnanswered(db, 'thread', [ROUTER], T0 + 2 * HOUR)
    expect(child(db)?.unverifiedSince).toBeNull()
  })

  test('an outage it was already in ends as "unverified", and counts as no outage from then', () => {
    const db = setup()
    checkReachability(db, T0 + 3 * HOUR)
    expect(child(db)?.online).toBe(false)
    storeUnanswered(db, 'thread', [ROUTER], T0 + 3 * HOUR + MINUTE)
    checkReachability(db, T0 + 3 * HOUR + 2 * MINUTE)
    expect(child(db)?.online).toBe(true)
    expect(db.select({ type: events.type }).from(events).all()).toEqual([
      { type: 'offline' },
      { type: 'unverified' },
    ])
    const id = child(db)?.id as number
    const availability = availabilityOf(db, id, T0, T0 + 4 * HOUR)
    expect(availability.changes.map((c) => c.online)).toEqual([false, true])
  })
})
