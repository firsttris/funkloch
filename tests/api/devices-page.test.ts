// The device list page as the server renders it, for what the page works out itself
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { setDeviceRules } from '~/db/store'
import { Route } from '~/routes/index'
import { overviewView } from '~/server/views/overview'
import { seeded } from './helpers'

// Loads its own data; not part of what is tested here
vi.mock('~/components/app-header', () => ({ AppHeader: () => null }))

let env: ReturnType<typeof seeded>
beforeAll(() => {
  env = seeded()
}, 30_000)
afterAll(() => env.cleanup())

const render = async () => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['overview', '24h'], overviewView(env.context, '24h'))
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()()
  const index = Route.update({ id: '/', path: '/', getParentRoute: () => root } as never)
  const router = createRouter({
    routeTree: root.addChildren([index as never]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
    context: { queryClient },
  })
  await router.load()
  return renderToString(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(RouterProvider, { router } as never),
    ),
  )
}

describe('device list page', () => {
  test('the offline tile names the longest outage, but no ignored device', async () => {
    const sinceGarage = /Türsensor Garage (seit|for) /
    expect(await render()).toMatch(sinceGarage)
    const garage = overviewView(env.context, '24h').rows.find((r) => r.name === 'Türsensor Garage')
    setDeviceRules(env.db, garage?.id ?? 0, { mode: 'ignored', offlineMinutes: null, weak: null })
    expect(overviewView(env.context, '24h').counts.offline).toBe(0)
    expect(await render()).not.toMatch(sinceGarage)
  })
})
