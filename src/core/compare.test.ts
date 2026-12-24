import { describe, expect, test } from 'vitest'
import { byChange, compareDevice, comparedSpans } from './compare'
import { DAY, HOUR, MINUTE } from './types'

const T = 1000 * DAY + 10 * HOUR
const note = T + 20 * MINUTE

describe('comparedSpans', () => {
  test('too early in the first hours', () => {
    expect(comparedSpans(note, note + 2 * HOUR)).toBeNull()
    expect(comparedSpans(note, note + 4 * HOUR)).not.toBeNull()
  })

  test('on the first day the same hours of the day before', () => {
    expect(comparedSpans(note, T + 6 * HOUR)).toEqual({
      after: { from: T + HOUR, to: T + 6 * HOUR },
      before: { from: T + HOUR - DAY, to: T + 6 * HOUR - DAY },
    })
  })

  test('then whole days, at most a week, without the hour of the note', () => {
    expect(comparedSpans(note, T + 60 * HOUR)).toEqual({
      after: { from: T + HOUR, to: T + 49 * HOUR },
      before: { from: T + HOUR - 2 * DAY, to: T },
    })
    expect(comparedSpans(note, T + 30 * DAY)?.after.to).toBe(T + HOUR + 7 * DAY)
  })
})

describe('compareDevice', () => {
  const spans = comparedSpans(note, T + 30 * HOUR)
  if (!spans) throw new Error('no spans')
  const cells = (before: number | null, after: number | null, offline = 0) => [
    ...Array.from({ length: 23 }, (_, i) => ({
      hour: spans.before.from + i * HOUR,
      median: before,
      offlineMinutes: offline,
      count: 1,
    })),
    // the hour of the note counts for neither
    { hour: T, median: 0, offlineMinutes: 60, count: 1 },
    ...Array.from({ length: 24 }, (_, i) => ({
      hour: spans.after.from + i * HOUR,
      median: after,
      offlineMinutes: 0,
      count: 1,
    })),
  ]

  test('better, worse and same by score points', () => {
    expect(compareDevice(cells(30, 50), spans)).toMatchObject({ change: 20, verdict: 'better' })
    expect(compareDevice(cells(50, 45), spans)).toMatchObject({ change: -5, verdict: 'worse' })
    expect(compareDevice(cells(50, 54), spans)).toMatchObject({ change: 4, verdict: 'same' })
  })

  test('no value on one side: unknown; offline time per day', () => {
    expect(compareDevice(cells(null, 50, 60), spans)).toEqual({
      before: null,
      after: 50,
      change: null,
      verdict: 'unknown',
      offlineBefore: 1440,
      offlineAfter: 0,
    })
  })

  test('sorts by the size of the change', () => {
    const changes = [cells(50, 51), cells(null, 1), cells(60, 20), cells(10, 40)].map((c) =>
      compareDevice(c, spans),
    )
    expect(changes.sort(byChange).map((c) => c.change)).toEqual([-40, 30, 1, null])
  })
})
