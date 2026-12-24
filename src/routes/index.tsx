import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, stripSearchParams, useNavigate } from '@tanstack/react-router'
import { useMemo } from 'react'
import { z } from 'zod'
import { AppHeader } from '~/components/app-header'
import { BottleneckHint } from '~/components/bottleneck-hint'
import { ChannelCard } from '~/components/channel-card'
import { DeviceTable, type Row } from '~/components/device-table'
import { KpiCard } from '~/components/kpi-card'
import { RoomFilter } from '~/components/room-field'
import { Card, CardHeader, CardTitle } from '~/components/ui/card'
import { ChipFilter } from '~/components/ui/chip-filter'
import { SearchField } from '~/components/ui/search-field'
import { Segmented } from '~/components/ui/segmented'
import { inRoom, matches, nextSort, parseSort, roomsOf, sortRows } from '~/core/device-list'
import { isWatched } from '~/core/overview'
import { duration } from '~/lib/format'
import { m } from '~/paraglide/messages.js'
import { getOverview } from '~/server/fn/pages'

const searchSchema = z.object({
  range: z.enum(['24h', '7d']).catch('24h').default('24h'),
  protocol: z.string().catch('all').default('all'),
  /** Text the list is searched for */
  q: z.string().catch('').default(''),
  /** A room, or NO_ROOM; empty: all */
  room: z.string().catch('').default(''),
  /** Column the list is ordered by, "-" in front for descending; empty: worst first */
  sort: z.string().catch('').default(''),
})

type Range = z.infer<typeof searchSchema>['range']

const overviewQuery = (range: Range) =>
  queryOptions({
    queryKey: ['overview', range],
    queryFn: () => getOverview({ data: { range } }),
    refetchInterval: 30_000,
  })

export const Route = createFileRoute('/')({
  validateSearch: searchSchema,
  // Defaults stay out of the URL
  search: {
    middlewares: [stripSearchParams({ range: '24h', protocol: 'all', q: '', sort: '', room: '' })],
  },
  loaderDeps: ({ search }) => ({ range: search.range }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(overviewQuery(deps.range)),
  head: () => ({ meta: [{ title: `${m.devices_title()} · Funkloch` }] }),
  component: DevicesPage,
})

function DevicesPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/' })
  const { data } = useSuspenseQuery(overviewQuery(search.range))
  const labels = new Map(data.protocols.map((p) => [p.id, p.label]))
  const showProtocol = data.protocols.length > 1
  const rangeShort = search.range === '7d' ? m.range_7d_short() : m.range_24h_short()

  const hidden = new Set([
    ...(showProtocol ? [] : ['protocol']),
    ...(data.rows.some((r) => r.battery !== null) ? [] : ['battery']),
  ])
  const rows = useMemo(
    () =>
      sortRows(
        data.rows.filter(
          (r) =>
            (search.protocol === 'all' || r.protocol === search.protocol) &&
            inRoom(r, search.room) &&
            matches(r, search.q),
        ),
        parseSort(search.sort),
      ),
    [data.rows, search.protocol, search.q, search.room, search.sort],
  )

  const offline = data.rows.filter((r) => r.status === 'offline' && isWatched(r))
  const longestOffline = offline.reduce<Row | null>(
    (oldest, row) =>
      oldest === null || (row.lastSeen ?? 0) < (oldest.lastSeen ?? 0) ? row : oldest,
    null,
  )

  return (
    <div className="min-h-screen">
      <AppHeader adapters={data.adapters} />
      <main className="mx-auto flex max-w-[1360px] flex-col gap-5 px-4 pt-7 pb-12 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="m-0 text-[26px] font-bold tracking-tight">{m.devices_title()}</h1>
            <p className="mt-1 text-foreground-subtle">{m.devices_subtitle()}</p>
          </div>
          <Segmented
            label={m.range_label()}
            value={search.range}
            options={[
              { value: '24h', label: m.range_24h() },
              { value: '7d', label: m.range_7d() },
            ]}
            onChange={(range) => navigate({ search: (prev) => ({ ...prev, range }) })}
          />
        </div>

        <div className="flex flex-wrap gap-4">
          <div className="grid min-w-0 flex-[1_1_560px] grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
            <KpiCard
              label={m.kpi_devices()}
              value={data.counts.total}
              hint={data.protocols
                .map((p) => `${data.counts.byProtocol[p.id] ?? 0} ${p.label}`)
                .join(' · ')}
            />
            <KpiCard
              label={m.kpi_offline()}
              value={data.counts.offline}
              hint={
                longestOffline
                  ? m.kpi_offline_since({
                      name: longestOffline.name,
                      duration: duration(data.now - (longestOffline.lastSeen ?? data.now)),
                    })
                  : m.kpi_offline_none()
              }
            />
            <KpiCard
              label={m.kpi_weak()}
              value={data.counts.weak}
              tone={data.counts.weak > 0 ? 'weak' : undefined}
              hint={m.kpi_weak_hint({ weak: data.thresholds.weak })}
            />
            <KpiCard
              label={m.kpi_down()}
              value={data.counts.down}
              tone={data.counts.down > 0 ? 'weak' : undefined}
              hint={m.kpi_down_hint()}
            />
          </div>
          {data.channels ? <ChannelCard channels={data.channels} now={data.now} /> : null}
        </div>

        <BottleneckHint bottlenecks={data.bottlenecks} />

        <Card>
          <CardHeader>
            <CardTitle>{m.table_title()}</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <SearchField
                label={m.network_search()}
                value={search.q}
                onChange={(q) =>
                  navigate({
                    search: (prev) => ({ ...prev, q }),
                    replace: true,
                    resetScroll: false,
                  })
                }
              />
              <RoomFilter
                rooms={roomsOf(data.rows)}
                value={search.room}
                onChange={(room) => navigate({ search: (prev) => ({ ...prev, room }) })}
              />
              {showProtocol ? (
                <ChipFilter
                  label={m.filter_label()}
                  value={search.protocol}
                  options={[
                    { value: 'all', label: m.filter_all({ count: data.counts.total }) },
                    ...data.protocols.map((p) => ({
                      value: p.id,
                      label: m.filter_protocol({
                        label: p.label,
                        count: data.counts.byProtocol[p.id] ?? 0,
                      }),
                    })),
                  ]}
                  onChange={(protocol) => navigate({ search: (prev) => ({ ...prev, protocol }) })}
                />
              ) : null}
            </div>
          </CardHeader>

          {data.rows.length === 0 ? (
            <div className="flex flex-col gap-1 px-[18px] py-10 text-center">
              <span className="font-semibold">{m.empty_title()}</span>
              <span className="text-foreground-subtle">{m.empty_text()}</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <DeviceTable
                rows={rows}
                now={data.now}
                rangeShort={rangeShort}
                protocolLabels={labels}
                batteryWarnAt={data.batteryWarnAt}
                hidden={hidden}
                sort={search.sort}
                onSort={(key) =>
                  navigate({
                    search: (prev) => ({ ...prev, sort: nextSort(prev.sort ?? '', key) }),
                    replace: true,
                    resetScroll: false,
                  })
                }
              />
              {rows.length === 0 ? (
                <p className="px-[18px] py-6 text-center text-foreground-subtle">
                  {m.empty_filter()}
                </p>
              ) : null}
            </div>
          )}

          <div className="flex flex-wrap gap-x-6 gap-y-1.5 px-[18px] py-3 text-xs text-foreground-subtle">
            <span>{m.table_footer_scale()}</span>
            <span>
              {m.table_footer_bands({ ...data.thresholds, mid: data.thresholds.good - 1 })}
            </span>
            <span>{m.table_footer_click()}</span>
          </div>
        </Card>
      </main>
    </div>
  )
}
