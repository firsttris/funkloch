// Settings → Device names: an own name per device, and the way out for an old entry of a device
// that now shows up under a new address: merge it into the new one, or remove it.
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { roleLabel } from '~/components/labels'
import { roomsOf } from '~/core/device-list'
import type { Role } from '~/core/types'
import { cn } from '~/lib/cn'
import { ago } from '~/lib/format'
import { m } from '~/paraglide/messages.js'
import { type getSettingsPage, hideDevice, mergeDevice, renameDevice } from '~/server/fn/admin'
import { RoomInput } from './room-field'
import { Button, inputClass } from './ui/field'

type Device = Awaited<ReturnType<typeof getSettingsPage>>['devices'][number]

const PAGES = ['settings-page', 'overview', 'device', 'network', 'heatmap', 'events']

/** Every page that shows a device's name or the device itself has to load again */
const useRefresh = () => {
  const queryClient = useQueryClient()
  return () => {
    for (const key of PAGES) queryClient.invalidateQueries({ queryKey: [key] })
  }
}

export const DeviceNames = ({ devices, now }: { devices: readonly Device[]; now: number }) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-[1020px] border-collapse text-[13px]">
      <thead>
        <tr className="text-left text-xs text-foreground-subtle">
          <th scope="col" className="py-2 font-medium">
            {m.col_device()}
          </th>
          <th scope="col" className="py-2 font-medium">
            {m.col_protocol()}
          </th>
          <th scope="col" className="py-2 font-medium">
            {m.detail_address()}
          </th>
          <th scope="col" className="py-2 font-medium">
            {m.settings_names_and_rooms()}
          </th>
          <th scope="col" className="py-2 font-medium">
            {m.settings_actions()}
          </th>
        </tr>
      </thead>
      <tbody>
        {devices.map((device) => (
          <NameRow
            key={device.id}
            device={device}
            now={now}
            rooms={roomsOf(devices)}
            others={devices.filter((d) => d.protocol === device.protocol && d.id !== device.id)}
          />
        ))}
      </tbody>
    </table>
  </div>
)

const NameRow = ({
  device,
  now,
  rooms,
  others,
}: {
  device: Device
  now: number
  rooms: readonly string[]
  others: readonly Device[]
}) => {
  const refresh = useRefresh()
  const [name, setName] = useState(device.customName ?? '')
  const [room, setRoom] = useState(device.room ?? '')
  const rename = useMutation({
    mutationFn: () => renameDevice({ data: { id: device.id, name, room } }),
    onSuccess: refresh,
  })
  const changed = name.trim() !== (device.customName ?? '') || room.trim() !== (device.room ?? '')
  return (
    <tr className="border-t border-border-subtle">
      <td className="py-2 pr-3">
        <span className="font-medium">{device.name}</span>
        <span className="block text-xs text-foreground-subtle">
          {roleLabel(device.role as Role)} ·{' '}
          {m.settings_last_seen({ ago: ago(device.lastSeen, now) })}
        </span>
      </td>
      <td className="py-2 pr-3">{device.protocolLabel}</td>
      <td className="py-2 pr-3 font-mono text-xs">{device.address}</td>
      <td className="py-2 pr-3">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            rename.mutate()
          }}
        >
          <input
            aria-label={m.settings_name_for({ name: device.name })}
            value={name}
            maxLength={100}
            placeholder={device.name}
            onChange={(event) => setName(event.target.value)}
            className={cn(inputClass, 'w-full max-w-64')}
          />
          <RoomInput
            rooms={rooms}
            aria-label={m.room_for({ name: device.name })}
            value={room}
            onChange={(event) => setRoom(event.target.value)}
            className={cn(inputClass, 'w-32')}
          />
          <Button type="submit" disabled={!changed || rename.isPending}>
            {m.settings_save()}
          </Button>
          {rename.isSuccess && !changed ? (
            <span role="status" className="text-xs text-good">
              {m.settings_name_saved()}
            </span>
          ) : null}
        </form>
      </td>
      <td className="py-2">
        <OldEntry device={device} others={others} />
      </td>
    </tr>
  )
}

/** A button that asks once more before it acts */
const ConfirmButton = ({
  label,
  disabled,
  onConfirm,
}: {
  label: string
  disabled?: boolean
  onConfirm: () => void
}) => {
  const [armed, setArmed] = useState(false)
  return (
    <Button
      disabled={disabled}
      onClick={() => {
        if (!armed) return setArmed(true)
        setArmed(false)
        onConfirm()
      }}
      onBlur={() => setArmed(false)}
      className={cn(armed && 'border-weak text-weak')}
    >
      {armed ? m.settings_confirm() : label}
    </Button>
  )
}

const OldEntry = ({ device, others }: { device: Device; others: readonly Device[] }) => {
  const refresh = useRefresh()
  const [into, setInto] = useState('')
  const merge = useMutation({
    mutationFn: () => mergeDevice({ data: { id: device.id, into: Number(into) } }),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: () => hideDevice({ data: { id: device.id } }),
    onSuccess: refresh,
  })
  const busy = merge.isPending || remove.isPending
  return (
    <div className="flex items-center gap-2">
      {others.length > 0 ? (
        <>
          <select
            aria-label={m.settings_merge_into({ name: device.name })}
            value={into}
            onChange={(event) => setInto(event.target.value)}
            className={cn(inputClass, 'w-44')}
          >
            <option value="">{m.settings_merge_choose()}</option>
            {others.map((other) => (
              <option key={other.id} value={other.id}>
                {other.customName ?? other.name}
              </option>
            ))}
          </select>
          <ConfirmButton
            label={m.settings_merge()}
            disabled={into === '' || busy}
            onConfirm={() => merge.mutate()}
          />
        </>
      ) : null}
      <ConfirmButton
        label={m.settings_remove()}
        disabled={busy}
        onConfirm={() => remove.mutate()}
      />
    </div>
  )
}
