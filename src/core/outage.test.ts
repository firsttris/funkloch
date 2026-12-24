import { describe, expect, test } from 'vitest'
import { groupOutages } from './outage'

// 1 is the coordinator; 2 a socket with 3, 4 and the router 5 behind it, 6 behind 5; 7 and 8 alone
const parents = new Map([
  [2, 1],
  [3, 2],
  [4, 2],
  [5, 2],
  [6, 5],
  [7, 1],
  [8, 1],
])
const roots = new Set([1])
const event = (deviceId: number, due = true) => ({ id: deviceId * 10, deviceId, due })
const group = (events: ReturnType<typeof event>[], offline: number[]) =>
  groupOutages(events, parents, new Set(offline), roots)

describe('groupOutages', () => {
  test('names the router closest to the root behind which everything is offline', () => {
    expect(group([event(2), event(3), event(4), event(5), event(6)], [2, 3, 4, 5, 6])).toEqual([
      { cause: 2, events: [20, 30, 40, 50, 60] },
    ])
  })

  test('the router itself may still count as online', () => {
    expect(group([event(3), event(4), event(5), event(6)], [3, 4, 5, 6])).toEqual([
      { cause: 2, events: [30, 40, 50, 60] },
    ])
  })

  test('devices still waiting join their group, one of them due is enough', () => {
    const waiting = [event(3, false), event(4), event(5, false), event(6, false), event(7, false)]
    expect(group(waiting, [3, 4, 5, 6, 7])).toEqual([{ cause: 2, events: [30, 40, 50, 60] }])
    expect(
      group(
        waiting.map((e) => ({ ...e, due: false })),
        [3, 4, 5, 6, 7],
      ),
    ).toEqual([])
  })

  test('one device behind the router that is reachable: the router is not the cause', () => {
    expect(group([event(3), event(4), event(6)], [3, 4, 6])).toEqual([
      { cause: null, events: [30, 40, 60] },
    ])
  })

  test('two devices are two messages; the root is never the cause', () => {
    expect(group([event(7), event(8)], [7, 8])).toEqual([])
    expect(group([event(3), event(7), event(8)], [3, 7, 8])).toEqual([
      { cause: null, events: [30, 70, 80] },
    ])
  })

  test('two events of one device count once, and a loop in the map ends', () => {
    expect(group([event(7), { ...event(7), id: 71 }, event(8)], [7, 8])).toEqual([])
    const loop = new Map([
      [3, 4],
      [4, 3],
    ])
    expect(groupOutages([event(3), event(4)], loop, new Set([3, 4]), roots)).toEqual([])
  })
})
