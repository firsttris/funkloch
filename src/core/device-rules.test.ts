import { describe, expect, test } from 'vitest'
import { notifyRulesFor, rulesOf, thresholdsFor } from './device-rules'
import { DEFAULT_SETTINGS } from './settings'

const thresholds = { good: 60, weak: 25 }

describe('rules of a device', () => {
  test('nothing stored, or only a part: the rest is normal', () => {
    expect(rulesOf(null)).toEqual({ mode: 'normal', offlineMinutes: null, weak: null })
    expect(rulesOf({ mode: 'muted' })).toMatchObject({ mode: 'muted', weak: null })
  })

  test('its own weak limit replaces the general one and stays below good', () => {
    expect(thresholdsFor(thresholds, null)).toBe(thresholds)
    expect(thresholdsFor(thresholds, { weak: 10 })).toEqual({ good: 60, weak: 10 })
    expect(thresholdsFor(thresholds, { weak: 70 })).toEqual({ good: 71, weak: 70 })
  })

  test('its own wait replaces the general one and leaves the other rules', () => {
    const { rules } = DEFAULT_SETTINGS
    expect(notifyRulesFor(rules, { offlineMinutes: 600 })).toEqual({
      ...rules,
      offline: { enabled: true, minutes: 600 },
    })
    expect(notifyRulesFor(rules, null)).toBe(rules)
  })
})
