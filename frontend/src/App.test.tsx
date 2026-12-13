import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderAppAt } from './test/renderWithProviders'

test('the app starts and shows its name in the header', () => {
  renderAppAt('/')

  expect(screen.getByRole('banner')).toHaveTextContent('Event Ticket Booking')
})
