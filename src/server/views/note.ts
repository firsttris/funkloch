import '@tanstack/react-start/server-only'
import { and, eq } from 'drizzle-orm'
import { byChange, compareDevice, comparedSpans } from '~/core/compare'
import { deviceById, displayName, hourlyCells, listedDevices } from '~/db/queries'
import { events } from '~/db/schema'
import type { ViewContext } from './context'
import { adapterStates, protocolInfo } from './shared'

/**
 * A note with every device before and after it; a note on a device looks at its network only.
 * Null when there is no such note.
 */
export const noteView = ({ db, now, adapters }: ViewContext, id: number) => {
  const note = db
    .select()
    .from(events)
    .where(and(eq(events.id, id), eq(events.kind, 'note')))
    .get()
  if (!note) return null
  const device = note.deviceId === null ? undefined : deviceById(db, note.deviceId)
  const spans = comparedSpans(note.ts, now)
  const devices = listedDevices(db).filter((d) => !device || d.protocol === device.protocol)
  const cells = spans
    ? Map.groupBy(hourlyCells(db, spans.before.from), (c) => c.deviceId)
    : new Map()
  const rows = spans
    ? devices
        .map((d) => ({
          id: d.id,
          name: displayName(d),
          protocol: d.protocol,
          ...compareDevice(cells.get(d.id) ?? [], spans),
        }))
        .sort((a, b) => byChange(a, b) || a.name.localeCompare(b.name))
    : []
  const count = (verdict: (typeof rows)[number]['verdict']) =>
    rows.filter((r) => r.verdict === verdict).length
  return {
    now,
    note: { id: note.id, ts: note.ts, text: String(note.details?.text ?? '') },
    device: device ? { id: device.id, name: displayName(device) } : null,
    adapters: adapterStates(adapters),
    protocols: protocolInfo([...new Set(rows.map((r) => r.protocol))]),
    /** Null while too little time has passed */
    hours: spans ? (spans.after.to - spans.after.from) / 3_600_000 : null,
    counts: { better: count('better'), worse: count('worse'), same: count('same') },
    rows,
  }
}

export type NoteView = NonNullable<ReturnType<typeof noteView>>
