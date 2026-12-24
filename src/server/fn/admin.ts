// The settings page: everything a user can change after the first start.
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { createServerFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'
import { z } from 'zod'
import { PROTOCOLS } from '~/adapters/registry'
import { passwordProblem, SESSION_COOKIE } from '~/core/auth'
import { deviceRulesSchema } from '~/core/device-rules'
import { mergeDevices, removeDevice } from '~/db/merge'
import { activeDevices } from '~/db/queries'
import { nameDevice, setDeviceRules } from '~/db/store'
import { deleteOtherSessions, setAdminPassword, verifyAdminPassword } from '../auth'
import { getRuntime } from '../runtime'
import { adapterStates } from '../views/shared'

const fileSize = (path: string) => {
  try {
    return statSync(path).size
  } catch {
    return 0
  }
}

export const getSettingsPage = createServerFn({ method: 'GET' }).handler(() => {
  const runtime = getRuntime()
  const { settings } = runtime.viewContext()
  const file = join(
    runtime.config.DATA_DIR,
    runtime.config.FUNKLOCH_DEMO ? 'demo.db' : 'funkloch.db',
  )
  return {
    /** The server's time, so the page renders "connected 5 s ago" the same on both sides */
    now: Date.now(),
    settings,
    adapters: adapterStates(runtime.adapters),
    databaseBytes: fileSize(file) + fileSize(`${file}-wal`),
    dataDir: runtime.config.DATA_DIR,
    auth: !runtime.config.FUNKLOCH_DEMO,
    devices: activeDevices(runtime.db).map((d) => ({
      id: d.id,
      protocol: d.protocol,
      protocolLabel: PROTOCOLS[d.protocol]?.label ?? d.protocol,
      name: d.name,
      customName: d.customName,
      room: d.room,
      address: d.address,
      role: d.role,
      lastSeen: d.lastSeen,
    })),
  }
})

export const renameDevice = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.number().int().positive(),
      name: z.string().max(100),
      room: z.string().max(60),
    }),
  )
  .handler(({ data }) => ({ ok: nameDevice(getRuntime().db, data.id, data) }))

const deviceId = z.number().int().positive()

export const saveDeviceRules = createServerFn({ method: 'POST' })
  .validator(z.object({ id: deviceId, rules: deviceRulesSchema }))
  .handler(({ data }) => ({ ok: setDeviceRules(getRuntime().db, data.id, data.rules) }))

/** Hides a device that is gone for good, e.g. the old entry of a re-commissioned Thread device */
export const hideDevice = createServerFn({ method: 'POST' })
  .validator(z.object({ id: deviceId }))
  .handler(({ data }) => ({ ok: removeDevice(getRuntime().db, data.id, Date.now()) }))

/** Moves the history of an old entry to the device's current one, of the same protocol */
export const mergeDevice = createServerFn({ method: 'POST' })
  .validator(z.object({ id: deviceId, into: deviceId }))
  .handler(({ data }) => {
    const { db } = getRuntime()
    return { ok: db.transaction((tx) => mergeDevices(tx, data.id, data.into)) }
  })

export const changePassword = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      current: z.string().max(200),
      password: z.string().max(400),
      repeat: z.string().max(400),
    }),
  )
  .handler(async ({ data }) => {
    const { db } = getRuntime()
    if (!(await verifyAdminPassword(db, data.current)))
      return { ok: false as const, error: 'wrong' as const }
    const problem = passwordProblem(data.password, data.repeat)
    if (problem) return { ok: false as const, error: problem }
    await setAdminPassword(db, data.password)
    // Other browsers have to sign in again with the new password
    deleteOtherSessions(db, getCookie(SESSION_COOKIE))
    return { ok: true as const }
  })
