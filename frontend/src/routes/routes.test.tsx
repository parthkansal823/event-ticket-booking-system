import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test } from 'vitest'
import App from '../App'
import { setToken } from '../session/sessionStore'
import { CurrentAddress, LogInButton, renderWithProviders } from '../test/renderWithProviders'

function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  setToken(null)
})

test('a visitor on a protected page is sent to the login page', () => {
  renderAppAt('/bookings?offset=20')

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

  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  expect(screen.getByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
  expect(screen.getByRole('status', { name: 'Current address' })).toHaveTextContent('/bookings?offset=20')
})
