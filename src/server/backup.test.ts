import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { openDb } from '~/db/client'
import { getSetting, setSetting } from '~/db/store'
import { backupResponse, removeStaleBackups } from './backup'

let dir = ''
const setup = () => {
  dir = mkdtempSync(join(tmpdir(), 'funkloch-backup-'))
  return openDb(join(dir, 'funkloch.db'))
}
const copies = () => readdirSync(dir).filter((name) => name.startsWith('backup-'))
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('backupResponse', () => {
  test('the download opens as a database with everything in it and leaves no file behind', async () => {
    const db = setup()
    setSetting(db, 'probe', 'kept')
    const response = backupResponse(db, dir, Date.parse('2026-12-24T12:00:00Z'))
    expect(response.headers.get('content-disposition')).toContain('funkloch-2026-12-24.db')
    const file = await response.arrayBuffer()
    expect(file.byteLength).toBe(Number(response.headers.get('content-length')))
    expect(copies()).toEqual([])

    writeFileSync(join(dir, 'restored.db'), new Uint8Array(file))
    expect(getSetting(openDb(join(dir, 'restored.db')), 'probe')).toBe('kept')
  })

  test('a download that is given up leaves no file behind either', async () => {
    const response = backupResponse(setup(), dir, 0)
    expect(copies()).toHaveLength(1)
    await response.body?.cancel()
    expect(copies()).toEqual([])
  })

  test('the start clears copies a crash left, and nothing else', () => {
    setup()
    writeFileSync(join(dir, 'backup-1.tmp'), '')
    writeFileSync(join(dir, 'backup-mine.db'), '')
    removeStaleBackups(dir)
    expect(copies()).toEqual(['backup-mine.db'])
    expect(readdirSync(dir)).toContain('funkloch.db')
  })
})
