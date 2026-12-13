import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../../App'
import { register } from '../../api/auth'
import { ASHA } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'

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
