import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../../App'
import { login } from '../../api/auth'
import { ApiError } from '../../api/errors'
import { ASHA_LOGIN, ROOT_LOGIN } from '../../test/fixtures'
import { CurrentAddress, renderWithProviders } from '../../test/renderWithProviders'

vi.mock('../../api/auth')

afterEach(() => {
  vi.resetAllMocks()
})

async function fillLoginForm(email: string, password: string) {
  await userEvent.type(screen.getByLabelText('Email'), email)
  await userEvent.type(screen.getByLabelText('Password'), password)
}

test('a user logs in with exactly the email and password and lands on the dashboard', async () => {
  vi.mocked(login).mockResolvedValue(ASHA_LOGIN)
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/login' },
  )

  await fillLoginForm('asha@example.com', 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(vi.mocked(login).mock.calls).toStrictEqual([[{ email: 'asha@example.com', password: 'secret123' }]])
  expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/$/)
})

test('root logs in and lands on /users', async () => {
  vi.mocked(login).mockResolvedValue(ROOT_LOGIN)
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/login' },
  )

  await fillLoginForm('root@example.com', 'root-password')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/users$/)
})

test('wrong details show "The email or password is wrong.", and clear and focus the password', async () => {
  vi.mocked(login).mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.'))
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/login' },
  )

  await fillLoginForm('asha@example.com', 'wrong-password')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(/^The email or password is wrong\.$/)
  const password = screen.getByLabelText('Password')
  expect(password).toHaveValue('')
  expect(password).toHaveFocus()
  // The email stays, and a wrong password is never an ended session.
  expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com')
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
})

test.each([
  { id: 'after a 401 ended the session', state: { reason: 'INVALID_TOKEN' }, shown: true },
  { id: 'with no reason', state: undefined, shown: false },
  { id: 'with any other reason', state: { reason: 'FORBIDDEN' }, shown: false },
])('the "session ended" note shows only $id: $shown', ({ state, shown }) => {
  renderWithProviders(<App />, { path: '/login', state })

  // Otherwise no note at all: not this text, and not another reason's text either.
  if (shown) expect(screen.getByRole('status')).toHaveTextContent(/^Your session has ended\. Please log in again\.$/)
  else expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('the button is disabled and says "Logging in…" only while the request runs', async () => {
  // The request ends with wrong details, so the page stays and the button can be checked after it.
  let fail!: () => void
  vi.mocked(login).mockReturnValue(
    new Promise((_, reject) => (fail = () => reject(new ApiError(401, 'INVALID_CREDENTIALS', 'Wrong.')))),
  )
  renderWithProviders(<App />, { path: '/login' })

  await fillLoginForm('asha@example.com', 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
  expect(screen.getByRole('button', { name: 'Logging in…' })).toBeDisabled()

  await act(async () => fail())
  expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled()
})

test("the last answer's alert goes as soon as the form is sent again", async () => {
  vi.mocked(login)
    .mockRejectedValueOnce(new ApiError(401, 'INVALID_CREDENTIALS', 'Wrong.'))
    .mockReturnValueOnce(new Promise(() => {}))
  renderWithProviders(<App />, { path: '/login' })
  await fillLoginForm('asha@example.com', 'wrong-password')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()

  // The password was cleared, so it is typed again; the second request never answers.
  await userEvent.type(screen.getByLabelText('Password'), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(screen.getByRole('button', { name: 'Logging in…' })).toBeDisabled()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test.each([
  { id: 'session ended', state: { reason: 'INVALID_TOKEN' } },
  { id: 'account is ready', state: { email: 'asha@example.com', registered: true } },
])('the "$id" note goes once the form is sent, so only the answer shows', async ({ state }) => {
  vi.mocked(login).mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'Wrong.'))
  renderWithProviders(<App />, { path: '/login', state })
  expect(screen.getByRole('status')).toBeInTheDocument()

  if (!('email' in state)) await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
  await userEvent.type(screen.getByLabelText('Password'), 'wrong-password')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(/^The email or password is wrong\.$/)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
