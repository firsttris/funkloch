// Which events become notifications, and when: pure decisions over an event, the rules and what
// was sent before.
import type { Settings } from './settings'
import { HOUR, MINUTE } from './types'

export type Decision = 'send' | 'skip' | 'wait'

export type PendingEvent = {
  id: number
  ts: number
  type: string
  deviceId: number | null
  /** The device is online now; null for events without a device */
  deviceOnline: boolean | null
}

export type History = {
  /** `${type}:${deviceId}` → time of the last sent notification */
  lastSent: ReadonlyMap<string, number>
  /** Devices whose latest offline event was sent */
  offlineSent: ReadonlySet<number>
  /** Devices whose latest weak-signal event was sent */
  weakSent: ReadonlySet<number>
  /** Devices whose latest transmit-error event was sent */
  txErrorsSent: ReadonlySet<number>
  /** `${type}:${deviceId}` of the events no channel took yet; they are tried again */
  retrying?: ReadonlySet<string>
}

/** The end of a state → the event that began it */
const OPENING: Record<string, string> = {
  signal_recovered: 'signal_weak',
  tx_errors_normal: 'tx_errors_high',
}

type RuleKey = keyof Settings['rules']

const RULE: Record<string, RuleKey> = {
  offline: 'offline',
  online: 'offline',
  unverified: 'offline',
  signal_weak: 'signal',
  signal_recovered: 'signal',
  trend_down: 'trend',
  pattern: 'pattern',
  battery_low: 'battery',
  tx_errors_high: 'transmit',
  tx_errors_normal: 'transmit',
  parent_changed: 'topology',
  role_changed: 'topology',
  device_added: 'network',
  device_removed: 'network',
  address_changed: 'network',
  bridge_offline: 'network',
  bridge_online: 'network',
  channel_busy: 'network',
}

/** The same event of the same device is sent at most once in this time */
export const DEDUPE_WINDOW = HOUR
/** Older events are not sent any more (after a restart, or when a channel is set up later) */
export const MAX_AGE = 6 * HOUR

/** Past the time an event may still be sent; an offline event waits first, so it has longer */
export const tooOld = (event: { ts: number }, rules: Settings['rules'], now: number) =>
  now - event.ts > Math.max(MAX_AGE, rules.offline.minutes * MINUTE + HOUR)

export const dedupeKey = (event: { type: string; deviceId: number | null }) =>
  `${event.type}:${event.deviceId ?? '-'}`

export const decide = (
  event: PendingEvent,
  rules: Settings['rules'],
  history: History,
  now: number,
): Decision => {
  const key = RULE[event.type]
  if (!key || !rules[key].enabled) return 'skip'
  const offlineWait = rules.offline.minutes * MINUTE
  if (tooOld(event, rules, now)) return 'skip'

  if (event.type === 'offline') {
    // Back online before the wait was over: not worth a message
    if (event.deviceOnline === true) return 'skip'
    if (now - event.ts < offlineWait) return 'wait'
  }
  if (
    (event.type === 'online' || event.type === 'unverified') &&
    (event.deviceId === null || !history.offlineSent.has(event.deviceId))
  )
    return 'skip'
  // The end is told after the beginning, which is still being tried
  const opening = OPENING[event.type]
  if (opening && history.retrying?.has(dedupeKey({ ...event, type: opening }))) return 'wait'
  if (
    event.type === 'signal_recovered' &&
    (event.deviceId === null || !history.weakSent.has(event.deviceId))
  )
    return 'skip'
  if (
    event.type === 'tx_errors_normal' &&
    (event.deviceId === null || !history.txErrorsSent.has(event.deviceId))
  )
    return 'skip'

  const last = history.lastSent.get(dedupeKey(event))
  if (last !== undefined && event.ts - last < DEDUPE_WINDOW) return 'skip'
  return 'send'
}

/** At least one channel is set up */
export const hasChannel = (channels: Settings['channels']) =>
  (channels.ntfy.server !== '' && channels.ntfy.topic !== '') ||
  channels.webhook.url !== '' ||
  channels.mqtt.enabled
