import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import App from '../App'
import { ADMIN, ASHA, ROOT, ROOT_LOGIN } from '../test/fixtures'
import { BackButton, CurrentAddress, LogInButton, renderWithProviders } from '../test/renderWithProviders'

test('a visitor on a protected page is sent to the login page', () => {
  renderWithProviders(<App />, { path: '/bookings?offset=20' })

  expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
})

test('after login the visitor returns to the page they were sent from, with its query', async () => {
  renderWithProviders(
    <>
      <App />
      <LogInButton />
      <CurrentAddress />
    </>,
    { path: '/bookings?offset=20' },
  )
  expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  expect(screen.getByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
  // The whole address: a text match alone would also pass "/bookings?offset=20&x=1".
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/bookings\?offset=20$/)
})

// Browsers read "/\evil.com" like "//evil.com": another site.
test.each(['//evil.com', 'https://evil.com', 'evil.com', '/\\evil.com'])(
  'a return address of %s is ignored, and login opens the home page',
  async (from) => {
    renderWithProviders(
      <>
        <App />
        <LogInButton />
        <CurrentAddress />
      </>,
      { path: '/login', state: { from } },
    )

    await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

    expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/$/)
  },
)

test('after login, Back does not return to the login page', async () => {
  renderWithProviders(
    <>
      <App />
      <LogInButton />
      <BackButton />
      <CurrentAddress />
    </>,
    { before: ['/'], path: '/bookings?offset=20' },
  )
  await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  await userEvent.click(screen.getByRole('button', { name: 'Back' }))

  // The page before the protected one, not /login.
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/$/)
})

test.each([
  { role: 'user', user: ASHA, home: /^\/$/ },
  { role: 'admin', user: ADMIN, home: /^\/$/ },
  { role: 'root', user: ROOT, home: /^\/users$/ },
])('a logged-in $role who opens /login goes to their home page', ({ user, home }) => {
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/login', user },
  )

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(home)
})

test.each([
  { how: 'opens /', path: '/', logIn: false },
  { how: 'opens /bookings', path: '/bookings', logIn: false },
  // Sent to login from /bookings, then back there after login (F-101): still not root's page.
  { how: 'logs in from /bookings', path: '/bookings', logIn: true },
])('root who $how is sent to /users', async ({ path, logIn }) => {
  renderWithProviders(
    <>
      <App />
      <LogInButton response={ROOT_LOGIN} />
      <CurrentAddress />
    </>,
    { path, user: logIn ? undefined : ROOT },
  )
  if (logIn) await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/users$/)
})

test.each([
  { who: 'a user', user: ASHA },
  { who: 'an admin', user: ADMIN },
])('$who who opens /users is sent to the dashboard', ({ user }) => {
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/users', user },
  )

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/$/)
  expect(screen.getByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
})

test.each([
  { who: 'a visitor', user: undefined, home: /^\/login$/ },
  { who: 'a user', user: ASHA, home: /^\/$/ },
])('$who on an unknown address sees Not found, with a link home', async ({ user, home }) => {
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/nope', user },
  )

  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Go to the home page' }))
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(home)
})
