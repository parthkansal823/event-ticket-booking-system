import { afterEach, expect, test, vi } from 'vitest'
import { addSeats, createEvent, deleteEvent, listEvents, searchEvents, updateEvent } from './events'
import { ROCK_NIGHT } from '../test/fixtures'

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

const NEW_EVENT = {
  code: 'rock-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert' as const,
  starts_at: '2027-01-15T13:30:00.000Z',
  price: '4500.00',
}

test.each([
  {
    id: 'createEvent',
    call: () => createEvent({ ...NEW_EVENT, seats_available: 120 }),
    method: 'POST',
    url: 'http://api.test/api/events',
    body: { ...NEW_EVENT, seats_available: 120 },
  },
  {
    id: 'updateEvent',
    call: () => updateEvent(7, NEW_EVENT),
    method: 'PUT',
    url: 'http://api.test/api/events/7',
    body: NEW_EVENT,
  },
  {
    id: 'deleteEvent',
    call: () => deleteEvent(7),
    method: 'DELETE',
    url: 'http://api.test/api/events/7',
    body: undefined,
  },
  {
    id: 'addSeats',
    call: () => addSeats(7, 50),
    method: 'POST',
    url: 'http://api.test/api/events/7/add-seats',
    body: { seats: 50 },
  },
])('$id sends $method to its path with exactly its body', async ({ id, call, method, url, body }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async () =>
    id === 'deleteEvent' ? new Response(null, { status: 204 }) : Response.json(ROCK_NIGHT),
  )
  vi.stubGlobal('fetch', fetchMock)

  await call()

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [sentUrl, init] = fetchMock.mock.calls[0]
  expect(sentUrl).toBe(url)
  expect(init?.method ?? 'GET').toBe(method)
  expect(init?.body === undefined ? undefined : JSON.parse(String(init.body))).toStrictEqual(body)
})
