// What a user sets for a single device: other limits than everyone else's, or no messages at all.
import { z } from 'zod'
import type { Thresholds } from './score'
import type { Settings } from './settings'

export const DEVICE_MODES = ['normal', 'muted', 'ignored'] as const
/**
 * muted: no messages. ignored: no messages, not counted among the problems and last in the list,
 * for a device that is unplugged most of the year. Both keep their history and events.
 */
export type DeviceMode = (typeof DEVICE_MODES)[number]

export const deviceRulesSchema = z.object({
  mode: z.enum(DEVICE_MODES),
  /** Minutes offline before a message; null: as in the settings */
  offlineMinutes: z
    .number()
    .int()
    .min(5)
    .max(24 * 60)
    .nullable(),
  /** Score below which the signal is weak; null: as in the settings */
  weak: z.number().int().min(0).max(99).nullable(),
})

export type DeviceRules = z.infer<typeof deviceRulesSchema>

const NORMAL: DeviceRules = { mode: 'normal', offlineMinutes: null, weak: null }

/** The rules of a device as stored: null until something was set */
export const rulesOf = (stored: Partial<DeviceRules> | null): DeviceRules => ({
  ...NORMAL,
  ...stored,
})

/** The thresholds with the device's own weak limit; good moves up when that limit passes it */
export const thresholdsFor = (
  thresholds: Thresholds,
  stored: Partial<DeviceRules> | null,
): Thresholds => {
  const { weak } = rulesOf(stored)
  return weak === null ? thresholds : { weak, good: Math.max(thresholds.good, weak + 1) }
}

/** The notification rules with the device's own wait */
export const notifyRulesFor = (
  rules: Settings['rules'],
  stored: Partial<DeviceRules> | null,
): Settings['rules'] => {
  const { offlineMinutes } = rulesOf(stored)
  return offlineMinutes === null
    ? rules
    : { ...rules, offline: { ...rules.offline, minutes: offlineMinutes } }
}
