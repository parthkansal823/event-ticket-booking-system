import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../App'
import { apiRequest } from '../api/client'
import { ASHA } from '../test/fixtures'
import { CurrentAddress, LogInButton, renderWithProviders } from '../test/renderWithProviders'
import { getToken, getUser } from './sessionStore'

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

// Every request answers 401 INVALID_TOKEN, as when the access token has expired.
function stubExpiredToken() {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.test/api')
  const body = { error: { code: 'INVALID_TOKEN', message: 'The token has expired.' } }
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(body, { status: 401 })))
}

test('after login the token is only in memory: localStorage, sessionStorage and cookies stay empty', async () => {
  renderWithProviders(<LogInButton />)

  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  // First that login really happened, so the empty storage below means something.
  expect(getToken()).toBe('abc.def.ghi')
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
  expect(document.cookie).toBe('')
})

test('a 401 INVALID_TOKEN clears the session and opens login with the session-ended text', async () => {
  stubExpiredToken()
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/bookings', user: ASHA },
  )

  // Any page's request; the page itself needs no 401 code.
  await act(() => apiRequest('/auth/me').catch(() => undefined))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
  expect(screen.getByText('Your session has ended. Please log in again.')).toHaveAttribute('role', 'status')
  expect(getUser()).toBeNull()
})

test('after a session ends, logging in again returns to the same page and query', async () => {
  stubExpiredToken()
  renderWithProviders(
    <>
      <App />
      <LogInButton />
      <CurrentAddress />
    </>,
    { path: '/bookings?offset=20', user: ASHA },
  )
  await act(() => apiRequest('/auth/me').catch(() => undefined))

  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/bookings\?offset=20$/)
  expect(screen.getByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
})
