import { getToken } from '../session/sessionStore'
import { ApiError } from './errors'

type QueryValue = string | number | null | undefined

// The methods the API uses (api.md). Leaving it out sends GET.
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RequestOptions {
  method?: Method
  query?: Record<string, QueryValue>
  // Sent as JSON, so numbers stay numbers, such as { tickets: 2 }.
  body?: unknown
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
  // A trailing "/" would give "//events", since every path starts with "/".
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')
  // Without it, requests would go to "undefined/..." or to the frontend's own address.
  if (!baseUrl) throw new Error('VITE_API_BASE_URL is not set. Copy .env.example to .env.')
  const token = getToken()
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
    })
  } catch {
    // Status 0: the server sent nothing. People see the errorMessages text, not this message.
    throw new ApiError(0, 'NETWORK_ERROR', 'The server could not be reached.')
  }
  // 204 has no body, so there is nothing to parse (logout, delete).
  if (response.status === 204) return undefined as T
  const body = await response.json()
  // Every API error has the format { error: { code, message } } (api.md).
  if (!response.ok) throw new ApiError(response.status, body.error.code, body.error.message)
  return body as T
}
