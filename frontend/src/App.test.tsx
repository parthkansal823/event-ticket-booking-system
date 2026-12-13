import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App'
import { renderWithProviders } from './test/renderWithProviders'

test('the app starts and shows its name in the header', () => {
  renderWithProviders(<App />)

  expect(screen.getByRole('banner')).toHaveTextContent('Event Ticket Booking')
})
