// The table of the device list. Its order comes from the URL (core/device-list.ts), not from
// TanStack Table: the rows arrive sorted.
import { Link } from '@tanstack/react-router'
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, BellOff } from 'lucide-react'
import { useMemo } from 'react'
import { parseSort, SORT_KEYS, type SortKey } from '~/core/device-list'
import { cn } from '~/lib/cn'
import { ago, modelText, number } from '~/lib/format'
import { m } from '~/paraglide/messages.js'
import type { Overview } from '~/server/views/overview'
import { roleLabel, statusVar, trendColor, trendLabel } from './labels'
import { ProtocolBadge } from './protocol-badge'
import { Sparkline } from './sparkline'
import { StatusLabel } from './status'

export type Row = Overview['rows'][number]

const features = tableFeatures({})
const helper = createColumnHelper<typeof features, Row>()

const WIDTHS: Record<string, string> = {
  status: '100px',
  name: 'minmax(190px,2fr)',
  protocol: '80px',
  role: '120px',
  score: 'minmax(130px,1.3fr)',
  battery: '70px',
  spark: '130px',
  trend: '90px',
  lastSeen: '110px',
  via: 'minmax(140px,1.4fr)',
}

const Silenced = ({ mode }: { mode: Row['rules']['mode'] }) =>
  mode === 'normal' ? null : (
    <BellOff
      role="img"
      aria-label={mode === 'muted' ? m.badge_muted() : m.badge_ignored()}
      className="ml-1.5 inline size-3.5 text-foreground-subtle"
    />
  )

const useColumns = (
  now: number,
  rangeShort: string,
  labels: Map<string, string>,
  batteryWarnAt: number,
) => {
  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('status', {
          header: m.col_status(),
          cell: (c) => <StatusLabel status={c.getValue()} />,
        }),
        helper.accessor('name', {
          header: m.col_device(),
          cell: (c) => (
            <div className="flex min-w-0 flex-col">
              <Link
                to="/devices/$id"
                params={{ id: c.row.original.id }}
                className="font-semibold no-underline hover:text-zigbee"
              >
                {c.getValue()}
                <Silenced mode={c.row.original.rules.mode} />
              </Link>
              <span className="truncate text-xs text-foreground-subtle">
                {[c.row.original.room, modelText(c.row.original.vendor, c.row.original.model)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          ),
        }),
        helper.accessor('protocol', {
          header: m.col_protocol(),
          cell: (c) => (
            <ProtocolBadge
              protocol={c.getValue()}
              label={labels.get(c.getValue()) ?? c.getValue()}
            />
          ),
        }),
        helper.accessor('role', {
          header: m.col_role(),
          cell: (c) => (
            <span className="text-[13px] text-foreground-muted">{roleLabel(c.getValue())}</span>
          ),
        }),
        helper.accessor('score', {
          header: m.col_signal(),
          cell: (c) => (
            <div className="flex flex-col gap-[5px]">
              <div className="h-1.5 overflow-hidden rounded-[3px] bg-track">
                <div
                  className="h-1.5 rounded-[3px]"
                  style={{
                    width: `${c.getValue() ?? 0}%`,
                    background: statusVar[c.row.original.status],
                  }}
                />
              </div>
              <span className="font-mono text-xs text-foreground-muted">
                {c.row.original.rawText ?? '–'}
              </span>
            </div>
          ),
        }),
        helper.accessor('battery', {
          header: m.col_battery(),
          cell: (c) => {
            const percent = c.getValue()
            const low = percent !== null && percent <= batteryWarnAt
            return percent === null ? (
              <span className="text-[13px] text-foreground-subtle">–</span>
            ) : (
              <span
                className={cn(
                  'font-mono text-xs',
                  low ? 'font-semibold text-weak' : 'text-foreground-muted',
                )}
              >
                {number(percent)} %
              </span>
            )
          },
        }),
        helper.accessor('spark', {
          header: m.col_history({ range: rangeShort }),
          cell: (c) => (
            <Sparkline
              values={c.getValue()}
              color={statusVar[c.row.original.status]}
              label={m.spark_label({ range: rangeShort, trend: trendLabel(c.row.original.trend) })}
            />
          ),
        }),
        helper.accessor('trend', {
          header: m.col_trend(),
          cell: (c) => (
            <span className={cn('text-[13px] font-medium', trendColor[c.getValue()])}>
              {trendLabel(c.getValue())}
            </span>
          ),
        }),
        helper.accessor('lastSeen', {
          header: m.col_last_seen(),
          cell: (c) => (
            <span className="font-mono text-xs text-foreground-muted">
              {ago(c.getValue(), now)}
            </span>
          ),
        }),
        helper.accessor('via', {
          header: m.col_via(),
          cell: (c) => (
            <span className="text-[13px] text-foreground-muted">{c.getValue() ?? '–'}</span>
          ),
        }),
      ]),
    [now, rangeShort, labels, batteryWarnAt],
  )
  return columns
}

const isSortKey = (id: string): id is SortKey => SORT_KEYS.some((key) => key === id)

const HeaderCell = ({
  id,
  label,
  sort,
  onSort,
}: {
  id: string
  label: string
  sort: string
  onSort: (key: SortKey) => void
}) => {
  const current = parseSort(sort)
  const active = current?.key === id ? current : null
  const Arrow = active?.descending ? ArrowDown : ArrowUp
  return (
    <th
      scope="col"
      className="text-left font-medium"
      aria-sort={active ? (active.descending ? 'descending' : 'ascending') : undefined}
    >
      {isSortKey(id) ? (
        <button
          type="button"
          onClick={() => onSort(id)}
          className="-mx-1 inline-flex min-h-7 cursor-pointer items-center gap-1 rounded px-1 font-medium whitespace-nowrap hover:text-foreground"
        >
          {label}
          {active ? <Arrow aria-hidden="true" className="size-3" /> : null}
        </button>
      ) : (
        label
      )}
    </th>
  )
}

export const DeviceTable = ({
  rows,
  now,
  rangeShort,
  protocolLabels,
  batteryWarnAt,
  hidden,
  sort,
  onSort,
}: {
  rows: Row[]
  now: number
  rangeShort: string
  protocolLabels: Map<string, string>
  batteryWarnAt: number
  /** Columns that say nothing here, e.g. the protocol when there is only one */
  hidden: ReadonlySet<string>
  /** As in the URL, see parseSort */
  sort: string
  onSort: (key: SortKey) => void
}) => {
  const columns = useColumns(now, rangeShort, protocolLabels, batteryWarnAt)
  const table = useTable({ features, columns, data: rows })
  const shown = (id: string) => !hidden.has(id)
  // One grid for header and rows
  const gridTemplateColumns = Object.entries(WIDTHS)
    .flatMap(([id, width]) => (shown(id) ? [width] : []))
    .join(' ')
  const line = 'grid items-center gap-3 px-[18px]'
  return (
    <table className="block min-w-[1240px]">
      <thead className="block">
        {table.getHeaderGroups().map((group) => (
          <tr
            key={group.id}
            style={{ gridTemplateColumns }}
            className={cn(
              line,
              'border-b border-border bg-surface-muted py-1.5 text-xs font-medium text-foreground-subtle',
            )}
          >
            {group.headers
              .filter((h) => shown(h.column.id))
              .map((header) => (
                <HeaderCell
                  key={header.id}
                  id={header.column.id}
                  label={String(header.column.columnDef.header ?? '')}
                  sort={sort}
                  onSort={onSort}
                />
              ))}
          </tr>
        ))}
      </thead>
      <tbody className="block">
        {table.getRowModel().rows.map((row) => (
          <tr
            key={row.id}
            data-testid="device-row"
            style={{ gridTemplateColumns }}
            className={cn(line, 'border-b border-border-subtle py-[11px]')}
          >
            {row
              .getAllCells()
              .filter((cell) => shown(cell.column.id))
              .map((cell) => (
                <td key={cell.id} className="min-w-0">
                  <table.FlexRender cell={cell} />
                </td>
              ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
