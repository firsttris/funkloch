import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import { z } from 'zod'
import { AppHeader } from '~/components/app-header'
import { KpiCard } from '~/components/kpi-card'
import { ProtocolBadge } from '~/components/protocol-badge'
import { Card } from '~/components/ui/card'
import { Button } from '~/components/ui/field'
import { MIN_HOURS } from '~/core/compare'
import { cn } from '~/lib/cn'
import { dateTime, duration, number } from '~/lib/format'
import { m } from '~/paraglide/messages.js'
import { getNote, removeNote } from '~/server/fn/notes'
import type { NoteView } from '~/server/views/note'

const noteQuery = (id: number) =>
  queryOptions({
    queryKey: ['note', id],
    queryFn: () => getNote({ data: { id } }),
    refetchInterval: 5 * 60_000,
  })

export const Route = createFileRoute('/notes/$id')({
  params: {
    parse: (params) => ({ id: z.coerce.number().int().positive().parse(params.id) }),
    stringify: ({ id }) => ({ id: String(id) }),
  },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(noteQuery(params.id)),
  head: () => ({ meta: [{ title: `${m.compare_title()} · Funkloch` }] }),
  notFoundComponent: NoteNotFound,
  component: NotePage,
})

function NoteNotFound() {
  return (
    <main className="mx-auto max-w-[1360px] px-4 py-12 sm:px-8">
      <h1 className="m-0 text-2xl font-bold">{m.note_not_found()}</h1>
      <Link to="/events" className="mt-3 inline-block">
        {m.events_page_title()}
      </Link>
    </main>
  )
}

type Row = NoteView['rows'][number]

const TONE = {
  better: 'text-good',
  worse: 'text-weak',
  same: 'text-foreground-muted',
  unknown: 'text-foreground-subtle',
} as const

const signed = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : '±'}${number(Math.abs(value))}`

const percentOrDash = (value: number | null) => (value === null ? '–' : `${number(value)} %`)

const offlineText = (minutes: number) => (minutes === 0 ? '–' : duration(minutes * 60_000))

const CompareTable = ({ data }: { data: NoteView }) => {
  const labels = new Map(data.protocols.map((p) => [p.id, p.label]))
  const heads = [
    m.col_device(),
    m.col_protocol(),
    m.compare_before(),
    m.compare_after(),
    m.compare_change(),
    m.compare_offline(),
  ]
  const cells = (row: Row) => [
    <Link
      key="name"
      to="/devices/$id"
      params={{ id: row.id }}
      className={cn('no-underline', row.id === data.device?.id ? 'font-bold' : 'font-medium')}
    >
      {row.name}
    </Link>,
    <ProtocolBadge
      key="protocol"
      protocol={row.protocol}
      label={labels.get(row.protocol) ?? row.protocol}
    />,
    percentOrDash(row.before),
    percentOrDash(row.after),
    <span key="change" className={cn('font-semibold', TONE[row.verdict])}>
      {row.change === null ? m.compare_no_data() : signed(row.change)}
    </span>,
    `${offlineText(row.offlineBefore)} → ${offlineText(row.offlineAfter)}`,
  ]
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-border bg-surface-muted text-left text-xs text-foreground-subtle">
            {heads.map((head) => (
              <th key={head} scope="col" className="px-[18px] py-2.5 font-medium">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => (
            <tr key={row.id} data-testid="compare-row" className="border-b border-border-subtle">
              {cells(row).map((cell, i) => (
                <td key={heads[i]} className="px-[18px] py-2.5">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function NotePage() {
  const { id } = Route.useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data } = useSuspenseQuery(noteQuery(id))
  const remove = useMutation({
    mutationFn: () => removeNote({ data: { id } }),
    onSuccess: async () => {
      await navigate({ to: '/events' })
      for (const key of ['events', 'device']) queryClient.invalidateQueries({ queryKey: [key] })
    },
  })
  return (
    <div className="min-h-screen">
      <AppHeader adapters={data.adapters} />
      <main className="mx-auto flex max-w-[1360px] flex-col gap-5 px-4 pt-6 pb-12 sm:px-8">
        <Link
          to="/events"
          className="inline-flex min-h-8 items-center gap-1.5 self-start text-[13px] text-foreground-subtle no-underline hover:text-foreground"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          {m.events_page_title()}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="m-0 text-[26px] font-bold tracking-tight break-words">
              {data.note.text}
            </h1>
            <p className="mt-1 text-foreground-subtle">
              {[dateTime(data.note.ts), data.device?.name].filter(Boolean).join(' · ')}
            </p>
          </div>
          <Button disabled={remove.isPending} onClick={() => remove.mutate()}>
            {m.note_delete()}
          </Button>
        </div>
        {data.hours === null ? (
          <Card className="px-[18px] py-6 text-foreground-muted">
            {m.compare_too_early({ hours: MIN_HOURS })}
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
              <KpiCard label={m.compare_better()} value={data.counts.better} />
              <KpiCard
                label={m.compare_worse()}
                value={data.counts.worse}
                tone={data.counts.worse > 0 ? 'weak' : undefined}
              />
              <KpiCard label={m.compare_same()} value={data.counts.same} />
            </div>
            <p className="m-0 text-[13px] text-foreground-muted">
              {data.hours < 24
                ? m.compare_span_hours({ hours: data.hours })
                : m.compare_span_days({ days: data.hours / 24 })}
            </p>
            <CompareTable data={data} />
          </>
        )}
      </main>
    </div>
  )
}
