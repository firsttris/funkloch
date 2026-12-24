import { describe, expect, test } from 'vitest'
import { compress } from './compress'

const request = (encoding = 'gzip, br', method = 'GET') =>
  new Request('http://localhost/x', { method, headers: { 'accept-encoding': encoding } })
const text = 'Funkloch '.repeat(1000)
const answer = (type = 'text/html; charset=utf-8', body = text) =>
  new Response(body, { headers: { 'content-type': type, vary: 'Cookie' } })

describe('compress', () => {
  test('text goes out as gzip and is the same when unpacked', async () => {
    const response = await compress(request(), answer())
    expect(response.headers.get('content-encoding')).toBe('gzip')
    expect(response.headers.get('vary')).toBe('Cookie, Accept-Encoding')
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect(bytes.byteLength).toBeLessThan(text.length / 10)
    expect(new TextDecoder().decode(Bun.gunzipSync(bytes))).toBe(text)
  })

  test('not for a client that does not take it, small answers, fonts and errors', async () => {
    const encoding = async (response: Promise<Response>) =>
      (await response).headers.get('content-encoding')
    expect(await encoding(compress(request('identity'), answer()))).toBeNull()
    expect(await encoding(compress(request('gzip;q=0'), answer()))).toBeNull()
    expect(await encoding(compress(request(), answer('text/html', 'short')))).toBeNull()
    expect(await encoding(compress(request(), answer('font/woff2')))).toBeNull()
    const error = new Response(text, { status: 500, headers: { 'content-type': 'text/html' } })
    expect(await compress(request(), error)).toBe(error)
  })

  test('the live stream passes through untouched', async () => {
    const stream = new Response(new ReadableStream(), {
      headers: { 'content-type': 'text/event-stream; charset=utf-8' },
    })
    expect(await compress(request(), stream)).toBe(stream)
  })

  test('an asset is compressed once', async () => {
    const first = await compress(request(), answer('text/javascript', text), '/assets/a-1.js')
    const again = await compress(request(), answer('text/javascript', 'other'), '/assets/a-1.js')
    expect(await again.arrayBuffer()).toEqual(await first.arrayBuffer())
  })
})
