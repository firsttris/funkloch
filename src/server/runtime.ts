// The one long-running part of the process: database, adapters, ingest and jobs. Started once,
// on the first import of the server entry (src/server.ts), in dev and in production alike.
import '@tanstack/react-start/server-only'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { wifiMeta } from '~/adapters/matter/meta'
import { threadMeta } from '~/adapters/otbr/meta'
import { adaptersFromConfig } from '~/adapters/registry'
import type { Adapter } from '~/adapters/types'
import { zigbeeMeta } from '~/adapters/zigbee2mqtt/meta'
import { type Config, loadConfig } from '~/config'
import { type Db, openDb } from '~/db/client'
import { createDemoAdapter } from '~/demo/adapter'
import { seedDemo } from '~/demo/seed'
import { startScheduler } from '~/jobs/scheduler'
import { resetAdmin, setInitialPassword } from './auth'
import { removeStaleBackups } from './backup'
import { dataDirProblem, nodeDataDirFs } from './data-dir'
import { createIngest } from './ingest'
import { createLiveFeed, type LiveFeed } from './live'
import { createLog, type Log } from './log'
import type { MqttPublisher } from './notify/channels'
import { createMqttPublisher } from './notify/mqtt'
import { runNotifications } from './notify/notifier'
import { runWeeklyReport } from './notify/weekly'
import { defaultsFrom, loadSettings } from './settings'
import type { ViewContext } from './views/context'

export type Runtime = {
  config: Config
  db: Db
  log: Log
  adapters: Adapter[]
  startedAt: number
  /** Database, time, settings and adapters for one request */
  viewContext: () => ViewContext
  /** Tells the open pages what changed */
  live: LiveFeed
  /** Publishes notifications on the Zigbee2MQTT broker, if there is one */
  mqttPublish: MqttPublisher | null
  stop: () => Promise<void>
}

const openDatabase = (config: Config, now: number) => {
  const name = config.FUNKLOCH_DEMO ? 'demo.db' : 'funkloch.db'
  const problem = dataDirProblem(config.DATA_DIR, name, nodeDataDirFs)
  if (problem) throw new Error(problem)
  removeStaleBackups(config.DATA_DIR)
  const file = join(config.DATA_DIR, name)
  if (!config.FUNKLOCH_DEMO) return openDb(file)
  // The demo starts fresh each time, so every start shows the same network
  for (const suffix of ['', '-wal', '-shm']) rmSync(file + suffix, { force: true })
  const db = openDb(file)
  seedDemo(db, now)
  return db
}

export const startRuntime = (config: Config): Runtime => {
  const log = createLog(config.LOG_LEVEL)
  // The demo can stand still at one moment, for screenshots that only change with the look
  const frozen = config.FUNKLOCH_DEMO ? config.FUNKLOCH_DEMO_NOW : undefined
  const clock = frozen === undefined ? Date.now : () => frozen
  const startedAt = clock()
  const db = openDatabase(config, startedAt)
  if (config.FUNKLOCH_RESET_PASSWORD && !config.FUNKLOCH_DEMO) {
    resetAdmin(db)
    log.warn('FUNKLOCH_RESET_PASSWORD: password removed, set a new one at /setup, then unset it')
  }
  if (config.FUNKLOCH_ADMIN_PASSWORD && !config.FUNKLOCH_DEMO) {
    if (setInitialPassword(db, config.FUNKLOCH_ADMIN_PASSWORD))
      log.info('admin password set from FUNKLOCH_ADMIN_PASSWORD')
  }
  const settingsDefaults = defaultsFrom(config)
  const settings = () => loadSettings(db, settingsDefaults)
  const adapters = config.FUNKLOCH_DEMO
    ? [zigbeeMeta, threadMeta, wifiMeta].map((meta) =>
        createDemoAdapter(meta, clock, frozen === undefined),
      )
    : adaptersFromConfig(config, log, () => settings().networkmapHours)
  if (adapters.length === 0) {
    log.warn(
      'No adapter is on: set ZIGBEE2MQTT_MQTT_URL, OTBR_URL or MATTER_SERVER_URL, or FUNKLOCH_DEMO=1',
    )
  }
  const ingest = createIngest(db, log, clock)
  const stopAdapters = adapters.map((adapter) => adapter.start(ingest.emit))
  const mqttOut = config.ZIGBEE2MQTT_MQTT_URL
    ? createMqttPublisher({
        url: config.ZIGBEE2MQTT_MQTT_URL,
        username: config.ZIGBEE2MQTT_MQTT_USER,
        password: config.ZIGBEE2MQTT_MQTT_PASSWORD,
      })
    : null
  let notifying = false
  const notify = (now: number) => {
    if (notifying) return
    notifying = true
    const publish = mqttOut?.publish ?? null
    runNotifications(db, now, settings(), publish, log)
      .catch((error) => log.error({ err: error }, 'notifications failed'))
      .then(() => runWeeklyReport(db, now, settings(), publish, log))
      .catch((error) => log.error({ err: error }, 'weekly report failed'))
      .finally(() => {
        notifying = false
      })
  }
  const stopScheduler = startScheduler(
    db,
    log,
    settings,
    { minutely: notify },
    clock,
    ingest.listeningSince,
  )
  const live = createLiveFeed(db)
  log.info(
    {
      adapters: adapters.map((a) => a.id),
      demo: config.FUNKLOCH_DEMO,
      ...(frozen === undefined ? {} : { demoNow: new Date(frozen).toISOString() }),
      dataDir: config.DATA_DIR,
    },
    'funkloch started',
  )

  const viewContext = (): ViewContext => ({ db, now: clock(), settings: settings(), adapters })

  const stop = async () => {
    live.stop()
    stopScheduler()
    await mqttOut?.close()
    await Promise.all(stopAdapters.map((stopAdapter) => stopAdapter()))
    ingest.stop()
    db.$client.close()
  }
  return {
    config,
    db,
    log,
    adapters,
    startedAt,
    viewContext,
    live,
    mqttPublish: mqttOut?.publish ?? null,
    stop,
  }
}

// Kept on globalThis so a hot reload in dev does not start a second set of adapters
const holder = globalThis as typeof globalThis & { __funkloch?: Runtime }

export const getRuntime = (): Runtime => {
  holder.__funkloch ??= startRuntime(loadConfig())
  return holder.__funkloch
}
