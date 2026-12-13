import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { logout } from '../../api/auth'
import { ADMIN, ASHA, ROOT } from '../../test/fixtures'
import { getToken, getUser } from '../../session/sessionStore'
import { CurrentAddress, LogInButton, renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/auth')

function navLinks() {
  const nav = within(screen.getByRole('banner')).getByRole('navigation', { name: 'Main' })
  return within(nav)
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')])
}

test('a user sees Events, My Bookings, their name and Log out', () => {
  renderAppAt('/', { user: ASHA })

  expect(navLinks()).toStrictEqual([
    ['Events', '/'],
    ['My Bookings', '/bookings'],
  ])
  const header = within(screen.getByRole('banner'))
  // A long name is cut with an ellipsis, so the full name is in the title.
  expect(header.getByText('Asha')).toHaveAttribute('title', 'Asha')
  expect(header.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
})

test('root sees only Users and Log out', () => {
  renderAppAt('/users', { user: ROOT })

  expect(navLinks()).toStrictEqual([['Users', '/users']])
  expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Log out' })).toBeInTheDocument()
})

test.each([
  { who: 'an admin', shows: 'an Admin badge', user: ADMIN, path: '/', badge: 'Admin' },
  { who: 'root', shows: 'a Root badge', user: ROOT, path: '/users', badge: 'Root' },
  { who: 'a user', shows: 'no badge', user: ASHA, path: '/', badge: null },
])('$who sees $shows', ({ user, path, badge }) => {
  renderAppAt(path, { user })

  // Root's name is also "Root", so the name, the element with a title, is left out.
  const badges = within(screen.getByRole('banner'))
    .queryAllByText(/^(Admin|Root)$/)
    .filter((element) => !element.hasAttribute('title'))
    .map((element) => element.textContent)
  expect(badges).toStrictEqual(badge ? [badge] : [])
})

test('Log out clears the token and user and opens /login', async () => {
  renderAppAt('/bookings', { user: ASHA, extras: <CurrentAddress /> })

  await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

  // After the server's answer (Step 6).
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  expect(getToken()).toBeNull()
  expect(getUser()).toBeNull()
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
})

test.each([
  { who: 'a user', user: ASHA, path: '/bookings', home: '/' },
  { who: 'an admin', user: ADMIN, path: '/bookings', home: '/' },
  { who: 'root', user: ROOT, path: '/users', home: '/users' },
  { who: 'a visitor', user: undefined, path: '/register', home: '/login' },
])("the app name links to $who's home page, $home", ({ user, path, home }) => {
  renderAppAt(path, { user })

  const header = within(screen.getByRole('banner'))
  expect(header.getByRole('link', { name: 'Event Ticket Booking' })).toHaveAttribute('href', home)
  if (!user) {
    // A visitor's header has the app name and nothing else.
    expect(header.getAllByRole('link')).toHaveLength(1)
    expect(header.queryByRole('button')).not.toBeInTheDocument()
  }
})

test.each([
  { path: '/', current: 'Events' },
  { path: '/bookings', current: 'My Bookings' },
])("on $path only the $current link has aria-current='page'", ({ path, current }) => {
  renderAppAt(path, { user: ASHA })

  const nav = within(screen.getByRole('banner')).getByRole('navigation', { name: 'Main' })
  const marked = within(nav)
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)
  expect(marked).toStrictEqual([current])
})

// Which parts show at each width is CSS, checked by hand at 768 px: jsdom runs no media queries (F-162).
test('the Menu button opens the menu, and Escape closes it and returns focus to the button', async () => {
  renderAppAt('/', { user: ASHA })
  const menu = screen.getByRole('button', { name: 'Menu' })
  expect(menu).toHaveAttribute('aria-expanded', 'false')

  await userEvent.click(menu)
  expect(menu).toHaveAttribute('aria-expanded', 'true')

  // Focus moves into the menu, as a keyboard user's would, and Escape brings it back.
  await userEvent.tab()
  expect(screen.getByRole('link', { name: 'Events' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(menu).toHaveAttribute('aria-expanded', 'false')
  expect(menu).toHaveFocus()
})

test.each([
  { who: 'a visitor', user: undefined, path: '/login' },
  { who: 'a user', user: ASHA, path: '/' },
])('for $who, "Skip to content" is the first focusable item and leads to <main>', async ({ user, path }) => {
  renderAppAt(path, { user })

  await userEvent.tab()

  const skip = screen.getByRole('link', { name: 'Skip to content' })
  expect(skip).toHaveFocus()
  const main = screen.getByRole('main')
  expect(skip).toHaveAttribute('href', `#${main.id}`)
  // tabIndex -1, so the jump moves focus into <main> too, not only the scroll position.
  expect(main).toHaveAttribute('tabindex', '-1')
})

test.each([
  { id: 'from the 404 page, /login opens', path: '/nope', logInAgain: false, address: '/login' },
  // ProtectedRoute would send the visitor on with from: /bookings, and the login would go back there.
  { id: 'from /bookings, a new login lands on /', path: '/bookings', logInAgain: true, address: '/' },
])('Log out opens /login itself: $id', async ({ path, logInAgain, address }) => {
  renderAppAt(path, {
    user: ASHA,
    extras: (
      <>
        <LogInButton />
        <CurrentAddress />
      </>
    ),
  })

  await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
  // After the server's answer (Step 6).
  await screen.findByRole('heading', { name: 'Log in' })
  if (logInAgain) await userEvent.click(screen.getByRole('button', { name: 'Test login' }))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(new RegExp(`^${address}$`))
})

test('choosing a link in the Menu closes it', async () => {
  renderAppAt('/', { user: ASHA })
  const menu = screen.getByRole('button', { name: 'Menu' })
  await userEvent.click(menu)
  expect(menu).toHaveAttribute('aria-expanded', 'true')

  await userEvent.click(screen.getByRole('link', { name: 'My Bookings' }))

  // The new page shows, and the menu is out of its way.
  expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
  expect(menu).toHaveAttribute('aria-expanded', 'false')
})

test.each([
  { id: 'answers', answer: () => Promise.resolve() },
  { id: 'cannot be reached', answer: () => Promise.reject(new TypeError('Failed to fetch')) },
])('Log out first asks the server to log out, and logs out here when the server $id', async ({ answer }) => {
  // What the session held when the server was asked.
  let tokenWhenAsked: string | null = null
  vi.mocked(logout).mockImplementation(() => {
    tokenWhenAsked = getToken()
    return answer()
  })
  renderAppAt('/bookings', { user: ASHA, extras: <CurrentAddress /> })

  await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

  expect(logout).toHaveBeenCalledTimes(1)
  expect(tokenWhenAsked).toBe('test.token')
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
  expect(getToken()).toBeNull()
  expect(getUser()).toBeNull()
})

test('while the logout call runs, Log out says "Logging out…" and more clicks send nothing', async () => {
  // The server's answer waits until the test sends it.
  let answer!: () => void
  vi.mocked(logout).mockImplementation(() => new Promise<void>((resolve) => (answer = resolve)))
  renderAppAt('/bookings', { user: ASHA })

  await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
  const busy = screen.getByRole('button', { name: 'Logging out…' })
  expect(busy).toHaveAttribute('aria-disabled', 'true')
  await userEvent.click(busy)

  expect(logout).toHaveBeenCalledTimes(1)
  await act(async () => answer())
  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
})
