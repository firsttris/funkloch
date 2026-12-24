import { type Described, mergeDescribed } from '~/core/devices'
import type { DeviceInfo, Measurement, Observation } from '~/core/types'
import { storeChannelScan, storeNetworkChannel } from '~/db/channels'
import type { Db } from '~/db/client'
import { checkReachability } from '~/db/reachability'
import {
  applyDevices,
  type BatteryInput,
  type SeenInput,
  storeBatch,
  storeBridgeState,
  storeCounters,
  storeReportedAvailability,
  storeTopology,
} from '~/db/store'
import { storeUnanswered } from '~/db/unverified'
import type { Log } from './log'

export const FLUSH_INTERVAL = 1000

/**
 * Takes the observations of all adapters. Measurements, signs of life and battery levels are collected and
 * written once a second in one transaction; everything else is written at once, after the
 * pending batch, so the order stays intact.
 */
export const createIngest = (db: Db, log: Log, clock: () => number = Date.now) => {
  let measurements: Measurement[] = []
  let seen: SeenInput[] = []
  let batteries: BatteryInput[] = []

  const guarded = (what: string, write: () => void) => {
    try {
      write()
    } catch (error) {
      log.error({ err: error }, `could not store ${what}`)
    }
  }

  const flush = () => {
    if (measurements.length === 0 && seen.length === 0 && batteries.length === 0) return
    const batch = { measurements, seen, batteries }
    measurements = []
    seen = []
    batteries = []
    guarded('measurements', () => storeBatch(db, batch.measurements, batch.seen, batch.batteries))
  }

  // What each adapter said last about a device, where several describe the same ones
  const described = new Map<string, Map<string, Described>>()
  const merged = (observation: Extract<Observation, { kind: 'devices' }>): DeviceInfo[] => {
    const { source } = observation
    if (!source) return observation.devices
    return observation.devices.map((info) => {
      const key = `${observation.protocol}|${info.address}`
      const bySource = described.get(key) ?? new Map<string, Described>()
      bySource.set(source.id, { source: source.id, info, prefer: source.prefer })
      described.set(key, bySource)
      return mergeDescribed([...bySource.values()])
    })
  }

  // Protocol → since when its bridge is up, as told in this run: whatever the database says from
  // before a restart, Funkloch did not hear the devices in between
  const listening = new Map<string, number>()
  const listeningSince = (protocol: string) => listening.get(protocol) ?? null
  const noteBridge = (protocol: string, online: boolean, ts: number) => {
    if (!online) listening.delete(protocol)
    else if (!listening.has(protocol)) listening.set(protocol, ts)
  }

  const apply = (observation: Observation) => {
    switch (observation.kind) {
      case 'devices':
        return guarded('devices', () =>
          applyDevices(
            db,
            observation.protocol,
            merged(observation),
            observation.ts,
            observation.complete,
          ),
        )
      case 'availability': {
        const { protocol, address, online, ts } = observation.report
        return guarded('availability', () => {
          storeReportedAvailability(db, protocol, address, online, ts)
          checkReachability(db, clock(), listeningSince)
        })
      }
      case 'topology':
        return guarded('topology', () => storeTopology(db, observation.topology))
      case 'bridge':
        noteBridge(observation.protocol, observation.online, observation.ts)
        return guarded('bridge state', () =>
          storeBridgeState(db, observation.protocol, observation.online, observation.ts),
        )
      case 'channels':
        return guarded('channel scan', () =>
          storeChannelScan(db, observation.ts, observation.channels),
        )
      case 'counters':
        return guarded('counters', () => storeCounters(db, observation.counters))
      case 'unanswered':
        return guarded('unanswered parents', () =>
          storeUnanswered(db, observation.protocol, observation.parents, observation.ts),
        )
      case 'channel':
        return guarded('channel', () =>
          storeNetworkChannel(db, observation.protocol, observation.channel),
        )
      case 'measurement':
      case 'seen':
      case 'battery':
        return
    }
  }

  // Samples are keyed by device and millisecond; a burst within one millisecond moves on by 1 ms
  const lastTs = new Map<string, number>()
  const uniqueTs = (measurement: Measurement): Measurement => {
    const key = `${measurement.protocol}|${measurement.address}`
    const ts = Math.max(measurement.ts, (lastTs.get(key) ?? -1) + 1)
    lastTs.set(key, ts)
    return ts === measurement.ts ? measurement : { ...measurement, ts }
  }

  const emit = (observation: Observation) => {
    if (observation.kind === 'measurement') {
      measurements.push(uniqueTs(observation.measurement))
      return
    }
    if (observation.kind === 'battery') {
      batteries.push(observation)
      return
    }
    if (observation.kind === 'seen') {
      seen.push(observation)
      return
    }
    flush()
    apply(observation)
  }

  const timer = setInterval(flush, FLUSH_INTERVAL)
  const stop = () => {
    clearInterval(timer)
    flush()
  }
  return { emit, flush, stop, listeningSince }
}
