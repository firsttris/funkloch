import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, test } from 'vitest'
import type { DeviceInfo, Measurement } from '~/core/types'
import { detectBattery } from './detect'
import { mergeDevices, removeDevice } from './merge'
import { listedDevices } from './queries'
import { counters, devices, events, hourly, links, samples } from './schema'
import { applyDevices, nameDevice, storeBatch, storeCounters, storeTopology } from './store'
import { tempDb } from './test-db'

const thread = (
  address: string,
  hardwareAddress: string | null = null,
  role: DeviceInfo['role'] = 'sleepy_end_device',
): DeviceInfo => ({
  protocol: 'thread',
  address,
  name: address,
  role,
  model: null,
  vendor: null,
  power: 'battery',
  networkAddress: null,
  hardwareAddress,
})

const sample = (address: string, ts: number): Measurement => ({
  protocol: 'thread',
  address,
  ts,
  score: 80,
  raw: -60,
  lqi: 3,
  rssi: -60,
  battery: null,
  source: 'diagnostic',
})

let cleanup = () => {}
afterEach(() => cleanup())
const setup = () => {
  const t = tempDb()
  cleanup = t.cleanup
  return t.db
}

const row = (db: ReturnType<typeof setup>, address: string) =>
  db.select().from(devices).where(eq(devices.address, address)).get()

const EUI = '9035eafffef3e09c'

test('name and room are set apart; empty clears, undefined leaves', () => {
  const db = setup()
  applyDevices(db, 'thread', [thread('aaaa000000000001')], 1, false)
  const id = row(db, 'aaaa000000000001')?.id ?? 0
  nameDevice(db, id, { name: 'Fenster', room: ' Bad ' })
  expect(row(db, 'aaaa000000000001')).toMatchObject({ customName: 'Fenster', room: 'Bad' })
  nameDevice(db, id, { name: '' })
  expect(row(db, 'aaaa000000000001')).toMatchObject({ customName: null, room: 'Bad' })
})

describe('a device under a new address with the same EUI-64', () => {
  test('takes over the old entry: history, own name, no second device', () => {
    const db = setup()
    applyDevices(
      db,
      'thread',
      [thread('aaaa000000000001', EUI), thread('router00000000001')],
      1,
      false,
    )
    const old = row(db, 'aaaa000000000001')
    if (!old) throw new Error('missing')
    nameDevice(db, old.id, { name: 'Fenster Bad' })
    storeBatch(db, [sample('aaaa000000000001', 10)], [])

    applyDevices(db, 'thread', [thread('bbbb000000000002', EUI)], 20, false)

    expect(row(db, 'aaaa000000000001')).toBeUndefined()
    const moved = row(db, 'bbbb000000000002')
    expect(moved).toMatchObject({ id: old.id, customName: 'Fenster Bad', removedAt: null })
    expect(db.select().from(samples).where(eq(samples.deviceId, old.id)).all()).toHaveLength(1)
    const types = db.select({ type: events.type, details: events.details }).from(events).all()
    expect(types).toEqual([
      { type: 'address_changed', details: { from: 'aaaa000000000001', to: 'bbbb000000000002' } },
    ])
  })

  test('is merged into the new entry when the new address got one first', () => {
    const db = setup()
    applyDevices(
      db,
      'thread',
      [thread('aaaa000000000001', EUI), thread('router00000000001')],
      1,
      false,
    )
    // the EUI-64 of the new address is only known later (from a diagnostic)
    applyDevices(db, 'thread', [thread('bbbb000000000002')], 2, false)
    const old = row(db, 'aaaa000000000001')
    const fresh = row(db, 'bbbb000000000002')
    if (!old || !fresh) throw new Error('missing')
    nameDevice(db, old.id, { name: 'Fenster Bad' })
    storeBatch(db, [sample('aaaa000000000001', 10), sample('bbbb000000000002', 30)], [])

    applyDevices(db, 'thread', [thread('bbbb000000000002', EUI)], 40, false)

    expect(row(db, 'aaaa000000000001')).toBeUndefined()
    expect(row(db, 'bbbb000000000002')).toMatchObject({
      id: fresh.id,
      customName: 'Fenster Bad',
      hardwareAddress: EUI,
      firstSeen: 1,
      lastSeen: 30,
    })
    expect(db.select().from(samples).where(eq(samples.deviceId, fresh.id)).all()).toHaveLength(2)
  })

  test('an unknown EUI-64 never clears a known one, and other devices stay apart', () => {
    const db = setup()
    applyDevices(
      db,
      'thread',
      [thread('aaaa000000000001', EUI), thread('cccc000000000003')],
      1,
      false,
    )
    applyDevices(db, 'thread', [thread('aaaa000000000001', null)], 2, false)
    expect(row(db, 'aaaa000000000001')?.hardwareAddress).toBe(EUI)
    applyDevices(db, 'thread', [thread('dddd000000000004', 'a0b1c2d3e4f50617')], 3, false)
    expect(
      listedDevices(db)
        .map((d) => d.address)
        .sort(),
    ).toEqual(['aaaa000000000001', 'cccc000000000003', 'dddd000000000004'])
  })
})

describe('mergeDevices', () => {
  test('moves samples, hourly values, counters, events and links; the newer entry wins a clash', () => {
    const db = setup()
    applyDevices(
      db,
      'thread',
      [
        thread('old0000000000001'),
        thread('new0000000000002'),
        thread('rtr0000000000003', null, 'router'),
      ],
      1,
      false,
    )
    const [old, fresh, router] = ['old0000000000001', 'new0000000000002', 'rtr0000000000003'].map(
      (a) => row(db, a)?.id as number,
    )
    storeBatch(db, [sample('old0000000000001', 10), sample('new0000000000002', 20)], [])
    db.insert(hourly)
      .values({ deviceId: old as number, hour: 0, median: 50, count: 1 })
      .run()
    db.insert(hourly)
      .values({ deviceId: fresh as number, hour: 0, median: 90, count: 1 })
      .run()
    storeCounters(db, {
      protocol: 'thread',
      address: 'old0000000000001',
      ts: 10,
      unicast: 1,
      broadcast: 1,
      errors: 0,
    })
    storeTopology(db, {
      protocol: 'thread',
      ts: 10,
      links: [
        { from: 'old0000000000001', to: 'rtr0000000000003', lqi: 3, rssi: -60, parent: true },
      ],
    })
    db.insert(events)
      .values({ ts: 10, kind: 'offline', type: 'offline', protocol: 'thread', deviceId: old })
      .run()

    expect(mergeDevices(db, old as number, fresh as number)).toBe(true)

    expect(
      db
        .select()
        .from(devices)
        .where(eq(devices.id, old as number))
        .get(),
    ).toBeUndefined()
    expect(
      db
        .select()
        .from(samples)
        .where(eq(samples.deviceId, fresh as number))
        .all(),
    ).toHaveLength(2)
    expect(
      db
        .select()
        .from(hourly)
        .where(eq(hourly.deviceId, fresh as number))
        .all(),
    ).toEqual([expect.objectContaining({ hour: 0, median: 90 })])
    expect(
      db
        .select()
        .from(counters)
        .where(eq(counters.deviceId, fresh as number))
        .all(),
    ).toHaveLength(1)
    expect(db.select({ from: links.fromId, to: links.toId }).from(links).all()).toEqual([
      { from: fresh, to: router },
    ])
    expect(db.select({ id: events.deviceId }).from(events).all()).toEqual([{ id: fresh }])
  })

  test('a low battery that was reported is not reported again after the merge', () => {
    const db = setup()
    applyDevices(db, 'thread', [thread('aaaa000000000001'), thread('bbbb000000000002')], 1, false)
    storeBatch(db, [{ ...sample('aaaa000000000001', 10), battery: 10 }], [])
    expect(detectBattery(db, 20, 15)).toBe(1)
    const old = row(db, 'aaaa000000000001')?.id as number
    const fresh = row(db, 'bbbb000000000002')?.id as number
    mergeDevices(db, old, fresh)
    expect(row(db, 'bbbb000000000002')?.battery).toBe(10)
    expect(detectBattery(db, 30, 15)).toBe(0)
  })

  test('refuses devices of different protocols and a device with itself', () => {
    const db = setup()
    applyDevices(db, 'thread', [thread('aaaa000000000001')], 1)
    applyDevices(db, 'zigbee', [{ ...thread('0x01'), protocol: 'zigbee' }], 1)
    const a = row(db, 'aaaa000000000001')?.id as number
    const b = row(db, '0x01')?.id as number
    expect(mergeDevices(db, a, b)).toBe(false)
    expect(mergeDevices(db, a, a)).toBe(false)
    expect(listedDevices(db)).toHaveLength(2)
  })
})

describe('removeDevice', () => {
  test('hides the device until its protocol lists it again', () => {
    const db = setup()
    applyDevices(db, 'thread', [thread('aaaa000000000001'), thread('bbbb000000000002')], 1, false)
    const id = row(db, 'aaaa000000000001')?.id as number
    expect(removeDevice(db, id, 5)).toBe(true)
    expect(listedDevices(db).map((d) => d.address)).toEqual(['bbbb000000000002'])
    applyDevices(db, 'thread', [thread('aaaa000000000001')], 6, false)
    expect(listedDevices(db)).toHaveLength(2)
    expect(removeDevice(db, 9999, 7)).toBe(false)
  })
})
