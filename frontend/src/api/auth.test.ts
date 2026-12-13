import { afterEach, expect, test, vi } from 'vitest'
import { getMe, login, logout, refresh, register } from './auth'
import { setToken } from '../session/sessionStore'
import { ASHA } from '../test/fixtures'

afterEach(() => {
  setToken(null)
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test.each([
  {
    id: 'register',
    call: () => register({ name: 'Asha', email: 'asha@example.com', password: 'secret123' }),
    method: 'POST',
    url: 'http://api.test/api/auth/register',
    body: { name: 'Asha', email: 'asha@example.com', password: 'secret123' },
  },
  {
    id: 'login',
    call: () => login({ email: 'asha@example.com', password: 'secret123' }),
    method: 'POST',
    url: 'http://api.test/api/auth/login',
    body: { email: 'asha@example.com', password: 'secret123' },
  },
  { id: 'getMe', call: () => getMe(), method: 'GET', url: 'http://api.test/api/auth/me', body: undefined },
  { id: 'logout', call: () => logout(), method: 'POST', url: 'http://api.test/api/auth/logout', body: undefined },
])('$id sends $method to its path with exactly its body', async ({ call, method, url, body }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(ASHA))
  vi.stubGlobal('fetch', fetchMock)

  await call()

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [sentUrl, init] = fetchMock.mock.calls[0]
  expect(sentUrl).toBe(url)
  expect(init?.method ?? 'GET').toBe(method)
  expect(init?.body === undefined ? undefined : JSON.parse(String(init.body))).toStrictEqual(body)
})

test('refresh sends POST to /auth/refresh with no body and no token, even while one is held', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ access_token: 'new.token.value' }))
  vi.stubGlobal('fetch', fetchMock)
  // An old token in memory: the server reads only the refresh cookie.
  setToken('old.token.value')

  expect(await refresh()).toStrictEqual({ access_token: 'new.token.value' })

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [sentUrl, init] = fetchMock.mock.calls[0]
  expect(sentUrl).toBe('http://api.test/api/auth/refresh')
  expect(init?.method).toBe('POST')
  expect(init?.body).toBeUndefined()
  expect(new Headers(init?.headers).has('Authorization')).toBe(false)
})

test('logout gives up after 5 s with no answer, so the app can log out without the server', async () => {
  vi.useFakeTimers()
  // jsdom's AbortSignal.timeout runs on a clock fake timers do not move, so it is swapped for the
  // same signal on setTimeout.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const controller = new AbortController()
    setTimeout(() => controller.abort(new DOMException('The operation timed out.', 'TimeoutError')), ms)
    return controller.signal
  })
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  // A server that never answers; fetch rejects only when its signal aborts.
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)),
        ),
    ),
  )
  let failure: unknown = null
  void logout().catch((error: unknown) => (failure = error))

  await vi.advanceTimersByTimeAsync(4_999)
  expect(failure).toBeNull()
  await vi.advanceTimersByTimeAsync(1)

  // A failed fetch is a network error, as when the server is down.
  await vi.waitFor(() => expect(failure).toMatchObject({ code: 'NETWORK_ERROR' }), { timeout: 1_000 })
})
