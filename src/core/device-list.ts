// Search, filter and order of the device list: pure, over the rows of the overview.
import type { OverviewRow } from './overview'

export const SORT_KEYS = [
  'status',
  'name',
  'protocol',
  'role',
  'score',
  'battery',
  'trend',
  'lastSeen',
  'via',
] as const
export type SortKey = (typeof SORT_KEYS)[number]
export type Sort = { key: SortKey; descending: boolean }

/** The order in the URL: "score", or "-score" for descending; null for the default, worst first */
export const parseSort = (text: string): Sort | null => {
  const descending = text.startsWith('-')
  const key = SORT_KEYS.find((k) => k === (descending ? text.slice(1) : text))
  return key ? { key, descending } : null
}

/** The next order of a column: ascending, descending, back to the default */
export const nextSort = (current: string, key: SortKey): string =>
  current === key ? `-${key}` : current === `-${key}` ? '' : key

const TREND_ORDER = { down: 0, flat: 1, up: 2, none: null } as const
const STATUS_ORDER = { offline: 0, weak: 1, mid: 2, good: 3, unknown: null } as const

const sortValue = (row: OverviewRow, key: SortKey): string | number | null =>
  key === 'trend' ? TREND_ORDER[row.trend] : key === 'status' ? STATUS_ORDER[row.status] : row[key]

const compare = (a: string | number, b: string | number) =>
  typeof a === 'string' && typeof b === 'string' ? a.localeCompare(b) : Number(a) - Number(b)

/** A stable sort; rows without a value come last in both directions */
export const sortRows = <T extends OverviewRow>(rows: readonly T[], sort: Sort | null): T[] => {
  if (!sort) return [...rows]
  return [...rows].sort((a, b) => {
    const [x, y] = [sortValue(a, sort.key), sortValue(b, sort.key)]
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return sort.descending ? compare(y, x) : compare(x, y)
  })
}

/** Every word is somewhere in the name, the maker, the model, the address or the parent */
export const matches = (row: OverviewRow, query: string) => {
  const text = [row.name, row.vendor, row.model, row.address, row.via]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase()
  return query
    .toLocaleLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}
