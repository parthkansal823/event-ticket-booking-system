import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App'

test('the app starts and shows its name in the header', () => {
  render(<App />)

  expect(screen.getByRole('banner')).toHaveTextContent('Event Ticket Booking')
})
