import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { DEFAULT_SETTINGS, type Settings } from '~/core/settings'
import { MINUTE } from '~/core/types'
import { devices } from '~/db/schema'
import { setDeviceRules, setSetting } from '~/db/store'
import { tempDb } from '~/db/test-db'
import { seedDemo } from '~/demo/seed'
import { runWeeklyReport } from './weekly'

/** A Monday morning */
const NOW = new Date(2026, 9, 12, 8, 1).getTime()

// Seeding takes seconds, so the tests share one database
let t: ReturnType<typeof tempDb>
beforeAll(() => {
  t = tempDb()
  seedDemo(t.db, NOW)
}, 30_000)
afterAll(() => t.cleanup())

const setup = () => {
  setSetting(t.db, 'weekly-report', 0)
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    language: 'de',
    report: { enabled: true },
    channels: { ...DEFAULT_SETTINGS.channels, mqtt: { enabled: true, topic: 't' } },
  }
  const sent: { type: string; title: string; message: string }[] = []
  const run = (now: number, fail = false, own = settings) =>
    runWeeklyReport(t.db, now, own, async (_topic, payload) => {
      if (fail) throw new Error('down')
      sent.push(JSON.parse(payload))
    })
  return { db: t.db, settings, sent, run }
}

describe('runWeeklyReport', () => {
  test('goes out once, after a failure with the next run', async () => {
    const { run, sent } = setup()
    expect(await run(NOW, true)).toBe(false)
    expect(await run(NOW + MINUTE)).toBe(true)
    expect(await run(NOW + 2 * MINUTE)).toBe(false)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ type: 'weekly_report', title: 'Funkloch: Wochenbericht' })
    expect(sent[0]?.message).toContain('Jetzt offline: Türsensor Garage')
    expect(sent[0]?.message).toContain('Batterie schwach: Taster Bad (12 %)')
    expect(sent[0]?.message).toMatch(
      /Schlechter als in der Vorwoche: .*Temperatursensor Keller \(−\d+\)/,
    )
  })

  test('off by default', async () => {
    const { run, settings, sent } = setup()
    expect(await run(NOW, false, { ...settings, report: DEFAULT_SETTINGS.report })).toBe(false)
    expect(sent).toEqual([])
  })

  test('muted devices are not in it; without problems it says so', async () => {
    const { db, run, sent } = setup()
    for (const { id } of db.select().from(devices).all())
      setDeviceRules(db, id, { mode: 'muted', offlineMinutes: null, weak: null })
    await run(NOW)
    expect(sent[0]?.message).toBe('Alles in Ordnung bei 0 Geräten.')
  })
})
