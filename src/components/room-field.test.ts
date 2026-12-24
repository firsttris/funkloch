import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { RoomFilter } from './room-field'

const html = (rooms: string[], value: string) =>
  renderToString(createElement(RoomFilter, { rooms, value, onChange: () => {} }))

describe('RoomFilter', () => {
  test('is not there while no device has a room', () => {
    expect(html([], '')).toBe('')
  })

  // The room is in the URL: renaming it, then going back, leaves a filter for a room without devices
  test('shows the chosen room when no device is in it any more, so it can be cleared', () => {
    expect(html(['Keller'], 'Oben')).toContain('<option value="Oben" selected="">Oben</option>')
    expect(html([], 'Oben')).toContain('<option value="Oben" selected="">Oben</option>')
  })
})
