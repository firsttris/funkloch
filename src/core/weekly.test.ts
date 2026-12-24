import { describe, expect, test } from 'vitest'
import type { Change } from './compare'
import { DAY } from './types'
import { reportDue, type WeeklyDevice, weeklyReport } from './weekly'

const change = (value: number): Change => ({
  before: 50,
  after: 50 + value,
  change: value,
  verdict: value >= 5 ? 'better' : value <= -5 ? 'worse' : 'same',
  offlineBefore: 0,
  offlineAfter: 0,
})
const device = (name: string, more: Partial<WeeklyDevice> = {}): WeeklyDevice => ({
  name,
  status: 'good',
  battery: null,
  outages: 0,
  change: change(0),
  ...more,
})

describe('reportDue', () => {
  // 2026-10-12 is a Monday
  const at = (day: number, hour: number) => new Date(2026, 9, day, hour, 5).getTime()

  test('Monday from 8 on, once', () => {
    expect(reportDue(at(12, 7), null)).toBe(false)
    expect(reportDue(at(12, 8), null)).toBe(true)
    expect(reportDue(at(12, 9), at(12, 8))).toBe(false)
    expect(reportDue(at(13, 8), at(5, 8))).toBe(false)
    expect(reportDue(at(12, 21), at(12, 8) - 7 * DAY)).toBe(true)
  })
})

describe('weeklyReport', () => {
  test('names what deserves a look, the biggest changes first', () => {
    const report = weeklyReport(
      [
        device('a', { status: 'offline', outages: 1 }),
        device('b', { status: 'weak', outages: 4, change: change(-8) }),
        device('c', { change: change(-20), battery: 12 }),
        device('d', { change: change(9), battery: 80 }),
        ...[-5, -6].map((n) => device(`e${n}`, { change: change(n) })),
      ],
      15,
    )
    expect(report).toEqual({
      devices: 6,
      offline: ['a'],
      weak: ['b'],
      outages: { total: 5, most: { name: 'b', count: 4 } },
      worse: [
        { name: 'c', change: -20 },
        { name: 'b', change: -8 },
        { name: 'e-6', change: -6 },
      ],
      better: [{ name: 'd', change: 9 }],
      batteries: [{ name: 'c', percent: 12 }],
    })
  })

  test('nothing to report', () => {
    expect(weeklyReport([device('a')], 15)).toMatchObject({
      offline: [],
      outages: { total: 0, most: null },
      worse: [],
    })
  })
})
