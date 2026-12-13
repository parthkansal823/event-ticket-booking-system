import { afterEach, expect, test, vi } from 'vitest'
import { bookEvent, cancelBooking, myBookings } from './bookings'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('bookEvent sends POST to /events/{id}/book with exactly { tickets } as a number', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ id: 42 }, { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)

  await bookEvent(7, 2)

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [sentUrl, init] = fetchMock.mock.calls[0]
  expect(sentUrl).toBe('http://api.test/api/events/7/book')
  expect(init?.method).toBe('POST')
  expect(JSON.parse(String(init?.body))).toStrictEqual({ tickets: 2 })
})

test('myBookings sends GET to /bookings/me with limit 20 and the offset', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ items: [], total: 0, limit: 20, offset: 40 }))
  vi.stubGlobal('fetch', fetchMock)

  await myBookings(40)

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [sentUrl, init] = fetchMock.mock.calls[0]
  expect(sentUrl).toBe('http://api.test/api/bookings/me?limit=20&offset=40')
  expect(init?.method ?? 'GET').toBe('GET')
  expect(init?.body).toBeUndefined()
})

test('cancelBooking sends POST to /bookings/{id}/cancel with no body', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ id: 42, status: 'cancelled' }))
  vi.stubGlobal('fetch', fetchMock)

  await cancelBooking(42)

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [sentUrl, init] = fetchMock.mock.calls[0]
  expect(sentUrl).toBe('http://api.test/api/bookings/42/cancel')
  expect(init?.method).toBe('POST')
  expect(init?.body).toBeUndefined()
})
