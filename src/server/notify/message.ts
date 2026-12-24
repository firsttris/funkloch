import type { EventDetails } from '~/db/schema'
import { eventDetail, eventTitle, kindLabel } from '~/lib/texts'
import { m } from '~/paraglide/messages.js'
import type { Locale } from '~/paraglide/runtime.js'

/** What every channel gets: a title, a line of text, a link, and the event as data */
export type Notification = { title: string; message: string; url: string | null; payload: object }

export type NotificationEvent = {
  id: number
  ts: number
  kind: string
  type: string
  protocol: string | null
  deviceId: number | null
  device: { name: string; address: string } | null
  details: EventDetails
}

/** The message about one event */
export const notification = (
  event: NotificationEvent,
  locale: Locale,
  publicUrl: string,
): Notification => {
  const title = event.device
    ? `${eventTitle(event, locale)}: ${event.device.name}`
    : eventTitle(event, locale)
  const base = publicUrl.replace(/\/+$/, '')
  const url = base
    ? event.deviceId !== null
      ? `${base}/devices/${event.deviceId}`
      : `${base}/events`
    : null
  return {
    title,
    message: eventDetail(event, locale) || kindLabel(event.kind, locale),
    url,
    payload: {
      id: event.id,
      time: new Date(event.ts).toISOString(),
      kind: event.kind,
      type: event.type,
      protocol: event.protocol,
      device: event.device ? { id: event.deviceId, ...event.device } : null,
      details: event.details,
      title,
      message: eventDetail(event, locale),
      url,
    },
  }
}

type Named = { id: number; name: string; address: string }

export type EventGroup = {
  id: number
  ts: number
  type: 'offline_many' | 'online_many'
  devices: Named[]
  /** The router they are all behind; null when there is none */
  cause: Named | null
}

/** Names a message lists before it only counts */
const NAMES_SHOWN = 6

/** One message for many devices that went offline, or came back, at once */
export const groupNotification = (
  group: EventGroup,
  locale: Locale,
  publicUrl: string,
): Notification => {
  const o = { locale }
  const { cause, devices } = group
  const count = { count: devices.length }
  const title =
    group.type === 'offline_many' ? m.note_offline_many(count, o) : m.note_online_many(count, o)
  const others = devices.filter((d) => d.id !== cause?.id)
  const names = others.slice(0, NAMES_SHOWN).map((d) => d.name)
  const more = others.length - names.length
  const list =
    more > 0 ? m.note_more({ names: names.join(', '), count: more }, o) : names.join(', ')
  const lead =
    cause === null
      ? null
      : others.length < devices.length
        ? m.note_cause_and_behind({ name: cause.name }, o)
        : m.note_behind({ name: cause.name }, o)
  const message = lead ? `${lead}: ${list}` : list
  const base = publicUrl.replace(/\/+$/, '')
  const url = base ? (cause ? `${base}/devices/${cause.id}` : `${base}/events`) : null
  return {
    title,
    message,
    url,
    payload: {
      id: group.id,
      time: new Date(group.ts).toISOString(),
      kind: 'offline',
      type: group.type,
      protocol: null,
      device: null,
      devices,
      cause,
      details: count,
      title,
      message,
      url,
    },
  }
}
