import { createFileRoute } from '@tanstack/react-router'
import { backupResponse } from '~/server/backup'
import { getRuntime } from '~/server/runtime'

export const Route = createFileRoute('/api/backup')({
  server: {
    handlers: {
      GET: () => {
        const { db, config } = getRuntime()
        return backupResponse(db, config.DATA_DIR, Date.now())
      },
    },
  },
})
