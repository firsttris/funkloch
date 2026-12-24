import '@tanstack/react-start/server-only'
import { PROTOCOLS } from '~/adapters/registry'
import type { Adapter } from '~/adapters/types'
import { rulesOf, thresholdsFor } from '~/core/device-rules'
import { deviceStatus } from '~/core/devices'
import { buildOverview, currentScore } from '~/core/overview'
import type { Thresholds } from '~/core/score'
import { DAY, HOUR, type Role } from '~/core/types'
import type { Db } from '~/db/client'
import { displayName, hourlyMedians, listedDevices, parentNames, recentScores } from '~/db/queries'

/** What the client needs to know about a protocol */
export const protocolInfo = (ids: string[]) =>
  ids.flatMap((id) => {
    const meta = PROTOCOLS[id]
    return meta
      ? [
          {
            id,
            label: meta.label,
            rawLabel: meta.raw.label,
            rawUnit: meta.raw.unit,
            rawMin: meta.raw.min,
            rawMax: meta.raw.max,
          },
        ]
      : []
  })

export type ProtocolInfo = ReturnType<typeof protocolInfo>[number]

export const adapterStates = (adapters: readonly Adapter[]) =>
  adapters.map((adapter) => ({
    id: adapter.id,
    label: adapter.label,
    ...adapter.status(),
  }))

/** The protocols the adapters that are on measure and map, each once */
export const adapterProtocols = (adapters: readonly Adapter[]) => [
  ...new Set(adapters.flatMap((adapter) => adapter.protocols.map((meta) => meta.id))),
]

/** Only the traffic light of every listed device, without the history a row of the list needs */
export const deviceStatuses = (db: Db, now: number, thresholds: Thresholds) => {
  const recent = recentScores(db, now - HOUR)
  const hourly = hourlyMedians(db, now - 3 * DAY, now)
  return new Map(
    listedDevices(db).map((d) => [
      d.id,
      deviceStatus(
        d.online,
        currentScore(recent.get(d.id), hourly.get(d.id)),
        thresholdsFor(thresholds, d.rules),
      ),
    ]),
  )
}

/** Every listed device with its status, score, sparkline and trend */
export const deviceRows = (db: Db, now: number, rangeHours: number, thresholds: Thresholds) =>
  buildOverview({
    now,
    rangeHours,
    devices: listedDevices(db).map((d) => ({
      id: d.id,
      protocol: d.protocol,
      address: d.address,
      name: displayName(d),
      model: d.model,
      vendor: d.vendor,
      role: d.role as Role,
      online: d.online,
      lastSeen: d.lastSeen,
      battery: d.battery,
      rules: rulesOf(d.rules),
      room: d.room,
    })),
    recentScores: recentScores(db, now - HOUR),
    hourly: hourlyMedians(db, now - Math.max(rangeHours * HOUR, 3 * DAY), now),
    via: parentNames(db),
    thresholds,
  })
