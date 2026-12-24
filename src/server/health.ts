import { getRuntime } from './runtime'

/**
 * `ok`: Funkloch itself works, for /healthz and the container's health check. `ready`: every
 * network is connected too, for /readyz; a broker that restarts is no reason to restart Funkloch.
 */
export const health = () => {
  const runtime = getRuntime()
  let database = true
  try {
    runtime.db.$client.query('select 1').get()
  } catch {
    database = false
  }
  const adapters = runtime.adapters.map((adapter) => ({ id: adapter.id, ...adapter.status() }))
  return {
    ok: database,
    ready: database && adapters.every((a) => a.connected),
    database,
    adapters,
  }
}
