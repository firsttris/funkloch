import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '~/core/settings'
import { HOUR, MINUTE } from '~/core/types'
import { devices, events } from '~/db/schema'
import { addEvent, applyDevices } from '~/db/store'
import { tempDb } from '~/db/test-db'
import { runNotifications } from './notifier'

type Received = { path: string; headers: Record<string, string>; body: string }
const received: Received[] = []
let server: ReturnType<typeof Bun.serve>
let failWebhook = false

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url)
      if (url.pathname === '/hook' && failWebhook) return new Response('down', { status: 500 })
      received.push({
        path: url.pathname,
        headers: Object.fromEntries(request.headers),
        body: await request.text(),
      })
      return new Response('ok')
    },
  })
})
afterAll(() => server.stop(true))

let cleanup = () => {}
afterEach(() => {
  cleanup()
  received.length = 0
  failWebhook = false
})

const T0 = 1000 * HOUR

const setup = () => {
  const t = tempDb()
  cleanup = t.cleanup
  applyDevices(
    t.db,
    'zigbee',
    [
      {
        protocol: 'zigbee',
        address: '0xabc',
        name: 'Türsensor Garage',
        role: 'end_device',
        model: null,
        vendor: null,
        power: 'battery',
        networkAddress: null,
      },
    ],
    0,
  )
  const deviceId = t.db.select().from(devices).get()?.id ?? 0
  return { db: t.db, deviceId }
}

const withChannels = (): Settings => ({
  ...DEFAULT_SETTINGS,
  language: 'de',
  publicUrl: 'https://funkloch.example',
  channels: {
    ntfy: { server: `http://localhost:${server.port}`, topic: 'funk loch', token: 'secret' },
    webhook: { url: `http://localhost:${server.port}/hook` },
    mqtt: { enabled: false, topic: 'funkloch/events' },
  },
})

const deliveries = (db: ReturnType<typeof setup>['db']) =>
  db.select({ type: events.type, delivery: events.delivery }).from(events).all()

describe('runNotifications', () => {
  test('an offline device is reported after the wait, to ntfy and the webhook', async () => {
    const { db, deviceId } = setup()
    db.update(devices).set({ online: false }).run()
    addEvent(db, {
      ts: T0,
      kind: 'offline',
      type: 'offline',
      protocol: 'zigbee',
      deviceId,
      details: { reason: 'silent' },
    })

    expect(await runNotifications(db, T0 + 10 * MINUTE, withChannels(), null)).toEqual({
      sent: 0,
      skipped: 0,
      failed: 0,
    })
    expect(received).toEqual([])

    expect(await runNotifications(db, T0 + 61 * MINUTE, withChannels(), null)).toMatchObject({
      sent: 1,
    })
    const ntfy = received.find((r) => r.path === '/funk%20loch')
    expect(ntfy?.headers).toMatchObject({
      title: '=?UTF-8?B?T2ZmbGluZTogVMO8cnNlbnNvciBHYXJhZ2U=?=',
      priority: 'high',
      click: `https://funkloch.example/devices/${deviceId}`,
      authorization: 'Bearer secret',
    })
    expect(ntfy?.body).toBe('länger still als üblich')
    const hook = JSON.parse(received.find((r) => r.path === '/hook')?.body ?? '{}')
    expect(hook).toMatchObject({
      type: 'offline',
      kind: 'offline',
      device: { name: 'Türsensor Garage', address: '0xabc' },
    })
    expect(deliveries(db)).toEqual([{ type: 'offline', delivery: 'sent' }])
  })

  test('the way back online follows only a sent offline message', async () => {
    const { db, deviceId } = setup()
    db.update(devices).set({ online: false }).run()
    addEvent(db, { ts: T0, kind: 'offline', type: 'offline', protocol: 'zigbee', deviceId })
    await runNotifications(db, T0 + 61 * MINUTE, withChannels(), null)
    db.update(devices).set({ online: true }).run()
    addEvent(db, {
      ts: T0 + 70 * MINUTE,
      kind: 'offline',
      type: 'online',
      protocol: 'zigbee',
      deviceId,
    })
    await runNotifications(db, T0 + 71 * MINUTE, withChannels(), null)
    expect(deliveries(db)).toEqual([
      { type: 'offline', delivery: 'sent' },
      { type: 'online', delivery: 'sent' },
    ])
  })

  test('a short outage makes no message at all', async () => {
    const { db, deviceId } = setup()
    addEvent(db, { ts: T0, kind: 'offline', type: 'offline', protocol: 'zigbee', deviceId })
    addEvent(db, {
      ts: T0 + 5 * MINUTE,
      kind: 'offline',
      type: 'online',
      protocol: 'zigbee',
      deviceId,
    })
    await runNotifications(db, T0 + 6 * MINUTE, withChannels(), null)
    expect(received).toEqual([])
    expect(deliveries(db)).toEqual([
      { type: 'offline', delivery: 'skipped' },
      { type: 'online', delivery: 'skipped' },
    ])
  })

  test('the same event within an hour is sent once', async () => {
    const { db, deviceId } = setup()
    addEvent(db, {
      ts: T0,
      kind: 'signal',
      type: 'signal_weak',
      protocol: 'zigbee',
      deviceId,
      details: { value: 'LQI 30' },
    })
    addEvent(db, {
      ts: T0 + 20 * MINUTE,
      kind: 'signal',
      type: 'signal_weak',
      protocol: 'zigbee',
      deviceId,
    })
    await runNotifications(db, T0 + 21 * MINUTE, withChannels(), null)
    expect(deliveries(db).map((d) => d.delivery)).toEqual(['sent', 'skipped'])
  })

  test('one failing channel still counts as sent; all failing is tried again until too old', async () => {
    const { db, deviceId } = setup()
    failWebhook = true
    addEvent(db, { ts: T0, kind: 'signal', type: 'trend_down', protocol: 'zigbee', deviceId })
    await runNotifications(db, T0 + MINUTE, withChannels(), null)
    expect(deliveries(db)).toEqual([{ type: 'trend_down', delivery: 'sent' }])

    const onlyHook = withChannels()
    onlyHook.channels.ntfy.topic = ''
    addEvent(db, {
      ts: T0 + 2 * HOUR,
      kind: 'signal',
      type: 'pattern',
      protocol: 'zigbee',
      deviceId,
    })
    await runNotifications(db, T0 + 2 * HOUR + MINUTE, onlyHook, null)
    expect(deliveries(db).at(-1)).toEqual({ type: 'pattern', delivery: 'retry' })
    await runNotifications(db, T0 + 9 * HOUR, onlyHook, null)
    expect(deliveries(db).at(-1)).toEqual({ type: 'pattern', delivery: 'failed' })
  })

  test('a message the channel did not take goes out once it is back', async () => {
    const { db, deviceId } = setup()
    failWebhook = true
    const onlyHook = withChannels()
    onlyHook.channels.ntfy.topic = ''
    addEvent(db, { ts: T0, kind: 'signal', type: 'signal_weak', protocol: 'zigbee', deviceId })
    await runNotifications(db, T0 + MINUTE, onlyHook, null)
    failWebhook = false
    expect(await runNotifications(db, T0 + 2 * MINUTE, onlyHook, null)).toMatchObject({ sent: 1 })
    expect(received).toHaveLength(1)
    expect(deliveries(db)).toEqual([{ type: 'signal_weak', delivery: 'sent' }])
  })

  test('a recovery waits for its message that is still being retried', async () => {
    const { db, deviceId } = setup()
    failWebhook = true
    const onlyHook = withChannels()
    onlyHook.channels.ntfy.topic = ''
    const signal = (ts: number, type: string) =>
      addEvent(db, { ts, kind: 'signal', type, protocol: 'zigbee', deviceId })
    signal(T0, 'signal_weak')
    signal(T0 + 1, 'tx_errors_high')
    await runNotifications(db, T0 + MINUTE, onlyHook, null)
    signal(T0 + 30 * MINUTE, 'signal_recovered')
    signal(T0 + 30 * MINUTE, 'tx_errors_normal')
    await runNotifications(db, T0 + 31 * MINUTE, onlyHook, null)
    failWebhook = false
    await runNotifications(db, T0 + 60 * MINUTE, onlyHook, null)
    // Without the recoveries the user would be left with alarms that are long over
    expect(received.map((r) => JSON.parse(r.body).type)).toEqual([
      'signal_weak',
      'tx_errors_high',
      'signal_recovered',
      'tx_errors_normal',
    ])
  })

  test('a run ends after three failures in a row, the rest stays pending', async () => {
    const { db } = setup()
    failWebhook = true
    const onlyHook = withChannels()
    onlyHook.channels.ntfy.topic = ''
    for (let i = 0; i < 5; i++)
      addEvent(db, {
        ts: T0 + i,
        kind: 'network',
        type: 'channel_busy',
        protocol: 'zigbee',
        deviceId: null,
      })
    await runNotifications(db, T0 + MINUTE, onlyHook, null)
    expect(deliveries(db).map((d) => d.delivery)).toEqual(['retry', 'retry', 'retry', null, null])
  })

  test('without any channel everything is skipped', async () => {
    const { db, deviceId } = setup()
    addEvent(db, { ts: T0, kind: 'signal', type: 'signal_weak', protocol: 'zigbee', deviceId })
    expect(await runNotifications(db, T0 + MINUTE, DEFAULT_SETTINGS, null)).toEqual({
      sent: 0,
      skipped: 1,
      failed: 0,
    })
  })

  test('MQTT publishes the event as JSON on the topic, in English when set', async () => {
    const { db, deviceId } = setup()
    const published: { topic: string; payload: string }[] = []
    const settings = { ...withChannels(), language: 'en' as const }
    settings.channels = {
      ...settings.channels,
      ntfy: { ...settings.channels.ntfy, topic: '' },
      webhook: { url: '' },
      mqtt: { enabled: true, topic: 'funkloch/events' },
    }
    addEvent(db, {
      ts: T0,
      kind: 'network',
      type: 'device_added',
      protocol: 'zigbee',
      deviceId,
      details: { role: 'router' },
    })
    await runNotifications(db, T0 + MINUTE, settings, async (topic, payload) => {
      published.push({ topic, payload })
    })
    expect(published).toHaveLength(1)
    expect(published[0]?.topic).toBe('funkloch/events')
    expect(JSON.parse(published[0]?.payload ?? '{}')).toMatchObject({
      type: 'device_added',
      title: 'Joined the network: Türsensor Garage',
      message: 'Router',
    })
  })
})
