import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { apiRequest } from '../api/client'
import { ADMIN, ASHA } from '../test/fixtures'
import { CurrentAddress, LogInButton, renderAppAt, renderWithProviders } from '../test/renderWithProviders'
import { SessionProvider } from './SessionProvider'
import { getToken, getUser, setToken, setUser } from './sessionStore'
import { useSession } from './useSession'

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

// The test's own /auth/me answers 401 INVALID_TOKEN, as when the access token has expired, and
// refresh answers 401 INVALID_REFRESH_TOKEN, as when the refresh cookie has expired too, so the
// session ends (FR-AUTH-08). Any other request, such as the page's own load, gets an empty page.
function stubExpiredToken() {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const expired = { error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }
  const noRefresh = { error: { code: 'INVALID_REFRESH_TOKEN', message: 'Please log in again.' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return Response.json(expired, { status: 401 })
      if (url.endsWith('/auth/refresh')) return Response.json(noRefresh, { status: 401 })
      return Response.json({ items: [], total: 0, limit: 20, offset: 0 })
    }),
  )
}

// Shows the role the session holds now, so a test can see it change.
function CurrentRole() {
  const { user } = useSession()
  return <output aria-label="Current role">{user?.role}</output>
}

// Shows who the session holds now, so a test can tell two people with the same role apart.
function CurrentName() {
  const { user } = useSession()
  return <output aria-label="Current name">{user?.name}</output>
}

test('after login the token is only in memory: localStorage, sessionStorage and cookies stay empty', async () => {
  renderWithProviders(<LogInButton />)

  await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  // First that login really happened, so the empty storage below means something.
  expect(getToken()).toBe('abc.def.ghi')
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
  expect(document.cookie).toBe('')
})

test('a 401 INVALID_TOKEN clears the session and opens login with the session-ended text', async () => {
  stubExpiredToken()
  renderAppAt('/bookings', { user: ASHA, extras: <CurrentAddress /> })

  // Any page's request; the page itself needs no 401 code.
  await act(() => apiRequest('/auth/me').catch(() => undefined))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
  expect(screen.getByText('Your session has ended. Please log in again.')).toHaveAttribute('role', 'status')
  expect(getUser()).toBeNull()
})

test('after a session ends, logging in again returns to the same page and query', async () => {
  stubExpiredToken()
  renderAppAt('/bookings?offset=20', {
    user: ASHA,
    extras: (
      <>
        <LogInButton />
        <CurrentAddress />
      </>
    ),
  })
  await act(() => apiRequest('/auth/me').catch(() => undefined))

  await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/bookings\?offset=20$/)
  expect(screen.getByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
})

test('after a 401 and a new login, Log out opens login without the session-ended text', async () => {
  stubExpiredToken()
  renderAppAt('/bookings', { user: ASHA, extras: <LogInButton /> })
  await act(() => apiRequest('/auth/me').catch(() => undefined))
  await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

  // On the login page again, after the server's answer, and this time it says nothing about an
  // ended session.
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  expect(screen.queryByText('Your session has ended. Please log in again.')).not.toBeInTheDocument()
})

test.each([
  { id: 'with the current token', newLogin: false, meCalls: 1, role: 'user' },
  // The 403 was for the session before; it says nothing about the new one.
  { id: 'with an older token, after a new login', newLogin: true, meCalls: 0, role: 'admin' },
])(
  'a 403 FORBIDDEN sent $id calls /auth/me $meCalls times and leaves the role $role',
  async ({ newLogin, meCalls, role }) => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
    // Root has made Ravi a user. The 403 waits until the test sends it, so a new login can happen first.
    let answer!: (response: Response) => void
    const fetchMock = vi.fn<typeof fetch>((input) => {
      if (String(input).endsWith('/auth/me')) return Promise.resolve(Response.json({ ...ADMIN, role: 'user' }))
      return new Promise<Response>((resolve) => (answer = resolve))
    })
    vi.stubGlobal('fetch', fetchMock)
    renderWithProviders(<CurrentRole />, { user: ADMIN })

    const request = apiRequest('/events', { method: 'POST', body: {} })
    if (newLogin) setToken('new.token')
    await act(async () => {
      answer(Response.json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } }, { status: 403 }))
      await request.catch(() => undefined)
    })

    const meRequests = () => fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/auth/me')).length
    await waitFor(() => expect(meRequests()).toBe(meCalls))
    await waitFor(() => expect(screen.getByRole('status', { name: 'Current role' })).toHaveTextContent(role))
  },
)

test.each([
  { id: 'cannot be reached', me: () => Promise.reject(new TypeError('Failed to fetch')) },
  {
    id: 'answers 500',
    me: async () => Response.json({ error: { code: 'INTERNAL_ERROR', message: 'Boom.' } }, { status: 500 }),
  },
])('when /auth/me $id after a 403, the role stays and no rejection is left uncaught', async ({ me }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    if (String(input).endsWith('/auth/me')) return me()
    return Response.json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } }, { status: 403 })
  })
  vi.stubGlobal('fetch', fetchMock)
  // In the browser this would be an unhandledrejection error; under Vitest it is Node's event.
  const uncaught = vi.fn()
  process.on('unhandledRejection', uncaught)
  try {
    renderWithProviders(<CurrentRole />, { user: ADMIN })

    await act(() => apiRequest('/events', { method: 'POST', body: {} }).catch(() => undefined))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    // One task later, so a rejection nothing caught has been reported.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))

    expect(uncaught).not.toHaveBeenCalled()
    expect(screen.getByRole('status', { name: 'Current role' })).toHaveTextContent('admin')
  } finally {
    process.off('unhandledRejection', uncaught)
  }
})

test.each([
  {
    id: 'a 401 ended the session',
    change: () => apiRequest('/bookings/me').catch(() => undefined),
    user: null,
    name: /^$/,
  },
  {
    id: 'Asha logged in',
    change: () => userEvent.click(screen.getByRole('button', { name: 'Test login' })),
    user: ASHA,
    name: /^Asha$/,
  },
])('an /auth/me answer that arrives after $id is ignored', async ({ change, user, name }) => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  // /auth/me waits until the test answers it, so the session can change first.
  let answerMe!: (response: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input) => {
      const url = String(input)
      if (url.endsWith('/auth/me')) return new Promise<Response>((resolve) => (answerMe = resolve))
      if (url.endsWith('/bookings/me')) {
        return Promise.resolve(
          Response.json({ error: { code: 'INVALID_TOKEN', message: 'Expired.' } }, { status: 401 }),
        )
      }
      return Promise.resolve(Response.json({ error: { code: 'FORBIDDEN', message: 'Not allowed.' } }, { status: 403 }))
    }),
  )
  renderWithProviders(
    <>
      <CurrentName />
      <LogInButton />
    </>,
    { user: ADMIN },
  )

  // Ravi's 403 sends /auth/me; the session changes while it is on its way.
  await act(() => apiRequest('/events', { method: 'POST', body: {} }).catch(() => undefined))
  await act(change)
  await act(async () => {
    answerMe(Response.json({ ...ADMIN, role: 'user' }))
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  expect(getUser()).toEqual(user)
  expect(screen.getByRole('status', { name: 'Current name' })).toHaveTextContent(name)
})

test('when refresh fails too, the user is sent to the login page with the session-ended text', async () => {
  stubExpiredToken()
  renderAppAt('/bookings', { user: ASHA, extras: <CurrentAddress /> })

  await act(() => apiRequest('/auth/me').catch(() => undefined))

  // The app tried to refresh once before giving up (FR-AUTH-08).
  const refreshes = vi.mocked(fetch).mock.calls.filter(([input]) => String(input).endsWith('/auth/refresh'))
  expect(refreshes).toHaveLength(1)
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
  expect(screen.getByText('Your session has ended. Please log in again.')).toBeInTheDocument()
  expect(getUser()).toBeNull()
})

test('reloading the page keeps the user logged in: start-up refreshes, then asks /auth/me', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input)
      if (url.endsWith('/auth/refresh')) return Response.json({ access_token: 'restored.token' })
      if (new Headers(init?.headers).get('Authorization') !== 'Bearer restored.token') {
        return Response.json({ error: { code: 'INVALID_TOKEN', message: 'Log in again.' } }, { status: 401 })
      }
      if (url.endsWith('/auth/me')) return Response.json(ASHA)
      return Response.json({ items: [], total: 0, limit: 20, offset: 0 })
    }),
  )
  // A reload: nothing in memory, only the refresh cookie in the browser.
  setToken(null)
  setUser(null)

  // As main.tsx renders the app.
  render(
    <MemoryRouter initialEntries={['/bookings']}>
      <SessionProvider>
        <App />
        <CurrentAddress />
      </SessionProvider>
    </MemoryRouter>,
  )

  expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/bookings$/)
  expect(getToken()).toBe('restored.token')
  expect(getUser()).toEqual(ASHA)
})

test('on start a full-page spinner shows until refresh is done; when it fails, login opens with no message', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  // The refresh answer waits until the test sends it.
  let answerRefresh!: (response: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() => new Promise<Response>((resolve) => (answerRefresh = resolve))),
  )
  setToken(null)
  setUser(null)
  render(
    <MemoryRouter initialEntries={['/bookings']}>
      <SessionProvider>
        <App />
        <CurrentAddress />
      </SessionProvider>
    </MemoryRouter>,
  )

  expect(screen.getByText('Loading').closest('[aria-busy="true"]')).not.toBeNull()
  expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument()

  await act(async () =>
    answerRefresh(
      Response.json({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'Please log in again.' } }, { status: 401 }),
    ),
  )

  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
  expect(screen.queryByText('Your session has ended. Please log in again.')).not.toBeInTheDocument()
  expect(screen.queryByText('Loading')).not.toBeInTheDocument()
})
