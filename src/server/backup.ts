// One consistent copy of the database while Funkloch runs, as a download.
import { randomUUID } from 'node:crypto'
import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Db } from '~/db/client'

const PREFIX = 'backup-'

const remove = (path: string) => rmSync(path, { force: true })

/** Copies a crash or a broken download left behind */
export const removeStaleBackups = (dir: string) => {
  for (const name of readdirSync(dir))
    if (name.startsWith(PREFIX) && name.endsWith('.tmp')) remove(join(dir, name))
}

/** Streams the file and removes it when the download ends, however it ends */
const streamOnce = (path: string) => {
  const reader = Bun.file(path).stream().getReader()
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read()
        if (!done) return controller.enqueue(value)
        remove(path)
        controller.close()
      } catch (error) {
        remove(path)
        controller.error(error)
      }
    },
    async cancel() {
      await reader.cancel()
      remove(path)
    },
  })
}

/** VACUUM INTO writes the committed state, WAL included, into one file without a WAL of its own */
export const backupResponse = (db: Db, dir: string, now: number) => {
  const path = join(dir, `${PREFIX}${randomUUID()}.tmp`)
  try {
    db.$client.query('vacuum into ?').run(path)
  } catch (error) {
    remove(path)
    throw error
  }
  const day = new Date(now).toISOString().slice(0, 10)
  return new Response(streamOnce(path), {
    headers: {
      'content-type': 'application/vnd.sqlite3',
      'content-length': String(Bun.file(path).size),
      'content-disposition': `attachment; filename="funkloch-${day}.db"`,
      'cache-control': 'no-store',
    },
  })
}
