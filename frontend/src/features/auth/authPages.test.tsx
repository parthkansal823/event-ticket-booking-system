import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../../App'
import { login, register } from '../../api/auth'
import { renderWithProviders } from '../../test/renderWithProviders'

// Rows shared by the register and login pages (test plan section 8, "Added after section 7").
vi.mock('../../api/auth')

afterEach(() => {
  vi.resetAllMocks()
})

test.each(['/register', '/login'])("on %s the password field's Show button shows and hides the password", async (path) => {
  renderWithProviders(<App />, { path })
  // Every field filled, so a Show button that sent the form would get past the required checks.
  if (path === '/register') await userEvent.type(screen.getByLabelText('Name'), 'Asha')
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
  const password = screen.getByLabelText('Password')
  await userEvent.type(password, 'secret123')
  expect(password).toHaveAttribute('type', 'password')

  await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
  expect(password).toHaveAttribute('type', 'text')

  await userEvent.click(screen.getByRole('button', { name: 'Hide password' }))
  expect(password).toHaveAttribute('type', 'password')
  // The button only switches the field: it never sends the form.
  expect(register).not.toHaveBeenCalled()
  expect(login).not.toHaveBeenCalled()
})
