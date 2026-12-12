import { afterEach, expect, test, vi } from 'vitest'
import { apiRequest } from './client'

function stubFetch() {
  const fetchMock = vi.fn(async () => Response.json({}))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('apiRequest builds the URL from VITE_API_BASE_URL', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = stubFetch()

  await apiRequest('/events')

  expect(fetchMock).toHaveBeenCalledWith('http://api.test/api/events', expect.anything())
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
