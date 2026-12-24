import { and, asc, desc, eq, gte, inArray } from 'drizzle-orm'
import { notifyRulesFor, rulesOf } from '~/core/device-rules'
import { DEDUPE_WINDOW, type Decision, decide, dedupeKey, hasChannel, tooOld } from '~/core/notify'
import type { Settings } from '~/core/settings'
import type { Db } from '~/db/client'
import { events } from '~/db/schema'
import type { Log } from '../log'
import { type MqttPublisher, sendAll } from './channels'
import { eventGroups } from './groups'
import { groupNotification, type Notification, notification } from './message'
import { type PendingRow, pendingEvents } from './pending'

const latestDeliveryPerDevice = (db: Db, type: string) => {
  const rows = db
    .select({ deviceId: events.deviceId, delivery: events.delivery })
    .from(events)
    .where(eq(events.type, type))
    .orderBy(asc(events.ts), asc(events.id))
    .all()
  const latest = new Map<number, string | null>()
  for (const row of rows) if (row.deviceId !== null) latest.set(row.deviceId, row.delivery)
  return new Set([...latest].filter(([, delivery]) => delivery === 'sent').map(([id]) => id))
}

const history = (db: Db, now: number) => {
  const sent = db
    .select({ type: events.type, deviceId: events.deviceId, ts: events.ts })
    .from(events)
    .where(and(eq(events.delivery, 'sent'), gte(events.ts, now - 2 * DEDUPE_WINDOW)))
    .orderBy(desc(events.ts))
    .all()
  const lastSent = new Map<string, number>()
  for (const row of sent) if (!lastSent.has(dedupeKey(row))) lastSent.set(dedupeKey(row), row.ts)
  return {
    lastSent,
    offlineSent: latestDeliveryPerDevice(db, 'offline'),
    weakSent: latestDeliveryPerDevice(db, 'signal_weak'),
    txErrorsSent: latestDeliveryPerDevice(db, 'tx_errors_high'),
    /** Filled by the run: what no channel took */
    retrying: new Set<string>(),
  }
}

type Past = ReturnType<typeof history>

/** Keeps the history up to date within a run: what comes later must know what was sent */
const remember = (past: Past, event: PendingRow, sent: boolean) => {
  if (sent) past.lastSent.set(dedupeKey(event), event.ts)
  const followed = {
    offline: past.offlineSent,
    signal_weak: past.weakSent,
    tx_errors_high: past.txErrorsSent,
  }[event.type]
  if (event.deviceId === null || !followed) return
  if (sent) followed.add(event.deviceId)
  else followed.delete(event.deviceId)
}

const HIGH_PRIORITY = new Set(['offline', 'signal_weak', 'bridge_offline'])

/** This many events in a row that no channel took end a run: the network is down, not one event */
const GIVE_UP_AFTER = 3

const mark = (db: Db, ids: number[], delivery: string) => {
  if (ids.length > 0) db.update(events).set({ delivery }).where(inArray(events.id, ids)).run()
}

const decideWith =
  (settings: Settings, past: Past, now: number) =>
  (event: PendingRow): Decision =>
    rulesOf(event.rules).mode !== 'normal'
      ? 'skip'
      : decide(
          { ...event, deviceOnline: event.online },
          notifyRulesFor(settings.rules, event.rules),
          past,
          now,
        )

const singleNote = (event: PendingRow, { language, publicUrl }: Settings) =>
  notification(
    {
      ...event,
      details: event.details ?? {},
      device: event.address
        ? { name: event.customName ?? event.name ?? event.address, address: event.address }
        : null,
    },
    language,
    publicUrl,
  )

/** True when at least one channel took it */
const deliver = async (
  note: Notification,
  type: string,
  eventId: number,
  settings: Settings,
  publish: MqttPublisher | null,
  log?: Log,
) => {
  const priority = HIGH_PRIORITY.has(type) ? 'high' : 'default'
  const results = await sendAll(settings.channels, note, publish, priority)
  for (const failure of results.filter((r) => !r.ok)) {
    log?.warn(
      { channel: failure.channel, error: failure.error, event: eventId },
      'notification failed',
    )
  }
  return results.some((r) => r.ok)
}

/**
 * Works off the pending events: sends what the rules allow, marks the rest skipped, leaves an
 * offline event waiting until its time is up. Many devices offline or back at once are one message.
 * An event no channel took is tried again every run (delivery 'retry') until it is too old, then
 * it is failed. Without any channel everything is skipped.
 */
export const runNotifications = async (
  db: Db,
  now: number,
  settings: Settings,
  publish: MqttPublisher | null,
  log?: Log,
) => {
  const pending = pendingEvents(db)
  const counts = { sent: 0, skipped: 0, failed: 0 }
  if (pending.length === 0) return counts
  if (!hasChannel(settings.channels)) {
    mark(
      db,
      pending.map((e) => e.id),
      'skipped',
    )
    return { ...counts, skipped: pending.length }
  }

  const past = history(db, now)
  const decision = decideWith(settings, past, now)
  const groups = eventGroups(db, pending, decision)
  const done = new Set<number>()
  let failedInARow = 0

  for (const event of pending) {
    if (failedInARow >= GIVE_UP_AFTER) break
    if (done.has(event.id)) continue
    const group = groups.get(event.id)
    const next = group ? 'send' : decision(event)
    if (next === 'wait') continue
    if (next === 'skip') {
      const rules = notifyRulesFor(settings.rules, event.rules)
      const outcome = event.delivery === 'retry' && tooOld(event, rules, now) ? 'failed' : 'skipped'
      mark(db, [event.id], outcome)
      counts[outcome]++
      remember(past, event, false)
      continue
    }
    const members = group?.members ?? [event]
    const ids = members.map((e) => e.id)
    for (const id of ids) done.add(id)
    const note = group
      ? groupNotification(group, settings.language, settings.publicUrl)
      : singleNote(event, settings)
    const ok = await deliver(note, event.type, event.id, settings, publish, log)
    mark(db, ids, ok ? 'sent' : 'retry')
    failedInARow = ok ? 0 : failedInARow + 1
    if (!ok) {
      for (const member of members) past.retrying.add(dedupeKey(member))
      continue
    }
    counts.sent++
    for (const member of members) remember(past, member, true)
  }
  return counts
}
