import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../../App'
import { register } from '../../api/auth'
import { ApiError } from '../../api/errors'
import { ASHA } from '../../test/fixtures'
import { CurrentAddress, renderWithProviders } from '../../test/renderWithProviders'

vi.mock('../../api/auth')

afterEach(() => {
  vi.resetAllMocks()
})

test('sends exactly the trimmed name, the email and the password', async () => {
  vi.mocked(register).mockResolvedValue(ASHA)
  renderWithProviders(<App />, { path: '/register' })

  await userEvent.type(screen.getByLabelText('Name'), '  Asha  ')
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
  await userEvent.type(screen.getByLabelText('Password'), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  expect(register).toHaveBeenCalledTimes(1)
  expect(vi.mocked(register).mock.calls[0]).toStrictEqual([
    { name: 'Asha', email: 'asha@example.com', password: 'secret123' },
  ])
})

// Pastes each value at once, which keeps long values fast; a field left out gets a valid value.
async function fillRegisterForm(values: { name?: string; email?: string; password?: string }) {
  const filled = { name: 'Asha', email: 'asha@example.com', password: 'secret123', ...values }
  for (const [label, value] of [
    ['Name', filled.name],
    ['Email', filled.email],
    ['Password', filled.password],
  ]) {
    await userEvent.click(screen.getByLabelText(label))
    await userEvent.paste(value)
  }
}

test.each([
  { id: 'a name of only spaces', field: 'Name', values: { name: '   ' }, message: 'Enter your name.' },
  { id: 'a name over 100 characters', field: 'Name', values: { name: 'a'.repeat(101) }, message: 'Use at most 100 characters.' },
  // A valid address, so the browser's type="email" check lets it through to the length check.
  { id: 'an email over 254 bytes', field: 'Email', values: { email: `${'a'.repeat(243)}@example.com` }, message: 'This email is too long.' },
  { id: 'a password under 8 characters', field: 'Password', values: { password: 'short12' }, message: 'At least 8 characters.' },
  // 37 characters but 74 bytes: "é" takes two.
  { id: 'a password over 72 bytes', field: 'Password', values: { password: 'é'.repeat(37) }, message: 'This password is too long.', description: 'At least 8 characters. This password is too long.' },
])('$id shows "$message" at its field and sends nothing', async ({ field, values, message, description }) => {
  renderWithProviders(<App />, { path: '/register' })

  await fillRegisterForm(values)
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  const input = screen.getByLabelText(field)
  expect(input).toHaveAttribute('aria-invalid', 'true')
  // The password's hint stays in its description next to a message of its own.
  expect(input).toHaveAccessibleDescription(description ?? message)
  expect(register).not.toHaveBeenCalled()
})

test('a 409 shows "An account with this email already exists." with a link to log in', async () => {
  vi.mocked(register).mockRejectedValue(new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'This email is already registered.'))
  renderWithProviders(<App />, { path: '/register' })

  await fillRegisterForm({})
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(/^An account with this email already exists\.\s*Log in$/)
  expect(within(alert).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
})

test('an empty email is stopped by the browser and nothing is sent', async () => {
  renderWithProviders(<App />, { path: '/register' })

  await fillRegisterForm({ email: '' })
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  expect(register).not.toHaveBeenCalled()
})

test('on success opens /login with the email filled in and "Your account is ready. Please log in."', async () => {
  vi.mocked(register).mockResolvedValue(ASHA)
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/register' },
  )

  await fillRegisterForm({})
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  // The note appears only on the login page, so waiting for it waits for the navigation. The
  // address is on screen from the start, so it cannot be what the test waits for (F-148).
  expect(await screen.findByText('Your account is ready. Please log in.')).toHaveAttribute('role', 'status')
  // Exactly /login: the email travels in location.state, never in the URL (decision 60).
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
  expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com')
})

test("the 409 alert's Log in link opens /login with the email filled in", async () => {
  vi.mocked(register).mockRejectedValue(new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'This email is already registered.'))
  renderWithProviders(
    <>
      <App />
      <CurrentAddress />
    </>,
    { path: '/register' },
  )

  await fillRegisterForm({})
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  await userEvent.click(within(await screen.findByRole('alert')).getByRole('link', { name: 'Log in' }))

  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent(/^\/login$/)
  expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com')
  // No new account was made, so no "account is ready" note.
  expect(screen.queryByText('Your account is ready. Please log in.')).not.toBeInTheDocument()
})

test('the button is disabled and says "Creating account…" only while the request runs', async () => {
  // The request ends with a 409, so the page stays and the button can be checked again after it.
  let fail!: () => void
  vi.mocked(register).mockReturnValue(
    new Promise((_, reject) => (fail = () => reject(new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'Taken.')))),
  )
  renderWithProviders(<App />, { path: '/register' })

  await fillRegisterForm({})
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled()

  await act(async () => fail())
  expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled()
})

test('the password hint "At least 8 characters." is always shown and is itself the error for a short password', async () => {
  renderWithProviders(<App />, { path: '/register' })
  const password = screen.getByLabelText('Password')
  expect(password).toHaveAccessibleDescription('At least 8 characters.')
  expect(password).not.toHaveAttribute('aria-invalid')

  await fillRegisterForm({ password: 'short12' })
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  expect(password).toHaveAttribute('aria-invalid', 'true')
  expect(password).toHaveAccessibleDescription('At least 8 characters.')
  expect(screen.getAllByText('At least 8 characters.')).toHaveLength(1)
})

// Each field gets a value that stays wrong after one more key, and another field that stays wrong too.
test.each([
  { field: 'Name', values: { name: '   ', password: 'short12' }, key: ' ', message: 'Enter your name.', other: 'Password' },
  {
    field: 'Email',
    values: { name: '   ', email: `${'a'.repeat(243)}@example.com` },
    key: 'm',
    message: 'This email is too long.',
    other: 'Name',
  },
  {
    field: 'Password',
    values: { name: '   ', password: 'é'.repeat(37) },
    key: 'é',
    message: 'At least 8 characters. This password is too long.',
    other: 'Name',
  },
])("the $field error goes away when the field changes, and comes back only on the next submit", async ({ field, values, key, message, other }) => {
  renderWithProviders(<App />, { path: '/register' })
  await fillRegisterForm(values)
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  const input = screen.getByLabelText(field)
  expect(input).toHaveAttribute('aria-invalid', 'true')

  // Still wrong: nothing is checked while typing, so the error just goes.
  await userEvent.type(input, key)
  expect(input).not.toHaveAttribute('aria-invalid')
  // The other field keeps its error.
  expect(screen.getByLabelText(other)).toHaveAttribute('aria-invalid', 'true')

  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(input).toHaveAccessibleDescription(message)
})

test("the server's alert goes away when the form is sent again", async () => {
  let fail!: () => void
  vi.mocked(register)
    .mockRejectedValueOnce(new ApiError(409, 'EMAIL_ALREADY_REGISTERED', 'Taken.'))
    .mockReturnValueOnce(new Promise((_, reject) => (fail = () => reject(new ApiError(0, 'NETWORK_ERROR', 'Down.')))))
  renderWithProviders(<App />, { path: '/register' })
  await fillRegisterForm({})
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()

  // While the second request runs, the first answer's alert no longer applies.
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  await act(async () => fail())
})

test.each([
  { id: 'Name, when Name and Password are wrong', values: { name: '   ', password: 'short12' }, first: 'Name' },
  { id: 'Email, when Email and Password are wrong', values: { email: `${'a'.repeat(243)}@example.com`, password: 'short12' }, first: 'Email' },
  { id: 'Password, when only Password is wrong', values: { password: 'short12' }, first: 'Password' },
])('after a submit with errors, focus moves to $id', async ({ values, first }) => {
  renderWithProviders(<App />, { path: '/register' })

  await fillRegisterForm(values)
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  expect(screen.getByLabelText(first)).toHaveFocus()
})

test.each([
  {
    id: '422',
    error: new ApiError(422, 'VALIDATION_ERROR', 'password: must be at most 72 bytes'),
    lines: ['Some details are not valid:', 'password: must be at most 72 bytes'],
  },
  {
    id: 'a network error',
    error: new ApiError(0, 'NETWORK_ERROR', 'The server could not be reached.'),
    lines: ['We could not reach the server. Check your connection and try again.'],
  },
])('on $id the alert shows exactly its lines', async ({ error, lines }) => {
  vi.mocked(register).mockRejectedValue(error)
  renderWithProviders(<App />, { path: '/register' })

  await fillRegisterForm({})
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))

  const alert = await screen.findByRole('alert')
  expect(within(alert).getAllByRole('paragraph').map((line) => line.textContent)).toStrictEqual(lines)
})
