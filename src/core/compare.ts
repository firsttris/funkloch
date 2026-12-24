// Did it help? The signal of each device before and after a moment, e.g. a note that a router was
// moved, from the hourly medians.
import type { HourCell } from './patterns'
import { hourStart } from './rollup'
import { median } from './stats'
import { DAY, HOUR } from './types'

const MAX_HOURS = 7 * 24
/** Fewer full hours say nothing yet */
export const MIN_HOURS = 3
/** Score points a device must gain or lose to count as changed */
export const CHANGE = 5

export type Span = { from: number; to: number }

/**
 * Two spans of the same length that cover the same times of day, so an evening is not compared
 * with a morning: whole days on both sides, up to 7, or in the first day the same hours of the day
 * before. The hour of the moment itself belongs to neither. Null while it is too early.
 */
export const comparedSpans = (ts: number, now: number): { before: Span; after: Span } | null => {
  const start = hourStart(ts) + HOUR
  const passed = Math.floor((hourStart(now) - start) / HOUR)
  const hours = Math.min(passed < 24 ? passed : passed - (passed % 24), MAX_HOURS)
  if (hours < MIN_HOURS) return null
  const shift = Math.max(hours, 24) * HOUR
  // With whole days the span before would run into the hour of the moment
  const end = Math.min(start - shift + hours * HOUR, hourStart(ts))
  return {
    before: { from: start - shift, to: end },
    after: { from: start, to: start + hours * HOUR },
  }
}

export type Verdict = 'better' | 'worse' | 'same' | 'unknown'

export type Change = {
  before: number | null
  after: number | null
  change: number | null
  verdict: Verdict
  /** Minutes offline per day */
  offlineBefore: number
  offlineAfter: number
}

const inSpan = (cells: readonly HourCell[], { from, to }: Span) =>
  cells.filter((c) => c.hour >= from && c.hour < to)

const score = (cells: readonly HourCell[]) => {
  const value = median(cells.flatMap((c) => (c.median === null ? [] : [c.median])))
  return value === null ? null : Math.round(value)
}

const offlinePerDay = (cells: readonly HourCell[], { from, to }: Span) =>
  Math.round((cells.reduce((sum, c) => sum + c.offlineMinutes, 0) * DAY) / (to - from))

/** One device before and after */
export const compareDevice = (
  cells: readonly HourCell[],
  spans: { before: Span; after: Span },
): Change => {
  const [old, recent] = [inSpan(cells, spans.before), inSpan(cells, spans.after)]
  const [before, after] = [score(old), score(recent)]
  const change = before === null || after === null ? null : after - before
  return {
    before,
    after,
    change,
    verdict:
      change === null
        ? 'unknown'
        : change >= CHANGE
          ? 'better'
          : change <= -CHANGE
            ? 'worse'
            : 'same',
    offlineBefore: offlinePerDay(old, spans.before),
    offlineAfter: offlinePerDay(recent, spans.after),
  }
}

/** Biggest change first, in either direction; devices without a value on both sides last */
export const byChange = (a: Change, b: Change) => size(b) - size(a)

const size = ({ change }: Change) => (change === null ? -1 : Math.abs(change))
