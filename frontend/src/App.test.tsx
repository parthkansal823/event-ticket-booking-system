import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, test } from 'vitest'
import App from './App'

test('the app starts and shows its name in the header', () => {
  // main.tsx gives the app its router; tests give it a MemoryRouter.
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )

  expect(screen.getByRole('banner')).toHaveTextContent('Event Ticket Booking')
})
