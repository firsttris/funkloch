// The decisions behind the login, as pure functions: cookies, same-origin checks, redirects,
// password rules and the throttle for failed logins.

export const SESSION_COOKIE = 'funkloch_session'
export const SESSION_DAYS = 30
export const MIN_PASSWORD = 10
export const MAX_PASSWORD = 200

export const parseCookies = (header: string | null): Map<string, string> =>
  new Map(
    (header ?? '').split(';').flatMap((raw) => {
      const part = raw.trim()
      const index = part.indexOf('=')
      if (index < 1) return []
      try {
        return [[part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())]]
      } catch {
        return []
      }
    }),
  )

/**
 * CSRF protection for requests that change something: a browser sends Sec-Fetch-Site and Origin
 * with a cross-site request; either one pointing elsewhere is refused (OWASP's "verifying origin
 * with standard headers"). Requests without both (curl, scripts) need the session cookie anyway.
 */
export const isSameOrigin = (request: { url: string; headers: Headers }) => {
  const site = request.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') return false
  const origin = request.headers.get('origin')
  if (!origin || origin === 'null') return origin !== 'null'
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  try {
    return new URL(origin).host === (host ?? new URL(request.url).host)
  } catch {
    return false
  }
}

/** Only paths on this site, never "//evil.example" or absolute URLs */
export const safeRedirect = (target: string | null | undefined, fallback = '/') =>
  target?.startsWith('/') && !target.startsWith('//') && !target.startsWith('/\\')
    ? target
    : fallback

export type PasswordProblem = 'too_short' | 'too_long' | 'mismatch'

export const passwordProblem = (password: string, repeat: string): PasswordProblem | null => {
  if (password.length < MIN_PASSWORD) return 'too_short'
  if (password.length > MAX_PASSWORD) return 'too_long'
  return password === repeat ? null : 'mismatch'
}

/** Failed logins per client: after 5 within 15 minutes, wait until the window has passed */
export const THROTTLE_ATTEMPTS = 5
export const THROTTLE_WINDOW = 15 * 60_000

export const throttled = (failures: readonly number[], now: number) =>
  failures.filter((ts) => now - ts < THROTTLE_WINDOW).length >= THROTTLE_ATTEMPTS

export const recordFailure = (failures: readonly number[], now: number) => [
  ...failures.filter((ts) => now - ts < THROTTLE_WINDOW),
  now,
]

/**
 * The client a failed login is counted for. A proxy appends the address it sees to
 * X-Forwarded-For (nginx $proxy_add_x_forwarded_for), so only the last entry is its own; the
 * earlier ones are whatever the client sent. Without a proxy it is the address of the connection,
 * so one client's wrong passwords do not lock out the others.
 */
export const clientOf = (header: string | null, address: string | null) =>
  header?.split(',').at(-1)?.trim() || address || 'local'

/** The failures still inside the window, without the clients that have none left */
export const pruneFailures = (failures: ReadonlyMap<string, readonly number[]>, now: number) =>
  new Map(
    [...failures]
      .map(([key, list]) => [key, list.filter((ts) => now - ts < THROTTLE_WINDOW)] as const)
      .filter(([, list]) => list.length > 0),
  )

/** Secure cookies behind https, including a proxy that terminates TLS */
export const isHttps = (request: { url: string; headers: Headers }) =>
  request.headers.get('x-forwarded-proto') === 'https' || new URL(request.url).protocol === 'https:'

export const sessionCookie = (token: string, secure: boolean, maxAgeDays = SESSION_DAYS) =>
  [
    `${SESSION_COOKIE}=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.round(maxAgeDays * 86_400)}`,
    ...(secure ? ['Secure'] : []),
  ].join('; ')

export const clearedSessionCookie = (secure: boolean) => sessionCookie('', secure, 0)
