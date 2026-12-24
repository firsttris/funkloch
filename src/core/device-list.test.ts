import { describe, expect, test } from 'vitest'
import { inRoom, matches, NO_ROOM, nextSort, parseSort, roomsOf, sortRows } from './device-list'
import { rulesOf } from './device-rules'
import type { OverviewRow } from './overview'

const row = (name: string, more: Partial<OverviewRow> = {}): OverviewRow => ({
  id: 1,
  protocol: 'zigbee',
  address: '0x00158d0005a1b201',
  name,
  model: 'MCCGQ11LM',
  vendor: 'Aqara',
  role: 'end_device',
  online: true,
  lastSeen: 0,
  battery: null,
  rules: rulesOf(null),
  room: null,
  status: 'good',
  score: 80,
  spark: [],
  trend: 'flat',
  via: 'Lampe Küche',
  ...more,
})

const names = (rows: OverviewRow[]) => rows.map((r) => r.name)

describe('sort in the URL', () => {
  test('reads a column and its direction, anything else is the default', () => {
    expect(parseSort('score')).toEqual({ key: 'score', descending: false })
    expect(parseSort('-lastSeen')).toEqual({ key: 'lastSeen', descending: true })
    expect(parseSort('')).toBeNull()
    expect(parseSort('nope')).toBeNull()
  })

  test('a column goes ascending, descending, default', () => {
    expect(nextSort('', 'name')).toBe('name')
    expect(nextSort('name', 'name')).toBe('-name')
    expect(nextSort('-name', 'name')).toBe('')
    expect(nextSort('-name', 'score')).toBe('score')
  })
})

describe('sortRows', () => {
  const rows = [row('b', { battery: 40 }), row('a'), row('c', { battery: 5 })]

  test('without an order the rows stay as they are', () => {
    expect(names(sortRows(rows, null))).toEqual(['b', 'a', 'c'])
  })

  test('a device without a value is last in both directions', () => {
    expect(names(sortRows(rows, parseSort('battery')))).toEqual(['c', 'b', 'a'])
    expect(names(sortRows(rows, parseSort('-battery')))).toEqual(['b', 'c', 'a'])
  })

  test('the trend sorts falling first, not by the alphabet', () => {
    const trends = [row('flat'), row('up', { trend: 'up' }), row('down', { trend: 'down' })]
    expect(names(sortRows(trends, parseSort('trend')))).toEqual(['down', 'flat', 'up'])
  })
})

describe('matches', () => {
  test('every word counts, in any field and case', () => {
    expect(matches(row('Türsensor Garage'), 'aqara GARAGE')).toBe(true)
    expect(matches(row('Türsensor Garage'), 'küche')).toBe(true)
    expect(matches(row('Türsensor Garage'), 'a1b201')).toBe(true)
    expect(matches(row('Türsensor Garage'), 'garage ikea')).toBe(false)
    expect(matches(row('Türsensor Garage'), ' ')).toBe(true)
  })
})

describe('rooms', () => {
  const rows = [
    row('a', { room: 'Keller' }),
    row('b'),
    row('c', { room: 'Bad' }),
    row('d', { room: 'Keller' }),
  ]

  test('each room in use once, by name', () => {
    expect(roomsOf(rows)).toEqual(['Bad', 'Keller'])
  })

  test('a room, no room, or any', () => {
    const chosen = (room: string) => names(rows.filter((r) => inRoom(r, room)))
    expect(chosen('Keller')).toEqual(['a', 'd'])
    expect(chosen(NO_ROOM)).toEqual(['b'])
    expect(chosen('')).toHaveLength(4)
  })

  test('the search finds the room', () => {
    expect(matches(row('Steckdose', { room: 'Keller' }), 'keller')).toBe(true)
  })
})
