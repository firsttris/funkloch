import { createElement, type ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { m } from '~/paraglide/messages.js'
import { Route } from '~/routes/heatmap'

const row = (id: number, room: string | null) => ({
  id,
  name: `Device ${id}`,
  protocol: 'zigbee',
  room,
  cells: 'g'.repeat(168),
})

const view = {
  now: 0,
  days: 7,
  from: 0,
  dayStarts: [0],
  thresholds: { good: 60, weak: 25 },
  hourMs: 3_600_000,
  adapters: [],
  protocols: [{ id: 'zigbee', label: 'Zigbee' }],
  rows: [row(1, 'Keller'), row(2, null)],
  findings: { patterns: [], falling: [], offline: [] },
}

vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original<object>()),
  useSuspenseQuery: () => ({ data: view }),
}))
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  useNavigate: () => () => {},
  Link: ({ children }: { children: ReactNode }) => createElement('a', null, children),
}))
vi.mock('~/server/fn/pages', () => ({ getHeatmap: () => view }))
vi.mock('~/components/app-header', () => ({ AppHeader: () => null }))

test('the rooms can be filtered with a single protocol too', () => {
  vi.spyOn(Route, 'useSearch').mockReturnValue({ days: 7, protocol: 'all', room: '' })
  const Page = Route.options.component as () => ReactNode
  expect(renderToString(createElement(Page))).toContain(m.room_filter())
})
