import { expireSession, getToken, reportForbidden, setToken } from '../session/sessionStore'
import { ApiError } from './errors'
import type { RefreshResponse } from './types'

type QueryValue = string | number | null | undefined

// The methods the API uses (api.md). Leaving it out sends GET.
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RequestOptions {
  method?: Method
  query?: Record<string, QueryValue>
  // Sent as JSON, so numbers stay numbers, such as { tickets: 2 }.
  body?: unknown
  // false leaves the access token out, as for refresh, which goes by its cookie alone.
  sendToken?: boolean
  // Ends the request when it aborts, such as a time limit; fetch then fails as a network error.
  signal?: AbortSignal
}

// The API rejects an empty limit or offset, and an empty filter means "no filter", so empty values
// are left out. 0 is kept: offset=0 is a real value.
function queryString(query: Record<string, QueryValue> = {}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== '' && value !== undefined && value !== null) params.append(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

// Every request goes through here. The base URL is read on each call, not when the module loads.
// T is trusted, not checked at run time: the body's shape comes from api.md.
export async function apiRequest<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.sendToken === false ? null : getToken()
  try {
    return await send<T>(path, options, token)
  } catch (error) {
    // Only INVALID_TOKEN for this session's token starts a refresh: INVALID_CREDENTIALS is a wrong
    // password at login, and a request sent without a token, or with one a new login has
    // replaced, has no session to renew (F-90, design 5).
    if (!(error instanceof ApiError) || error.code !== 'INVALID_TOKEN' || token === null) throw error
    let fresh: string
    if (renewed?.from === token && renewed.to === getToken()) {
      // A refresh already replaced this token while the request was out: send it again with the
      // new one, with no second refresh (F-322).
      fresh = renewed.to
    } else if (token === getToken()) {
      try {
        fresh = await refreshOnce(token)
      } catch {
        // The refresh cookie is gone or expired: the session is over, as before Step 6
        // (FR-AUTH-08). The page still gets the first error, so it stops loading with no 401
        // code of its own.
        expireSession(token)
        throw error
      }
    } else {
      throw error
    }
    try {
      return await send<T>(path, options, fresh)
    } catch (again) {
      // Once only: a new token that is refused too ends the session, with no second refresh, so
      // there is no loop (design 5).
      if (again instanceof ApiError && again.code === 'INVALID_TOKEN') expireSession(fresh)
      throw again
    }
  }
}

// The refresh on its way, if any. Requests whose 401s come together wait for this one, so there
// is one refresh, not one each (design 5).
let refreshing: Promise<string> | null = null

// The last token a refresh replaced, and its replacement, so a 401 for it that comes late is sent
// again rather than refreshed twice (F-322).
let renewed: { from: string; to: string } | null = null

// A new access token from the refresh cookie, stored once for every request waiting on it.
function refreshOnce(from: string): Promise<string> {
  refreshing ??= send<RefreshResponse>('/auth/refresh', { method: 'POST' }, null)
    .then(({ access_token }) => {
      // Log out or a new login came while the refresh was out: its token belongs to no session
      // now, so it is not kept, and the requests waiting on it fail (F-322).
      if (getToken() !== from) throw new Error('The session changed during the refresh.')
      setToken(access_token)
      renewed = { from, to: access_token }
      return access_token
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

// One request with the given token, or none.
async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  // A trailing "/" would give "//events", since every path starts with "/".
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
  // Without it, requests would go to "undefined/..." or to the frontend's own address.
  if (!baseUrl) throw new Error('VITE_API_BASE_URL is not set. Copy .env.example to .env.')
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  // Content-Type describes the body, so it is sent only with one: a GET or DELETE has nothing
  // to describe. It is added next to Authorization, never in place of it.
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  let response: Response
  // Only fetch is inside the try: it rejects when no usable response came back (server down,
  // offline, or blocked by CORS). An unreadable body or a bug in our own code must not turn
  // into NETWORK_ERROR.
  try {
    response = await fetch(`${baseUrl}${path}${queryString(options.query)}`, {
      method: options.method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch {
    // Status 0: the server sent nothing. People see the errorMessages text, not this message.
    throw new ApiError(0, 'NETWORK_ERROR', 'The server could not be reached.')
  }
  // 204 has no body, so there is nothing to parse (logout, delete).
  if (response.status === 204) return undefined as T
  if (!response.ok) {
    const error = await errorFrom(response)
    // The role may have changed while the person was logged in (FR-ROLE-05). The page still
    // shows the error itself (F-117).
    if (error.code === 'FORBIDDEN') reportForbidden(token)
    throw error
  }
  // A Wi-Fi login page, or a base URL that points at the frontend, answers 200 with HTML.
  // Failing to parse is the signal, not Content-Type. Only parsing is inside the try.
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError(response.status, 'UNKNOWN_ERROR', 'The server sent a body that is not JSON.')
  }
}

interface ErrorBody {
  error: { code: string; message: string }
}

// The API's error format (api.md). A proxy or gateway can answer in another one.
function isErrorBody(body: unknown): body is ErrorBody {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false
  const { error } = body
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  )
}

// Any error body not in the API's format, such as a proxy's HTML 502, is UNKNOWN_ERROR. The
// status is kept, so a later log can say what came back.
async function errorFrom(response: Response): Promise<ApiError> {
  let body: unknown
  // Only reading the body is inside the try: a body that is not JSON is expected here.
  try {
    body = await response.json()
  } catch {
    body = undefined
  }
  if (isErrorBody(body)) return new ApiError(response.status, body.error.code, body.error.message)
  return new ApiError(response.status, 'UNKNOWN_ERROR', 'The server sent an error in an unknown format.')
}
