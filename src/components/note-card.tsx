// Noting what was changed in the house: the note joins the events and can be compared later.
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { m } from '~/paraglide/messages.js'
import { createNote } from '~/server/fn/notes'
import { Card, CardHint, CardTitle } from './ui/card'
import { Button, inputClass, TextField } from './ui/field'

type Props =
  /** Any device, to be picked */
  | { devices: readonly { id: number; name: string }[]; deviceId?: undefined }
  /** On the page of one device */
  | { deviceId: number; devices?: undefined }

export const NoteCard = ({ devices, deviceId }: Props) => {
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [when, setWhen] = useState('')
  const [picked, setPicked] = useState('')
  const save = useMutation({
    mutationFn: () =>
      createNote({
        data: {
          text,
          ts: when === '' ? null : new Date(when).getTime(),
          deviceId: deviceId ?? (picked === '' ? null : Number(picked)),
        },
      }),
    onSuccess: async () => {
      await Promise.all(
        ['events', 'device'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      )
      setText('')
      setWhen('')
      setPicked('')
    },
  })
  return (
    <Card className="flex flex-col gap-3 px-[18px] py-4">
      <div>
        <CardTitle>{m.note_title()}</CardTitle>
        <CardHint>{m.note_hint()}</CardHint>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <TextField
          id="note-text"
          label={m.note_text()}
          placeholder={m.note_text_example()}
          maxLength={500}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap items-end gap-3">
          {devices ? (
            <div className="flex w-full flex-col gap-1">
              <label htmlFor="note-device" className="text-xs font-medium text-foreground-muted">
                {m.note_device()}
              </label>
              <select
                id="note-device"
                value={picked}
                onChange={(e) => setPicked(e.target.value)}
                className={inputClass}
              >
                <option value="">{m.note_device_none()}</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <TextField
            id="note-when"
            type="datetime-local"
            label={m.note_when()}
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
          <Button type="submit" disabled={text.trim() === '' || save.isPending}>
            {m.note_save()}
          </Button>
        </div>
        {save.isError ? (
          <span role="alert" className="text-xs text-weak">
            {m.rules_failed()}
          </span>
        ) : null}
      </form>
    </Card>
  )
}

export const NoteLink = ({ id }: { id: number }) => (
  <Link to="/notes/$id" params={{ id }} className="self-start text-[13px] font-medium">
    {m.note_compare()}
  </Link>
)
