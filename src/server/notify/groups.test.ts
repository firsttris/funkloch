import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, test } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '~/core/settings'
import { HOUR, MINUTE } from '~/core/types'
import { devices, events } from '~/db/schema'
import { addEvent, applyDevices, setDeviceRules, storeTopology } from '~/db/store'
import { tempDb } from '~/db/test-db'
import { runNotifications } from './notifier'

let cleanup = () => {}
afterEach(() => cleanup())

const T0 = 1000 * HOUR
const NAMES = ['coordinator', 'socket', 'a', 'b', 'c', 'other']

const link = (from: string, to: string) => ({ from, to, lqi: 100, rssi: null, parent: true })

/** A coordinator, a socket with a, b and c behind it, and a device of its own */
const setup = () => {
  const t = tempDb()
  cleanup = t.cleanup
  applyDevices(
    t.db,
    'zigbee',
    NAMES.map((name) => ({
      protocol: 'zigbee',
      address: name,
      name: name.toUpperCase(),
      role: name === 'coordinator' ? 'coordinator' : name === 'socket' ? 'router' : 'end_device',
      model: null,
      vendor: null,
      power: 'battery' as const,
      networkAddress: null,
    })),
    0,
  )
  storeTopology(t.db, {
    protocol: 'zigbee',
    ts: T0 - HOUR,
    links: [
      link('socket', 'coordinator'),
      link('other', 'coordinator'),
      ...['a', 'b', 'c'].map((name) => link(name, 'socket')),
    ],
  })
  const ids = new Map(
    t.db
      .select()
      .from(devices)
      .all()
      .map((d) => [d.address, d.id]),
  )
  const id = (name: string) => ids.get(name) ?? 0
  const turn = (name: string, online: boolean, ts: number) => {
    t.db
      .update(devices)
      .set({ online })
      .where(eq(devices.id, id(name)))
      .run()
    addEvent(t.db, {
      ts,
      kind: 'offline',
      type: online ? 'online' : 'offline',
      protocol: 'zigbee',
      deviceId: id(name),
      details: { reason: 'silent', lastSeen: ts - 30 * MINUTE },
    })
  }
  const sent: { title: string; message: string; type: string; devices?: { name: string }[] }[] = []
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    language: 'de',
    channels: { ...DEFAULT_SETTINGS.channels, mqtt: { enabled: true, topic: 't' } },
  }
  const run = (now: number, fail = false) =>
    runNotifications(t.db, now, settings, async (_topic, payload) => {
      if (fail) throw new Error('down')
      sent.push(JSON.parse(payload))
    })
  const deliveries = () =>
    t.db
      .select({ delivery: events.delivery })
      .from(events)
      .where(eq(events.kind, 'offline'))
      .all()
      .map((e) => e.delivery)
  return { db: t.db, id, turn, run, sent, deliveries }
}

describe('many devices at once', () => {
  test('one message names the router, and takes those along that still wait', async () => {
    const { turn, run, sent, deliveries } = setup()
    turn('socket', false, T0)
    for (const [i, name] of ['a', 'b', 'c'].entries()) turn(name, false, T0 + (i + 1) * 10 * MINUTE)
    await run(T0 + 59 * MINUTE)
    expect(sent).toEqual([])
    await run(T0 + 61 * MINUTE)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({
      type: 'offline_many',
      title: '4 Geräte offline',
      message: 'SOCKET und alle dahinter: A, B, C',
      cause: { name: 'SOCKET' },
    })
    expect(deliveries()).toEqual(['sent', 'sent', 'sent', 'sent'])
    await run(T0 + 2 * HOUR)
    expect(sent).toHaveLength(1)
  })

  test('a map made during the outage does not hide the cause', async () => {
    const { db, turn, run, sent } = setup()
    for (const name of ['a', 'b', 'c']) turn(name, false, T0)
    storeTopology(db, {
      protocol: 'zigbee',
      ts: T0 + 10 * MINUTE,
      links: [link('other', 'coordinator')],
    })
    await run(T0 + 61 * MINUTE)
    expect(sent.map((s) => s.message)).toEqual(['alle hinter SOCKET: A, B, C'])
  })

  test('without a cause in common the names are listed; back online is one message too', async () => {
    const { turn, run, sent } = setup()
    for (const name of ['a', 'b', 'other']) turn(name, false, T0)
    await run(T0 + 61 * MINUTE)
    for (const name of ['a', 'b', 'other']) turn(name, true, T0 + 70 * MINUTE)
    await run(T0 + 71 * MINUTE)
    expect(sent.map((s) => [s.title, s.message])).toEqual([
      ['3 Geräte offline', 'A, B, OTHER'],
      ['3 Geräte wieder online', 'A, B, OTHER'],
    ])
  })

  test('a group no channel took is tried again as a whole', async () => {
    const { turn, run, sent, deliveries } = setup()
    for (const name of ['a', 'b', 'c']) turn(name, false, T0)
    await run(T0 + 61 * MINUTE, true)
    expect(deliveries()).toEqual(['retry', 'retry', 'retry'])
    await run(T0 + 62 * MINUTE)
    expect(sent).toHaveLength(1)
    expect(deliveries()).toEqual(['sent', 'sent', 'sent'])
  })
})

describe('rules of a single device', () => {
  test('a muted device sends nothing and is not counted in a group', async () => {
    const { db, id, turn, run, sent, deliveries } = setup()
    setDeviceRules(db, id('c'), { mode: 'muted', offlineMinutes: null, weak: null })
    for (const name of ['a', 'b', 'c']) turn(name, false, T0)
    await run(T0 + 61 * MINUTE)
    expect(sent.map((s) => s.title)).toEqual(['Offline: A', 'Offline: B'])
    expect(deliveries()).toEqual(['sent', 'sent', 'skipped'])
  })

  test('its own wait decides when it is reported', async () => {
    const { db, id, turn, run, sent } = setup()
    setDeviceRules(db, id('a'), { mode: 'normal', offlineMinutes: 10, weak: null })
    setDeviceRules(db, id('b'), { mode: 'normal', offlineMinutes: 1440, weak: null })
    turn('a', false, T0)
    turn('b', false, T0)
    await run(T0 + 11 * MINUTE)
    expect(sent.map((s) => s.title)).toEqual(['Offline: A'])
    await run(T0 + 5 * HOUR)
    expect(sent).toHaveLength(1)
    await run(T0 + 24 * HOUR + MINUTE)
    expect(sent.map((s) => s.title)).toEqual(['Offline: A', 'Offline: B'])
  })
})
