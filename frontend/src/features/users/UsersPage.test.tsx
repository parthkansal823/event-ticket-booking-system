import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { User } from '../../api/types'
import { ApiError } from '../../api/errors'
import { changeRole, listUsers } from '../../api/users'
import { ADMIN, ASHA, ROOT } from '../../test/fixtures'
import { renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/users')

afterEach(() => {
  vi.resetAllMocks()
})

// Each body row's cells as text: name, email, role, and the action cell.
function rowTexts() {
  const table = screen.getByRole('table', { name: 'Users' })
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(0, 3)
        .map((cell) => cell.textContent),
    )
}

test('lists the users in the order the API gives, root first, with their role badges', async () => {
  vi.mocked(listUsers).mockResolvedValue([ROOT, ASHA, ADMIN])
  renderAppAt('/users', { user: ROOT })

  expect(await screen.findByRole('cell', { name: 'asha@example.com' })).toBeInTheDocument()
  expect(rowTexts()).toStrictEqual([
    ['Root', 'root@example.com', 'Root'],
    ['Asha', 'asha@example.com', 'User'],
    ['Ravi', 'ravi@example.com', 'Admin'],
  ])
})

test('while loading, the list is busy and says "Loading users" to screen readers', async () => {
  let answer!: (users: User[]) => void
  vi.mocked(listUsers).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  renderAppAt('/users', { user: ROOT })

  expect(screen.getByText('Loading users').closest('[aria-busy="true"]')).not.toBeNull()

  await act(async () => answer([ROOT, ASHA]))
  expect(screen.queryByText('Loading users')).not.toBeInTheDocument()
  expect(document.querySelector('[aria-busy="true"]')).toBeNull()
})

test('with only root, says "No other users yet. People appear here after they register."', async () => {
  vi.mocked(listUsers).mockResolvedValue([ROOT])
  renderAppAt('/users', { user: ROOT })

  expect(await screen.findByText('No other users yet. People appear here after they register.')).toBeInTheDocument()
  // Root alone is no list to manage.
  expect(screen.queryByRole('table', { name: 'Users' })).not.toBeInTheDocument()
})

test('when the users cannot be loaded, an alert says why and Try again loads them again', async () => {
  vi.mocked(listUsers)
    .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'The server could not be reached.'))
    .mockResolvedValueOnce([ROOT, ASHA])
  renderAppAt('/users', { user: ROOT })

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('We could not reach the server. Check your connection and try again.')
  await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('cell', { name: 'asha@example.com' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(listUsers).toHaveBeenCalledTimes(2)
})

// The row of the user with this email.
function rowOf(email: string) {
  const row = screen.getByRole('cell', { name: email }).closest('[role="row"]')
  if (!(row instanceof HTMLElement)) throw new Error(`No row for ${email}`)
  return within(row)
}

test('"Make admin" makes the user an admin at once and says so in a toast', async () => {
  vi.mocked(listUsers).mockResolvedValue([ROOT, ASHA])
  vi.mocked(changeRole).mockResolvedValue({ ...ASHA, role: 'admin' })
  renderAppAt('/users', { user: ROOT })
  await screen.findByRole('cell', { name: 'asha@example.com' })

  await userEvent.click(rowOf('asha@example.com').getByRole('button', { name: 'Make admin' }))

  expect(changeRole).toHaveBeenCalledWith(2, 'admin')
  // The returned user replaces the row.
  expect(await rowOf('asha@example.com').findByRole('button', { name: 'Make user' })).toBeInTheDocument()
  expect(rowOf('asha@example.com').getByText('Admin')).toBeInTheDocument()
  expect(screen.getByText('Asha is now an admin.').closest('[role="status"]')).not.toBeNull()
})

test('"Make user" asks first, then makes the admin a user and says so in a toast', async () => {
  vi.mocked(listUsers).mockResolvedValue([ROOT, ADMIN])
  vi.mocked(changeRole).mockResolvedValue({ ...ADMIN, role: 'user' })
  renderAppAt('/users', { user: ROOT })
  await screen.findByRole('cell', { name: 'ravi@example.com' })

  await userEvent.click(rowOf('ravi@example.com').getByRole('button', { name: 'Make user' }))

  const dialog = screen.getByRole('dialog', { name: 'Make user' })
  expect(dialog).toHaveTextContent('Remove admin rights from Ravi? They can still book events.')
  expect(changeRole).not.toHaveBeenCalled()

  await userEvent.click(within(dialog).getByRole('button', { name: 'Make user' }))

  expect(changeRole).toHaveBeenCalledWith(3, 'user')
  expect(await rowOf('ravi@example.com').findByRole('button', { name: 'Make admin' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByText('Ravi is now a user.').closest('[role="status"]')).not.toBeNull()
})

test.each([
  { how: 'Cancel', close: () => userEvent.click(screen.getByRole('button', { name: 'Cancel' })) },
  { how: 'Escape', close: () => userEvent.keyboard('{Escape}') },
])('the Make user dialog starts on Cancel; $how closes it with no request and focus goes back', async ({ close }) => {
  vi.mocked(listUsers).mockResolvedValue([ROOT, ADMIN])
  renderAppAt('/users', { user: ROOT })
  await screen.findByRole('cell', { name: 'ravi@example.com' })
  const makeUser = rowOf('ravi@example.com').getByRole('button', { name: 'Make user' })

  await userEvent.click(makeUser)
  // The safe button first, so a stray Enter changes nothing.
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()

  await close()

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(changeRole).not.toHaveBeenCalled()
  expect(makeUser).toHaveFocus()
})

test('while a role change runs, that row says "Saving…", is aria-disabled and keeps focus; other rows stay usable', async () => {
  let answer!: (user: User) => void
  vi.mocked(listUsers).mockResolvedValue([ROOT, ASHA, ADMIN])
  vi.mocked(changeRole).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  renderAppAt('/users', { user: ROOT })
  await screen.findByRole('cell', { name: 'asha@example.com' })

  await userEvent.click(rowOf('asha@example.com').getByRole('button', { name: 'Make admin' }))

  const saving = rowOf('asha@example.com').getByRole('button', { name: 'Saving…' })
  // aria-disabled, not disabled: a disabled button drops keyboard focus (F-192).
  expect(saving).toHaveAttribute('aria-disabled', 'true')
  expect(saving).toHaveFocus()
  expect(rowOf('ravi@example.com').getByRole('button', { name: 'Make user' })).toBeEnabled()

  await act(async () => answer({ ...ASHA, role: 'admin' }))
  expect(rowOf('asha@example.com').getByRole('button', { name: 'Make user' })).toBeEnabled()
})

test.each([
  {
    code: 'NOT_FOUND',
    error: new ApiError(404, 'NOT_FOUND', 'User not found.'),
    text: 'This user no longer exists.',
    loads: 2,
  },
  {
    code: 'ROOT_ROLE_LOCKED',
    error: new ApiError(409, 'ROOT_ROLE_LOCKED', 'Root role is locked.'),
    text: "The root account's role cannot be changed.",
    loads: 1,
  },
  {
    code: 'NETWORK_ERROR',
    error: new ApiError(0, 'NETWORK_ERROR', 'The server could not be reached.'),
    text: 'We could not reach the server. Check your connection and try again.',
    loads: 1,
  },
])('a role change that fails with $code shows its text above the table', async ({ error, text, loads }) => {
  vi.mocked(listUsers).mockResolvedValue([ROOT, ASHA])
  vi.mocked(changeRole).mockRejectedValue(error)
  renderAppAt('/users', { user: ROOT })
  await screen.findByRole('cell', { name: 'asha@example.com' })

  await userEvent.click(rowOf('asha@example.com').getByRole('button', { name: 'Make admin' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(text)
  // Only a missing user makes the list stale, so only then does it load again.
  await screen.findByRole('cell', { name: 'asha@example.com' })
  expect(listUsers).toHaveBeenCalledTimes(loads)
  expect(screen.getByRole('alert')).toHaveTextContent(text)
  expect(screen.queryByText(/is now an admin/)).not.toBeInTheDocument()
})

test('while a row saves, a second click on its button sends no second request', async () => {
  vi.mocked(listUsers).mockResolvedValue([ROOT, ASHA])
  vi.mocked(changeRole).mockReturnValue(new Promise(() => {}))
  renderAppAt('/users', { user: ROOT })
  await screen.findByRole('cell', { name: 'asha@example.com' })

  await userEvent.click(rowOf('asha@example.com').getByRole('button', { name: 'Make admin' }))
  await userEvent.click(rowOf('asha@example.com').getByRole('button', { name: 'Saving…' }))

  expect(changeRole).toHaveBeenCalledTimes(1)
})

test("root's own row has no role button", async () => {
  vi.mocked(listUsers).mockResolvedValue([ROOT, ASHA])
  renderAppAt('/users', { user: ROOT })
  await screen.findByRole('cell', { name: 'asha@example.com' })

  expect(rowOf('root@example.com').queryByRole('button')).not.toBeInTheDocument()
})
