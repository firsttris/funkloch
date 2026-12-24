// gzip for everything that is text: a reverse proxy may do it as well, but many installs have none.
const TEXT = /^(text\/(?!event-stream)|application\/(json|javascript|xml)|image\/svg\+xml)/
/** Below this gzip saves nothing worth the work */
const MIN_BYTES = 1024

const accepts = (request: Request) =>
  /\bgzip\b(?!\s*;\s*q=0(\.0+)?\s*(,|$))/.test(request.headers.get('accept-encoding') ?? '')

/** The built assets, compressed once; their names carry a hash, so they never change */
const assets = new Map<string, Uint8Array<ArrayBuffer>>()

/**
 * The response, gzipped when the client takes it and it is text of some size. The live stream is
 * left alone. `asset`: the name of a file that never changes, to keep its compressed form.
 */
export const compress = async (request: Request, response: Response, asset?: string) => {
  const type = response.headers.get('content-type') ?? ''
  const compressible =
    response.status === 200 &&
    response.body !== null &&
    request.method === 'GET' &&
    !response.headers.has('content-encoding') &&
    TEXT.test(type)
  if (!compressible) return response
  const headers = new Headers(response.headers)
  headers.append('vary', 'Accept-Encoding')
  if (!accepts(request)) return new Response(response.body, { status: 200, headers })
  const known = asset === undefined ? undefined : assets.get(asset)
  const plain = known ? null : new Uint8Array(await response.arrayBuffer())
  if (plain && plain.byteLength < MIN_BYTES) return new Response(plain, { status: 200, headers })
  const body = known ?? Bun.gzipSync(plain as Uint8Array<ArrayBuffer>)
  if (asset !== undefined) assets.set(asset, body)
  headers.set('content-encoding', 'gzip')
  headers.delete('content-length')
  return new Response(body, { status: 200, headers })
}
