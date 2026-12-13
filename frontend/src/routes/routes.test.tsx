import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { ADMIN, ASHA, ROOT, ROOT_LOGIN } from '../test/fixtures'
import { BackButton, CurrentAddress, LogInButton, renderAppAt } from '../test/renderWithProviders'

test('a visitor on a protected page is sent to the login page', () => {
  renderAppAt('/bookings?offset=20')

  expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
})

test('after login the visitor returns to the page they were sent from, with its query', async () => {
  renderAppAt('/bookings?offset=20', {
    extras: (
      <>
        <LogInButton />
        <CurrentAddress />
      </>
    ),
  })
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
    renderAppAt('/login', {
      state: { from },
      extras: (
        <>
          <LogInButton />
          <CurrentAddress />
        </>
      ),
    })

    await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

    expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/$/)
  },
)

test('after login, Back does not return to the login page', async () => {
  renderAppAt('/bookings?offset=20', {
    before: ['/'],
    extras: (
      <>
        <LogInButton />
        <BackButton />
        <CurrentAddress />
      </>
    ),
  })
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
  renderAppAt('/login', { user, extras: <CurrentAddress /> })

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(home)
})

test.each([
  { how: 'opens /', path: '/', logIn: false },
  { how: 'opens /bookings', path: '/bookings', logIn: false },
  // Sent to login from /bookings, then back there after login (F-101): still not root's page.
  { how: 'logs in from /bookings', path: '/bookings', logIn: true },
])('root who $how is sent to /users', async ({ path, logIn }) => {
  renderAppAt(path, {
    user: logIn ? undefined : ROOT,
    extras: (
      <>
        <LogInButton response={ROOT_LOGIN} />
        <CurrentAddress />
      </>
    ),
  })
  if (logIn) await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/users$/)
})

test.each([
  { who: 'a user', user: ASHA },
  { who: 'an admin', user: ADMIN },
])('$who who opens /users is sent to the dashboard', ({ user }) => {
  renderAppAt('/users', { user, extras: <CurrentAddress /> })

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/$/)
  expect(screen.getByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
  // Nothing from the Users page, such as its load error, shows (decision 19, F-105).
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test.each([
  { who: 'a visitor', user: undefined, home: /^\/login$/ },
  { who: 'a user', user: ASHA, home: /^\/$/ },
])('$who on an unknown address sees Not found, with a link home', async ({ user, home }) => {
  renderAppAt('/nope', { user, extras: <CurrentAddress /> })

  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Go to the home page' }))
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(home)
})
