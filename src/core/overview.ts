import { type DeviceRules, thresholdsFor } from './device-rules'
import { deviceStatus } from './devices'
import { hourlySeries } from './rollup'
import type { Thresholds } from './score'
import { median } from './stats'
import { trend } from './trend'
import { HOUR, type Role, type Status, type Trend } from './types'

export type OverviewDevice = {
  id: number
  protocol: string
  address: string
  name: string
  model: string | null
  vendor: string | null
  role: Role
  online: boolean
  lastSeen: number | null
  /** Percent, null without a battery or a report */
  battery: number | null
  rules: DeviceRules
  room: string | null
}

export type OverviewInput = {
  now: number
  /** Hours the sparkline covers */
  rangeHours: number
  devices: OverviewDevice[]
  /** Scores of the last 60 minutes per device */
  recentScores: Map<number, number[]>
  /** Hourly score medians per device, oldest first, the running hour included */
  hourly: Map<number, { hour: number; median: number }[]>
  /** Name of the device each device is connected through */
  via: Map<number, string>
  thresholds: Thresholds
}

export type OverviewRow = OverviewDevice & {
  status: Status
  /** Median score of the last hour, else the last hourly median */
  score: number | null
  spark: (number | null)[]
  trend: Trend
  via: string | null
}

/** The median of the last hour's scores, else the last hourly median */
export const currentScore = (
  recent: readonly number[] = [],
  hourly: readonly { median: number }[] = [],
) => median(recent) ?? hourly.at(-1)?.median ?? null

const STATUS_ORDER: Record<Status, number> = { offline: 0, weak: 1, mid: 2, good: 3, unknown: 4 }

/** Ignored devices are no problem of anyone's */
export const isWatched = (row: OverviewDevice) => row.rules.mode !== 'ignored'

/** Worst first: offline, then by score, devices without data last, then the ignored ones. */
export const compareRows = (a: OverviewRow, b: OverviewRow) =>
  Number(isWatched(b)) - Number(isWatched(a)) ||
  STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
  (a.score ?? 101) - (b.score ?? 101) ||
  a.name.localeCompare(b.name)

export const buildOverview = (input: OverviewInput) => {
  const { now, rangeHours } = input
  const rows = input.devices
    .map((device): OverviewRow => {
      const hourly = input.hourly.get(device.id) ?? []
      const score = currentScore(input.recentScores.get(device.id), hourly)
      return {
        ...device,
        status: deviceStatus(device.online, score, thresholdsFor(input.thresholds, device.rules)),
        score: score === null ? null : Math.round(score),
        spark: hourlySeries(
          hourly.map((h) => ({ hour: h.hour, value: h.median })),
          now - (rangeHours - 1) * HOUR,
          now,
        ),
        trend: trend(hourly, now),
        via: input.via.get(device.id) ?? null,
      }
    })
    .sort(compareRows)
  const watched = rows.filter(isWatched)
  const protocols = [...new Set(rows.map((r) => r.protocol))].sort()
  return {
    rows,
    counts: {
      total: rows.length,
      byProtocol: Object.fromEntries(
        protocols.map((p) => [p, rows.filter((r) => r.protocol === p).length]),
      ),
      offline: watched.filter((r) => r.status === 'offline').length,
      weak: watched.filter((r) => r.status === 'weak').length,
      down: watched.filter((r) => r.trend === 'down').length,
    },
  }
}
