import { afterEach, expect, test, vi } from 'vitest'
import { getMe, login, logout, refresh, register } from './auth'
import { setToken } from '../session/sessionStore'
import { ASHA } from '../test/fixtures'

afterEach(() => {
  setToken(null)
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
