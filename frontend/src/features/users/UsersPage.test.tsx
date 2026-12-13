import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { User } from '../../api/types'
import { ApiError } from '../../api/errors'
import { listUsers } from '../../api/users'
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
