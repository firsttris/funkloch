import { createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server'
import { paraglideMiddleware } from './paraglide/server.js'
import { handleAuth } from './server/auth'
import { compress } from './server/compress'
import { getRuntime } from './server/runtime'

// Adapters, ingest and jobs start with the server, not with the first request
const runtime = getRuntime()

const startHandler = createStartHandler(defaultStreamHandler)

export default {
  /** gzip, for serve.ts: the files it serves itself, too */
  compress,
  /** Stops adapters and jobs and closes the database; serve.ts calls it on SIGTERM and SIGINT */
  stop: () => runtime.stop(),
  async fetch(request: Request, address: string | null = null) {
    // Every request passes the login check first; the demo needs no login
    const answer = await handleAuth(request, {
      db: runtime.db,
      enabled: !runtime.config.FUNKLOCH_DEMO,
      dev: import.meta.env.DEV,
      address,
    })
    if (answer) return answer
    return paraglideMiddleware(request, () => startHandler(request))
  },
}
