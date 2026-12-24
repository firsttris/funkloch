// serve.ts in a folder of its own, with a stand-in for the build: what it hands to the app
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'

/** Answers with the name an asset is kept under, instead of compressing it */
const APP = `export default {
  fetch: () => new Response('app'),
  compress: async (_request, response, asset) => {
    response.headers.set('x-asset', asset ?? '')
    return response
  },
  stop: async () => {},
}`

const freePort = async () => {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const { port } = probe
  await probe.stop(true)
  return port
}

let dir = ''
let base = ''
let server: ReturnType<typeof Bun.spawn>

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'funkloch-serve-'))
  mkdirSync(join(dir, 'dist/client/assets'), { recursive: true })
  mkdirSync(join(dir, 'dist/server'), { recursive: true })
  copyFileSync(join(process.cwd(), 'serve.ts'), join(dir, 'serve.ts'))
  writeFileSync(join(dir, 'dist/server/server.js'), APP)
  writeFileSync(join(dir, 'dist/client/assets/a-1.js'), 'a')
  writeFileSync(join(dir, 'dist/client/favicon.svg'), '<svg/>')
  const port = await freePort()
  base = `http://localhost:${port}`
  server = Bun.spawn([process.execPath, 'serve.ts'], {
    cwd: dir,
    env: { ...process.env, PORT: String(port) },
    stdout: 'ignore',
    stderr: 'inherit',
  })
  for (let i = 0; i < 100; i++) {
    if (await fetch(base).catch(() => null)) return
    await Bun.sleep(50)
  }
  throw new Error('serve.ts did not start')
}, 10_000)

afterAll(async () => {
  server.kill()
  await server.exited
  rmSync(dir, { recursive: true, force: true })
})

test('an asset is kept under one name, however its address is spelled', async () => {
  const names = await Promise.all(
    ['/assets/a-1.js', '/assets//a-1.js', '/assets///a-1.js', '/assets/%61-1.js'].map(
      async (path) => {
        const response = await fetch(base + path)
        expect(await response.text()).toBe('a')
        return response.headers.get('x-asset')
      },
    ),
  )
  // Every other name would keep one more copy in memory, for anyone who asks, without a session
  expect(new Set(names)).toEqual(new Set(['/assets/a-1.js']))
})

test('a file outside the assets is not kept, nor cached for good', async () => {
  const response = await fetch(`${base}/assets/..%2Ffavicon.svg`)
  expect(response.headers.get('x-asset')).toBe('')
  expect(response.headers.get('cache-control')).toBeNull()
})
