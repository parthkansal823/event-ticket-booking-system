import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { bookEvent } from '../../api/bookings'
import { listEvents } from '../../api/events'
import type { Booking } from '../../api/types'
import { fixDate } from '../../test/clock'
import { ASHA, pageOf, ROCK_NIGHT } from '../../test/fixtures'
import { renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/events')
vi.mock('../../api/bookings')

beforeEach(() => fixDate())

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

const ROCK_BOOKING: Booking = {
  id: 42,
  event: { id: 7, code: 'ROCK-01', name: 'Rock Night', venue: 'City Arena', starts_at: '2027-01-15T13:30:00Z' },
  tickets: 2,
  total_price: '9000.00',
  status: 'confirmed',
  booked_at: '2026-12-01T10:00:00Z',
}

// Opens Rock Night's booking dialog, as Asha.
async function openBooking(event = ROCK_NIGHT) {
  vi.mocked(listEvents).mockResolvedValue(pageOf([event]))
  renderAppAt('/', { user: ASHA })
  await userEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }))
  return within(screen.getByRole('dialog', { name: 'Book tickets' }))
}

test('the user chooses the number of tickets and books', async () => {
  vi.mocked(bookEvent).mockResolvedValue(ROCK_BOOKING)
  const dialog = await openBooking()
  expect(dialog.getByText('Rock Night')).toBeInTheDocument()
  expect(dialog.getByLabelText('Tickets')).toHaveValue('1')

  await userEvent.click(dialog.getByRole('button', { name: 'More tickets' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))

  expect(bookEvent).toHaveBeenCalledWith(7, 2)
  expect(await screen.findByRole('status')).toHaveTextContent('Booked 2 tickets for Rock Night.')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Book Rock Night' })).toHaveFocus()
})
