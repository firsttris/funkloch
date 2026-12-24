// The weekly report: gathers the devices, writes the text and sends it over the same channels.
import { compareDevice } from '~/core/compare'
import { rulesOf } from '~/core/device-rules'
import { hasChannel } from '~/core/notify'
import type { Settings } from '~/core/settings'
import { DAY } from '~/core/types'
import { reportDue, type WeeklyReport, weeklyReport, weekSpans } from '~/core/weekly'
import type { Db } from '~/db/client'
import { displayName, eventsOfType, hourlyCells, listedDevices } from '~/db/queries'
import { getSetting, setSetting } from '~/db/store'
import { m } from '~/paraglide/messages.js'
import type { Locale } from '~/paraglide/runtime.js'
import type { Log } from '../log'
import { deviceStatuses } from '../views/shared'
import { type MqttPublisher, sendAll } from './channels'
import type { Notification } from './message'

/** When the last report went out */
const LAST_SENT = 'weekly-report'

/** Muted and ignored devices are left out, as with every other message */
const gather = (db: Db, now: number, settings: Settings): WeeklyReport => {
  const spans = weekSpans(now)
  const statuses = deviceStatuses(db, now, settings.thresholds)
  const cells = Map.groupBy(hourlyCells(db, spans.before.from), (c) => c.deviceId)
  const outages = Map.groupBy(eventsOfType(db, 'offline', now - 7 * DAY), (e) => e.deviceId)
  return weeklyReport(
    listedDevices(db)
      .filter((d) => rulesOf(d.rules).mode === 'normal')
      .map((d) => ({
        name: displayName(d),
        status: statuses.get(d.id) ?? 'unknown',
        battery: d.battery,
        outages: outages.get(d.id)?.length ?? 0,
        change: compareDevice(cells.get(d.id) ?? [], spans),
      })),
    settings.rules.battery.percent,
  )
}

const signed = (value: number) => (value < 0 ? `−${-value}` : `+${value}`)

const lines = (report: WeeklyReport, locale: Locale) => {
  const o = { locale }
  const { outages } = report
  const changes = (list: WeeklyReport['worse']) =>
    list.map((d) => `${d.name} (${signed(d.change)})`).join(', ')
  const found = [
    report.offline.length > 0 ? m.weekly_offline({ names: report.offline.join(', ') }, o) : null,
    report.weak.length > 0 ? m.weekly_weak({ names: report.weak.join(', ') }, o) : null,
    outages.most
      ? m.weekly_outages(
          { total: outages.total, name: outages.most.name, count: outages.most.count },
          o,
        )
      : null,
    report.worse.length > 0 ? m.weekly_worse({ names: changes(report.worse) }, o) : null,
    report.better.length > 0 ? m.weekly_better({ names: changes(report.better) }, o) : null,
    report.batteries.length > 0
      ? m.weekly_batteries(
          {
            names: report.batteries.map((d) => `${d.name} (${Math.round(d.percent)} %)`).join(', '),
          },
          o,
        )
      : null,
  ].filter((line) => line !== null)
  return found.length > 0 ? found : [m.weekly_fine({ count: report.devices }, o)]
}

export const weeklyNotification = (db: Db, now: number, settings: Settings): Notification => {
  const report = gather(db, now, settings)
  const title = m.weekly_title({}, { locale: settings.language })
  const message = lines(report, settings.language).join('\n')
  const base = settings.publicUrl.replace(/\/+$/, '')
  const url = base ? `${base}/` : null
  return {
    title,
    message,
    url,
    payload: {
      id: 0,
      time: new Date(now).toISOString(),
      kind: 'report',
      type: 'weekly_report',
      protocol: null,
      device: null,
      details: {},
      report,
      title,
      message,
      url,
    },
  }
}

/** Sends the report when it is due; one that no channel took is tried again with the next run */
export const runWeeklyReport = async (
  db: Db,
  now: number,
  settings: Settings,
  publish: MqttPublisher | null,
  log?: Log,
) => {
  if (!settings.report.enabled || !hasChannel(settings.channels)) return false
  if (!reportDue(now, getSetting<number>(db, LAST_SENT) ?? null)) return false
  const results = await sendAll(settings.channels, weeklyNotification(db, now, settings), publish)
  for (const failure of results.filter((r) => !r.ok))
    log?.warn({ channel: failure.channel, error: failure.error }, 'weekly report failed')
  const ok = results.some((r) => r.ok)
  if (ok) setSetting(db, LAST_SENT, now)
  return ok
}
