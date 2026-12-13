import { format } from 'node:util'
import { afterEach, expect, test, vi } from 'vitest'
import { refresh } from './auth'
import { apiRequest } from './client'
import { ApiError } from './errors'
import { getToken, getUser, setOnExpired, setToken, setUser } from '../session/sessionStore'
import { ASHA } from '../test/fixtures'

// A real Response, cloned on each call, because a body can be read only once.
function stubFetch(response: Response = Response.json({})) {
  const fetchMock = vi.fn<typeof fetch>(async () => response.clone())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  // Puts back console and any other spied method, so a spy never leaks into the next test.
  vi.restoreAllMocks()
})

test('apiRequest builds the URL from VITE_API_BASE_URL', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = stubFetch()

  await apiRequest('/events')

  expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/events', expect.anything())
})

test('apiRequest with a base URL ending in "/" gives no double slash', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api/')
  const fetchMock = stubFetch()

  await apiRequest('/events')

  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/events')
})

test.each([
  { id: 'missing', value: undefined },
  { id: 'empty', value: '' },
])('apiRequest with VITE_API_BASE_URL $id gives a clear error and calls nothing', async ({ value }) => {
  vi.stubEnv('VITE_API_BASE_URL', value)
  const fetchMock = stubFetch()

  await expect(apiRequest('/events')).rejects.toThrow('VITE_API_BASE_URL is not set')
  expect(fetchMock).not.toHaveBeenCalled()
})

test.each([
  { id: 'a token', token: 'abc.def.ghi', header: 'Bearer abc.def.ghi' },
  { id: 'no token', token: null, header: null },
])('apiRequest with $id sends Authorization: $header', async ({ token, header }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = stubFetch()
  setToken(token)

  await apiRequest('/auth/me')

  const init = fetchMock.mock.calls[0][1]
  expect(new Headers(init?.headers).get('Authorization')).toBe(header)
})

test('apiRequest sends the method and a JSON body, and keeps Authorization', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = stubFetch()
  setToken('abc.def.ghi')

  await apiRequest('/events/7/book', { method: 'POST', body: { tickets: 2 } })

  const init = fetchMock.mock.calls[0][1]
  const headers = new Headers(init?.headers)
  expect(init?.method).toBe('POST')
  expect(init?.body).toBe('{"tickets":2}')
  expect(headers.get('Content-Type')).toBe('application/json')
  expect(headers.get('Authorization')).toBe('Bearer abc.def.ghi')
})

test('apiRequest leaves out empty query values but keeps 0', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = stubFetch()

  await apiRequest('/events/search', {
    query: { name: 'rock', venue: '', category: undefined, price_min: null, limit: 20, offset: 0 },
  })

  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/events/search?name=rock&limit=20&offset=0')
})

test('apiRequest returns the parsed body', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(Response.json({ id: 7, name: 'Rock Night', price: '4500.00' }))

  await expect(apiRequest('/events/7')).resolves.toEqual({ id: 7, name: 'Rock Night', price: '4500.00' })
})

test('apiRequest returns nothing for 204', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(new Response(null, { status: 204 }))

  await expect(apiRequest('/auth/logout')).resolves.toBeUndefined()
})

test('apiRequest throws ApiError with status, code and message from the error body', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(
    Response.json({ error: { code: 'NOT_ENOUGH_SEATS', message: 'Only 3 seats are available.' } }, { status: 409 }),
  )

  const error = await apiRequest('/events/7/book').catch((caught: unknown) => caught)

  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status: 409, code: 'NOT_ENOUGH_SEATS', message: 'Only 3 seats are available.' })
})

test('apiRequest throws NETWORK_ERROR with status 0 when the server cannot be reached', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    }),
  )

  const error = await apiRequest('/events').catch((caught: unknown) => caught)

  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
})

test.each([
  { id: 'JSON of another shape', response: () => Response.json({ detail: 'Bad Gateway' }, { status: 502 }) },
  {
    id: 'text that is not JSON',
    response: () =>
      new Response('<html>502 Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }),
  },
])('apiRequest with an error body of $id throws UNKNOWN_ERROR and keeps the status', async ({ response }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(response())

  const error = await apiRequest('/events').catch((caught: unknown) => caught)

  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' })
})

test('apiRequest with a success body that is not JSON throws UNKNOWN_ERROR and keeps the status', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(new Response('<html>Log in to the Wi-Fi</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }))

  const error = await apiRequest('/events').catch((caught: unknown) => caught)

  expect(error).toBeInstanceOf(ApiError)
  expect(error).toMatchObject({ status: 200, code: 'UNKNOWN_ERROR' })
})

test.each([
  { id: 'a success', response: () => Response.json({ id: 1 }, { status: 201 }) },
  {
    id: 'an error',
    response: () =>
      Response.json({ error: { code: 'NOT_ENOUGH_SEATS', message: 'Only 1 seat is available.' } }, { status: 409 }),
  },
])('apiRequest never writes the token or request body to the console, after $id', async ({ response }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(response())
  const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => {}),
  )
  setToken('abc.def.ghi')

  await apiRequest('/events/7/book', { method: 'POST', body: { tickets: 2 } }).catch(() => undefined)

  // format() renders each call as the console would print it, objects included.
  const printed = spies.flatMap((spy) => spy.mock.calls.map((args) => format(...args))).join('\n')
  expect(printed).not.toContain('abc.def.ghi')
  expect(printed).not.toContain('tickets')
})

test.each([
  {
    id: 'INVALID_TOKEN with a token',
    outcome: 'ends',
    token: 'abc.def.ghi',
    code: 'INVALID_TOKEN',
    calls: 1,
    tokenAfter: null,
  },
  // A wrong password at login: the old token, if any, is still good.
  {
    id: 'INVALID_CREDENTIALS with a token',
    outcome: 'keeps',
    token: 'abc.def.ghi',
    code: 'INVALID_CREDENTIALS',
    calls: 0,
    tokenAfter: 'abc.def.ghi',
  },
  // No token was sent, so there is no session for this answer to end.
  {
    id: 'INVALID_TOKEN without a token',
    outcome: 'does not end',
    token: null,
    code: 'INVALID_TOKEN',
    calls: 0,
    tokenAfter: null,
  },
])('a 401 $id $outcome the session', async ({ token, code, calls, tokenAfter }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(Response.json({ error: { code, message: 'Not allowed.' } }, { status: 401 }))
  setToken(token)
  const onExpired = vi.fn()
  setOnExpired(onExpired)

  await expect(apiRequest('/auth/me')).rejects.toMatchObject({ status: 401, code })

  expect(onExpired).toHaveBeenCalledTimes(calls)
  expect(getToken()).toBe(tokenAfter)
})

test('two requests that both get a 401 INVALID_TOKEN end the session only once', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  stubFetch(Response.json({ error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }, { status: 401 }))
  setToken('abc.def.ghi')
  const onExpired = vi.fn()
  setOnExpired(onExpired)

  // Both are sent with the same token before either answer arrives, as from one page.
  const results = await Promise.allSettled([apiRequest('/auth/me'), apiRequest('/bookings')])

  expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected'])
  expect(onExpired).toHaveBeenCalledTimes(1)
})

test('a 401 INVALID_TOKEN for a request sent before a new login is ignored, and the new session stays', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  // The answer waits until the test sends it, so a new login can happen in between.
  let answer!: (response: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
  )
  setToken('old.token')
  const onExpired = vi.fn()
  setOnExpired(onExpired)

  const request = apiRequest('/auth/me')
  setToken('new.token')
  setUser(ASHA)
  answer(Response.json({ error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }, { status: 401 }))

  await expect(request).rejects.toMatchObject({ status: 401, code: 'INVALID_TOKEN' })
  expect(onExpired).not.toHaveBeenCalled()
  expect(getToken()).toBe('new.token')
  expect(getUser()).toEqual(ASHA)
})

test('a 401 INVALID_TOKEN refreshes once and sends the request again with the new token', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  // The old token gets 401; refresh gives a new one, which works.
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    if (String(input).endsWith('/auth/refresh')) return Response.json({ access_token: 'new.token' })
    return new Headers(init?.headers).get('Authorization') === 'Bearer new.token'
      ? Response.json(ASHA)
      : Response.json({ error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }, { status: 401 })
  })
  vi.stubGlobal('fetch', fetchMock)
  setToken('old.token')
  setUser(ASHA)
  const onExpired = vi.fn()
  setOnExpired(onExpired)

  expect(await apiRequest('/auth/me')).toStrictEqual(ASHA)

  expect(fetchMock.mock.calls.map(([url]) => String(url))).toStrictEqual([
    'http://api.test/api/auth/me',
    'http://api.test/api/auth/refresh',
    'http://api.test/api/auth/me',
  ])
  expect(getToken()).toBe('new.token')
  expect(getUser()).toEqual(ASHA)
  expect(onExpired).not.toHaveBeenCalled()
})

test('a retried request that gets 401 again ends the session, with no second refresh', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  // Refresh works, but the server refuses the new token too.
  const fetchMock = vi.fn<typeof fetch>(async (input) =>
    String(input).endsWith('/auth/refresh')
      ? Response.json({ access_token: 'new.token' })
      : Response.json({ error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }, { status: 401 }),
  )
  vi.stubGlobal('fetch', fetchMock)
  setToken('old.token')
  setUser(ASHA)
  const onExpired = vi.fn()
  setOnExpired(onExpired)

  await expect(apiRequest('/auth/me')).rejects.toMatchObject({ status: 401, code: 'INVALID_TOKEN' })

  expect(fetchMock.mock.calls.map(([url]) => String(url))).toStrictEqual([
    'http://api.test/api/auth/me',
    'http://api.test/api/auth/refresh',
    'http://api.test/api/auth/me',
  ])
  expect(onExpired).toHaveBeenCalledTimes(1)
  expect(getToken()).toBeNull()
  expect(getUser()).toBeNull()
})

test('several requests that get 401 INVALID_TOKEN at once share one refresh, and each is sent again', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    if (String(input).endsWith('/auth/refresh')) return Response.json({ access_token: 'new.token' })
    return new Headers(init?.headers).get('Authorization') === 'Bearer new.token'
      ? Response.json({ path: new URL(String(input)).pathname })
      : Response.json({ error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }, { status: 401 })
  })
  vi.stubGlobal('fetch', fetchMock)
  setToken('old.token')
  setUser(ASHA)

  // Sent together with the old token, as one page does.
  const answers = await Promise.all([apiRequest('/auth/me'), apiRequest('/events'), apiRequest('/bookings/me')])

  expect(answers).toStrictEqual([{ path: '/api/auth/me' }, { path: '/api/events' }, { path: '/api/bookings/me' }])
  expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1)
  expect(getToken()).toBe('new.token')
})

test('a 401 for the old token that comes after the refresh has finished is sent again, with no second refresh', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const expired = () =>
    Response.json({ error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }, { status: 401 })
  // The first /events answer waits until the test sends it.
  let answerSlow!: (response: Response) => void
  let slowSent = false
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    if (url.endsWith('/auth/refresh')) return Response.json({ access_token: 'new.token' })
    if (new Headers(init?.headers).get('Authorization') === 'Bearer new.token') return Response.json({ url })
    if (url.endsWith('/events') && !slowSent) {
      slowSent = true
      return new Promise<Response>((resolve) => (answerSlow = resolve))
    }
    return expired()
  })
  vi.stubGlobal('fetch', fetchMock)
  setToken('old.token')
  setUser(ASHA)
  const onExpired = vi.fn()
  setOnExpired(onExpired)

  const slow = apiRequest('/events')
  // Another request's 401 refreshes and is answered with the new token.
  expect(await apiRequest('/auth/me')).toStrictEqual({ url: 'http://api.test/api/auth/me' })
  answerSlow(expired())

  expect(await slow).toStrictEqual({ url: 'http://api.test/api/events' })
  expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1)
  expect(onExpired).not.toHaveBeenCalled()
  expect(getToken()).toBe('new.token')
})

test.each([
  { id: 'Log out', after: null },
  { id: 'a new login', after: 'login.token' },
])('a refresh that finishes after $id keeps no token, and the request waiting on it fails', async ({ after }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  // The refresh answer waits until the test sends it.
  let answerRefresh!: (response: Response) => void
  let refreshSent!: () => void
  const refreshOut = new Promise<void>((resolve) => (refreshSent = resolve))
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    if (String(input).endsWith('/auth/refresh')) {
      refreshSent()
      return new Promise<Response>((resolve) => (answerRefresh = resolve))
    }
    return Response.json({ error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }, { status: 401 })
  })
  vi.stubGlobal('fetch', fetchMock)
  setToken('old.token')
  setUser(ASHA)

  const request = apiRequest('/events')
  await refreshOut
  // The session changes while the refresh is out.
  setToken(after)
  answerRefresh(Response.json({ access_token: 'new.token' }))

  await expect(request).rejects.toMatchObject({ status: 401, code: 'INVALID_TOKEN' })
  expect(getToken()).toBe(after)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test.each([
  {
    id: "login's 401 INVALID_CREDENTIALS, even with a token held",
    call: () => apiRequest('/auth/login', { method: 'POST', body: { email: 'asha@example.com', password: 'wrong' } }),
    code: 'INVALID_CREDENTIALS',
  },
  { id: "refresh's own 401 INVALID_REFRESH_TOKEN", call: () => refresh(), code: 'INVALID_REFRESH_TOKEN' },
])('$id starts no refresh', async ({ call, code }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = stubFetch(Response.json({ error: { code, message: 'No.' } }, { status: 401 }))
  setToken('abc.def.ghi')

  await expect(call()).rejects.toMatchObject({ status: 401, code })

  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(getToken()).toBe('abc.def.ghi')
})
