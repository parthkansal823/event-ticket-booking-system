import { act, screen, waitFor, within } from '@testing-library/react'
import { ApiError } from '../../api/errors'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { bookEvent, myBookings } from '../../api/bookings'
import { listEvents } from '../../api/events'
import type { Booking } from '../../api/types'
import { fixDate } from '../../test/clock'
import { ASHA, pageOf, ROCK_NIGHT } from '../../test/fixtures'
import { renderAppAt } from '../../test/renderWithProviders'
import { typeText } from '../../test/typing'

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

test('the estimated total updates exactly as the tickets change, with no rounding error', async () => {
  // 1234.10 × 3 in floating point is 3702.2999999999997.
  const dialog = await openBooking({ ...ROCK_NIGHT, price: '1234.10' })
  const box = screen.getByRole('dialog', { name: 'Book tickets' })
  expect(dialog.getByLabelText('Tickets')).toHaveFocus()
  expect(box).toHaveTextContent(/₹1,234\.10 × 1\s*Estimated total\s*₹1,234\.10/)

  await userEvent.clear(dialog.getByLabelText('Tickets'))
  await typeText(dialog.getByLabelText('Tickets'), '3')

  expect(box).toHaveTextContent(/₹1,234\.10 × 3\s*Estimated total\s*₹3,702\.30/)
})

test('the dialog does not allow more tickets than seats left', async () => {
  const dialog = await openBooking({ ...ROCK_NIGHT, seats_available: 5 })
  const field = dialog.getByLabelText('Tickets')

  await userEvent.clear(field)
  await typeText(field, '5')
  expect(dialog.getByRole('button', { name: 'More tickets' })).toBeDisabled()

  await typeText(field, '{Backspace}6')
  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))

  expect(field).toHaveAccessibleDescription('Only 5 seats are left.')
  expect(field).toHaveFocus()
  expect(bookEvent).not.toHaveBeenCalled()
})

test.each([
  { button: 'Fewer tickets', typed: '6', message: 'Only 5 seats are left.' },
  { button: 'More tickets', typed: '0', message: 'Enter a whole number of tickets, at least 1.' },
])('$button clears the Tickets message, as typing does', async ({ button, typed, message }) => {
  const dialog = await openBooking({ ...ROCK_NIGHT, seats_available: 5 })
  const field = dialog.getByLabelText('Tickets')
  await userEvent.clear(field)
  await typeText(field, typed)
  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))
  expect(field).toHaveAccessibleDescription(message)

  await userEvent.click(dialog.getByRole('button', { name: button }))

  expect(field).not.toHaveAccessibleDescription()
  expect(field).not.toHaveAttribute('aria-invalid')
  expect(dialog.queryByText(message)).not.toBeInTheDocument()
})

test('the seats shown go down after booking: the page loads again', async () => {
  vi.mocked(bookEvent).mockResolvedValue(ROCK_BOOKING)
  const dialog = await openBooking()
  const card = within(screen.getByRole('article', { name: 'Rock Night' }))
  expect(card.getByText('120 seats left')).toBeInTheDocument()
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, seats_available: 118 }]))

  await userEvent.click(dialog.getByRole('button', { name: 'More tickets' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))

  expect(await card.findByText('118 seats left')).toBeInTheDocument()
})

test("shows the server's error in the dialog, such as not enough seats, and reloads the page behind it", async () => {
  vi.mocked(bookEvent).mockRejectedValue(new ApiError(409, 'NOT_ENOUGH_SEATS', 'Only 3 seats are available.'))
  const dialog = await openBooking()
  vi.mocked(listEvents).mockClear()
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, seats_available: 3 }]))

  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))

  const alert = await dialog.findByRole('alert')
  expect(alert).toHaveTextContent('There are not enough seats left for that many tickets.')
  expect(alert).toHaveTextContent('Only 3 seats are available.')
  expect(screen.getByRole('dialog', { name: 'Book tickets' })).toBeInTheDocument()
  expect(await screen.findByText('Only 3 seats left')).toBeInTheDocument()
  expect(listEvents).toHaveBeenCalledTimes(1)
})

test('Book is disabled and says "Sold out" when no seats are left, and so does the seats badge', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, seats_available: 0 }]))
  renderAppAt('/', { user: ASHA })
  const card = within(await screen.findByRole('article', { name: 'Rock Night' }))

  expect(card.getByRole('button', { name: 'Sold out Rock Night' })).toBeDisabled()
  expect(card.queryByRole('button', { name: 'Book Rock Night' })).not.toBeInTheDocument()
  expect(card.getAllByText('Sold out')).toHaveLength(2)
})

test.each([
  { seats: 11, text: '11 seats left' },
  { seats: 10, text: 'Only 10 seats left' },
  { seats: 5, text: 'Only 5 seats left' },
  { seats: 1, text: 'Only 1 seat left' },
])('with $seats seats the badge says "$text"', async ({ seats, text }) => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, seats_available: seats }]))
  renderAppAt('/', { user: ASHA })

  const card = within(await screen.findByRole('article', { name: 'Rock Night' }))
  expect(card.getByText(text)).toBeInTheDocument()
})

test('Book is disabled and says "Started" when the event has started', async () => {
  // An hour before TEST_NOW.
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, starts_at: '2026-12-01T09:00:00Z' }]))
  renderAppAt('/', { user: ASHA })
  const card = within(await screen.findByRole('article', { name: 'Rock Night' }))

  expect(card.getByRole('button', { name: 'Started Rock Night' })).toBeDisabled()
  expect(card.queryByRole('button', { name: 'Book Rock Night' })).not.toBeInTheDocument()
})

test('Book becomes disabled when the event starts while the page is open, within 30 seconds', async () => {
  // Timers as well as Date: the page's clock ticks with setInterval (decision 65).
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime('2026-12-01T08:59:45Z')
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, starts_at: '2026-12-01T09:00:00Z' }]))
  renderAppAt('/', { user: ASHA })
  const card = within(await screen.findByRole('article', { name: 'Rock Night' }))
  expect(card.getByRole('button', { name: 'Book Rock Night' })).toBeEnabled()

  await act(async () => vi.advanceTimersByTime(30_000))

  expect(card.getByRole('button', { name: 'Started Rock Night' })).toBeDisabled()
})

test('while the booking runs, Confirm says "Booking…", both buttons wait, and neither a second click nor Escape acts', async () => {
  // A booking that never answers, so the dialog stays busy.
  vi.mocked(bookEvent).mockReturnValue(new Promise<never>(() => {}))
  const dialog = await openBooking()
  const confirm = dialog.getByRole('button', { name: 'Confirm booking' })

  await userEvent.click(confirm)
  await userEvent.click(confirm)
  await userEvent.keyboard('{Escape}')

  expect(confirm).toHaveTextContent('Booking…')
  expect(confirm).toHaveAttribute('aria-disabled', 'true')
  expect(confirm).toHaveFocus()
  expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByRole('dialog', { name: 'Book tickets' })).toBeInTheDocument()
  expect(bookEvent).toHaveBeenCalledTimes(1)
})

test.each([
  {
    error: new ApiError(409, 'EVENT_STARTED', 'The event has already started.'),
    text: 'This event has already started, so it can no longer be booked.',
    confirmWaits: true,
    reloads: false,
  },
  {
    error: new ApiError(404, 'NOT_FOUND', 'Event not found.'),
    text: 'This event no longer exists.',
    confirmWaits: false,
    reloads: true,
  },
])('booking answers $error.code: the dialog says "$text"', async ({ error, text, confirmWaits, reloads }) => {
  vi.mocked(bookEvent).mockRejectedValue(error)
  const dialog = await openBooking()
  vi.mocked(listEvents).mockClear()
  const confirm = dialog.getByRole('button', { name: 'Confirm booking' })

  await userEvent.click(confirm)

  expect(await dialog.findByRole('alert')).toHaveTextContent(text)
  if (confirmWaits) {
    expect(confirm).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(confirm)
    expect(bookEvent).toHaveBeenCalledTimes(1)
  }
  await waitFor(() => expect(listEvents).toHaveBeenCalledTimes(reloads ? 1 : 0))
})

test('Confirm turns "Started" and waits when the event starts while the booking dialog is open', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime('2026-12-01T08:59:45Z')
  const dialog = await openBooking({ ...ROCK_NIGHT, starts_at: '2026-12-01T09:00:00Z' })
  expect(dialog.getByRole('button', { name: 'Confirm booking' })).not.toHaveAttribute('aria-disabled')

  await act(async () => vi.advanceTimersByTime(30_000))
  const started = dialog.getByRole('button', { name: 'Started' })
  await userEvent.click(started)

  expect(started).toHaveAttribute('aria-disabled', 'true')
  expect(bookEvent).not.toHaveBeenCalled()
})

test('Fewer tickets is disabled at 1', async () => {
  const dialog = await openBooking()
  const fewer = dialog.getByRole('button', { name: 'Fewer tickets' })
  expect(fewer).toBeDisabled()

  await userEvent.click(dialog.getByRole('button', { name: 'More tickets' }))
  expect(fewer).toBeEnabled()
})

test('the dialog shows the seats left, and after a reload uses the fresh number for them and for its check', async () => {
  vi.mocked(bookEvent).mockRejectedValue(new ApiError(409, 'NOT_ENOUGH_SEATS', 'Only 3 seats are available.'))
  const dialog = await openBooking()
  expect(dialog.getByText('120 seats left')).toBeInTheDocument()
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, seats_available: 3 }]))

  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))
  expect(await dialog.findByText('3 seats left')).toBeInTheDocument()
  const field = dialog.getByLabelText('Tickets')
  await userEvent.clear(field)
  await typeText(field, '4')
  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))

  expect(field).toHaveAccessibleDescription('Only 3 seats are left.')
  expect(bookEvent).toHaveBeenCalledTimes(1)
})

test('the booking toast has a link to My Bookings', async () => {
  vi.mocked(bookEvent).mockResolvedValue(ROCK_BOOKING)
  vi.mocked(myBookings).mockResolvedValue(pageOf([ROCK_BOOKING]))
  const dialog = await openBooking()
  await userEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }))
  const toast = await screen.findByRole('status')
  await waitFor(() => expect(toast).toHaveTextContent('Booked 2 tickets for Rock Night.'))

  await userEvent.click(within(toast).getByRole('link', { name: 'View my bookings' }))

  expect(await screen.findByRole('table', { name: 'My bookings' })).toBeInTheDocument()
})

test('when the step button just pressed becomes disabled, focus moves to Tickets', async () => {
  const dialog = await openBooking({ ...ROCK_NIGHT, seats_available: 2 })
  const field = dialog.getByLabelText('Tickets')

  await userEvent.click(dialog.getByRole('button', { name: 'More tickets' }))
  expect(dialog.getByRole('button', { name: 'More tickets' })).toBeDisabled()
  expect(field).toHaveFocus()

  await userEvent.click(dialog.getByRole('button', { name: 'Fewer tickets' }))
  expect(dialog.getByRole('button', { name: 'Fewer tickets' })).toBeDisabled()
  expect(field).toHaveFocus()
})
