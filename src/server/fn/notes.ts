// Notes: what the user changed in the house, to compare the time before and after.
import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { MINUTE } from '~/core/types'
import { addNote, deleteNote } from '~/db/store'
import { getRuntime } from '../runtime'
import { noteView } from '../views/note'

const id = z.number().int().positive()

export const getNote = createServerFn({ method: 'GET' })
  .validator(z.object({ id }))
  .handler(({ data }) => {
    const view = noteView(getRuntime().viewContext(), data.id)
    if (!view) throw notFound()
    return view
  })

/** `ts`: when it happened, null for now; a time in the future becomes now */
export const createNote = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      text: z.string().trim().min(1).max(500),
      ts: z.number().int().min(MINUTE).nullable(),
      deviceId: id.nullable(),
    }),
  )
  .handler(({ data }) => {
    const runtime = getRuntime()
    const { now } = runtime.viewContext()
    return { id: addNote(runtime.db, { ...data, ts: Math.min(data.ts ?? now, now) }) }
  })

export const removeNote = createServerFn({ method: 'POST' })
  .validator(z.object({ id }))
  .handler(({ data }) => ({ ok: deleteNote(getRuntime().db, data.id) }))
