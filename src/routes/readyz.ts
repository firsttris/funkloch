import { createFileRoute } from '@tanstack/react-router'
import { health } from '~/server/health'

export const Route = createFileRoute('/readyz')({
  server: {
    handlers: {
      GET: () => {
        const result = health()
        return Response.json(result, { status: result.ready ? 200 : 503 })
      },
    },
  },
})
