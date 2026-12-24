// The weekly report: what deserves a look, from the state of the devices and two weeks of signal.
import { byChange, type Change } from './compare'
import { DAY, type Status } from './types'

/** Monday, 8 in the morning, in the server's time zone */
export const REPORT_WEEKDAY = 1
export const REPORT_HOUR = 8

/** Due from the hour on until the end of the day, so a server that was off still sends it */
export const reportDue = (now: number, lastSent: number | null, local = new Date(now)) =>
  local.getDay() === REPORT_WEEKDAY &&
  local.getHours() >= REPORT_HOUR &&
  (lastSent === null || now - lastSent > DAY)

/** This week against the one before */
export const weekSpans = (now: number) => ({
  before: { from: now - 14 * DAY, to: now - 7 * DAY },
  after: { from: now - 7 * DAY, to: now },
})

export type WeeklyDevice = {
  name: string
  status: Status
  battery: number | null
  /** Times it went offline this week */
  outages: number
  change: Change
}

/** Devices named per line; the pages have the rest */
const SHOWN = 3

export type WeeklyReport = {
  devices: number
  offline: string[]
  weak: string[]
  outages: { total: number; most: { name: string; count: number } | null }
  worse: { name: string; change: number }[]
  better: { name: string; change: number }[]
  batteries: { name: string; percent: number }[]
}

export const weeklyReport = (
  devices: readonly WeeklyDevice[],
  batteryWarnAt: number,
): WeeklyReport => {
  const namesWith = (status: Status) =>
    devices.filter((d) => d.status === status).map((d) => d.name)
  const changed = (verdict: Change['verdict']) =>
    devices
      .filter((d) => d.change.verdict === verdict)
      .sort((a, b) => byChange(a.change, b.change))
      .slice(0, SHOWN)
      .map((d) => ({ name: d.name, change: d.change.change ?? 0 }))
  const most = [...devices].sort((a, b) => b.outages - a.outages)[0]
  return {
    devices: devices.length,
    offline: namesWith('offline'),
    weak: namesWith('weak'),
    outages: {
      total: devices.reduce((sum, d) => sum + d.outages, 0),
      most: most && most.outages > 0 ? { name: most.name, count: most.outages } : null,
    },
    worse: changed('worse'),
    better: changed('better'),
    batteries: devices.flatMap((d) =>
      d.battery !== null && d.battery <= batteryWarnAt
        ? [{ name: d.name, percent: d.battery }]
        : [],
    ),
  }
}
