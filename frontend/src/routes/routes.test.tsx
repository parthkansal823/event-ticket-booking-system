import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, test } from 'vitest'
import App from '../App'

function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

test('a visitor on a protected page is sent to the login page', () => {
  renderAppAt('/bookings?offset=20')

  expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
})
