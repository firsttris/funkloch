import { afterEach, describe, expect, test } from 'vitest'
import { DEFAULT_SETTINGS } from '~/core/settings'
import { HOUR, MINUTE } from '~/core/types'
import { devices, events } from '~/db/schema'
import { tempDb } from '~/db/test-db'
import { createLog } from '~/server/log'
import { startScheduler } from './scheduler'

let cleanup = () => {}
afterEach(() => cleanup())

const now = 1000 * HOUR

const firstTick = (listeningSince: (protocol: string) => number | null) => {
  const t = tempDb()
  cleanup = t.cleanup
  t.db
    .insert(devices)
    .values({
      protocol: 'zigbee',
      address: 'a',
      name: 'a',
      firstSeen: 0,
      lastSeen: now - 2 * HOUR,
      typicalInterval: 5 * MINUTE,
    })
    .run()
  startScheduler(
    t.db,
    createLog('silent'),
    () => DEFAULT_SETTINGS,
    {},
    () => now,
    listeningSince,
  )()
  return t.db.select({ type: events.type }).from(events).all()
}

describe('startScheduler', () => {
  test('a start after two hours of downtime makes no outages', () => {
    expect(firstTick(() => null)).toEqual([])
  })

  test('a device silent while Funkloch listened is offline', () => {
    expect(firstTick(() => now - HOUR)).toEqual([{ type: 'offline' }])
  })
})
