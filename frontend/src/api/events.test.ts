import { afterEach, expect, test, vi } from 'vitest'
import { listEvents, searchEvents } from './events'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test.each([
  {
    id: 'listEvents',
    call: () => listEvents({ sort: 'price', offset: 20 }),
    url: 'http://api.test/api/events?sort=price&limit=20&offset=20',
  },
  {
    id: 'searchEvents',
    call: () => searchEvents({ name: 'rock', category: 'concert', price_max: '500' }, { sort: 'starts_at', offset: 0 }),
    url: 'http://api.test/api/events/search?name=rock&category=concert&price_max=500&sort=starts_at&limit=20&offset=0',
  },
])('$id sends GET to its path with its query', async ({ call, url }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ items: [], total: 0, limit: 20, offset: 0 }))
  vi.stubGlobal('fetch', fetchMock)

  await call()

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [sentUrl, init] = fetchMock.mock.calls[0]
  expect(sentUrl).toBe(url)
  expect(init?.method ?? 'GET').toBe('GET')
  expect(init?.body).toBeUndefined()
})
