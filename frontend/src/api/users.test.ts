import { afterEach, expect, test, vi } from 'vitest'
import { changeRole, listUsers } from './users'
import { ASHA } from '../test/fixtures'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test.each([
  { id: 'listUsers', call: () => listUsers(), method: 'GET', url: 'http://api.test/api/root/users', body: undefined },
  {
    id: 'changeRole',
    call: () => changeRole(2, 'admin'),
    method: 'PATCH',
    url: 'http://api.test/api/root/users/2/role',
    body: { role: 'admin' },
  },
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
