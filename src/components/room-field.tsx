// Choosing a room: a filter for the lists, and a field that suggests the rooms in use.
import { type ComponentProps, useId } from 'react'
import { NO_ROOM } from '~/core/device-list'
import { m } from '~/paraglide/messages.js'
import { inputClass } from './ui/field'

/**
 * Shows nothing until a device has a room. A chosen room that no device is in any more (renamed, or
 * an old link) stays an option, so the select says what the list is filtered by.
 */
export const RoomFilter = ({
  rooms,
  value,
  onChange,
}: {
  rooms: readonly string[]
  value: string
  onChange: (room: string) => void
}) => {
  const known = value === '' || value === NO_ROOM || rooms.includes(value)
  const options = known ? rooms : [...rooms, value]
  return options.length === 0 ? null : (
    <select
      aria-label={m.room_filter()}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={inputClass}
    >
      <option value="">{m.room_all()}</option>
      {options.map((room) => (
        <option key={room} value={room}>
          {room}
        </option>
      ))}
      <option value={NO_ROOM}>{m.room_none()}</option>
    </select>
  )
}

export const RoomInput = ({
  rooms,
  ...props
}: ComponentProps<'input'> & { rooms: readonly string[] }) => {
  const list = useId()
  return (
    <>
      <input list={list} maxLength={60} placeholder={m.room()} {...props} />
      <datalist id={list}>
        {rooms.map((room) => (
          <option key={room} value={room} />
        ))}
      </datalist>
    </>
  )
}
