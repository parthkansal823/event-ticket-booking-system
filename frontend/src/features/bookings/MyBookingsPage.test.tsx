import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cancelBooking, myBookings } from '../../api/bookings'
import { ApiError } from '../../api/errors'
import { listEvents } from '../../api/events'
import type { Booking, Page } from '../../api/types'
import { fixDate } from '../../test/clock'
import { ASHA, manyBookings, pageOf, ROCK_CANCELLED, TALK_BOOKING } from '../../test/fixtures'
import { renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/bookings')
vi.mock('../../api/events')

beforeEach(() => fixDate())

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

// The row of the booking for this event, found by its heading.
function rowOf(eventName: string) {
  const row = screen.getByRole('heading', { name: eventName }).closest('[role="row"]')
  if (!(row instanceof HTMLElement)) throw new Error(`No row for ${eventName}`)
  return within(row)
}

test('lists my bookings newest first, as the API gives them, with each one’s details', async () => {
  vi.mocked(myBookings).mockResolvedValue(pageOf([TALK_BOOKING, ROCK_CANCELLED]))
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-IN')
  renderAppAt('/bookings', { user: ASHA })

  const table = await screen.findByRole('table', { name: 'My bookings' })
  expect(myBookings).toHaveBeenCalledWith(0)
  expect(
    within(table)
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent),
  ).toStrictEqual(['Tech Talk', 'Rock Night'])
  // The test setup's zone is Asia/Kolkata, and the language here is Indian English.
  const talk = rowOf('Tech Talk')
  expect(talk.getByText('TALK-01')).toBeInTheDocument()
  expect(talk.getByText('Town Hall')).toBeInTheDocument()
  expect(talk.getByText('Mon, 1 Feb, 2027, 10:00 am')).toBeInTheDocument()
  expect(talk.getByRole('cell', { name: '1' })).toBeInTheDocument()
  expect(talk.getByRole('cell', { name: '₹0.00' })).toBeInTheDocument()
  expect(talk.getByRole('cell', { name: 'Sat, 12 Dec, 2026, 2:45 pm' })).toBeInTheDocument()
  expect(talk.getByText('Confirmed')).toBeInTheDocument()
  const rock = rowOf('Rock Night')
  expect(rock.getByRole('cell', { name: '2' })).toBeInTheDocument()
  expect(rock.getByRole('cell', { name: '₹9,000.00' })).toBeInTheDocument()
  expect(rock.getByText('Cancelled')).toBeInTheDocument()
})

test('while the first page loads, the list is busy and says "Loading bookings" to screen readers', async () => {
  let answer!: (page: Page<Booking>) => void
  vi.mocked(myBookings).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  renderAppAt('/bookings', { user: ASHA })

  expect(screen.getByText('Loading bookings').closest('[aria-busy="true"]')).not.toBeNull()

  await act(async () => answer(pageOf([TALK_BOOKING])))
  expect(screen.queryByText('Loading bookings')).not.toBeInTheDocument()
  expect(document.querySelector('[aria-busy="true"]')).toBeNull()
})

test('a confirmed booking for an upcoming event has a Cancel button named for its event', async () => {
  vi.mocked(myBookings).mockResolvedValue(pageOf([TALK_BOOKING]))
  renderAppAt('/bookings', { user: ASHA })

  await screen.findByRole('table', { name: 'My bookings' })

  expect(rowOf('Tech Talk').getByRole('button', { name: 'Cancel booking for Tech Talk' })).toBeEnabled()
})

test('a cancelled booking has no Cancel button', async () => {
  vi.mocked(myBookings).mockResolvedValue(pageOf([ROCK_CANCELLED]))
  renderAppAt('/bookings', { user: ASHA })

  await screen.findByRole('table', { name: 'My bookings' })

  expect(rowOf('Rock Night').getByText('Cancelled')).toBeInTheDocument()
  expect(rowOf('Rock Night').queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument()
})

test('a confirmed booking whose event has started has no Cancel button, and says "Event started"', async () => {
  // An hour before TEST_NOW.
  const started = { ...TALK_BOOKING, event: { ...TALK_BOOKING.event, starts_at: '2026-12-01T09:00:00Z' } }
  vi.mocked(myBookings).mockResolvedValue(pageOf([started]))
  renderAppAt('/bookings', { user: ASHA })

  await screen.findByRole('table', { name: 'My bookings' })

  const talk = rowOf('Tech Talk')
  expect(talk.getByText('Confirmed')).toBeInTheDocument()
  expect(talk.getByText('Event started')).toBeInTheDocument()
  expect(talk.queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument()
})

test('Cancel asks first; Keep booking closes the question, sends nothing and returns focus to Cancel', async () => {
  vi.mocked(myBookings).mockResolvedValue(pageOf([TALK_BOOKING]))
  renderAppAt('/bookings', { user: ASHA })
  await screen.findByRole('table', { name: 'My bookings' })
  const cancel = rowOf('Tech Talk').getByRole('button', { name: 'Cancel booking for Tech Talk' })

  await userEvent.click(cancel)
  const dialog = within(screen.getByRole('dialog', { name: 'Cancel booking' }))
  expect(dialog.getByText('Cancel 1 ticket for Tech Talk? The seats go back on sale.')).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Keep booking' })).toHaveFocus()
  expect(dialog.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument()

  await userEvent.click(dialog.getByRole('button', { name: 'Keep booking' }))

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(cancel).toHaveFocus()
  expect(cancelBooking).not.toHaveBeenCalled()
})

test('Cancel booking cancels it: the row shows the answer, Cancelled with no Cancel, and focus moves to its heading', async () => {
  vi.mocked(myBookings).mockResolvedValue(pageOf([TALK_BOOKING]))
  vi.mocked(cancelBooking).mockResolvedValue({ ...TALK_BOOKING, status: 'cancelled' })
  renderAppAt('/bookings', { user: ASHA })
  await screen.findByRole('table', { name: 'My bookings' })
  await userEvent.click(rowOf('Tech Talk').getByRole('button', { name: 'Cancel booking for Tech Talk' }))

  await userEvent.click(
    within(screen.getByRole('dialog', { name: 'Cancel booking' })).getByRole('button', { name: 'Cancel booking' }),
  )

  expect(cancelBooking).toHaveBeenCalledWith(43)
  expect(await rowOf('Tech Talk').findByText('Cancelled')).toBeInTheDocument()
  expect(rowOf('Tech Talk').queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Tech Talk' })).toHaveFocus()
  expect(myBookings).toHaveBeenCalledTimes(1)
})

test('Next and Previous load the right page of bookings, and the result line says which are shown', async () => {
  vi.mocked(myBookings).mockImplementation(async (offset) => pageOf(manyBookings(offset + 1, 20), 45, offset))
  renderAppAt('/bookings', { user: ASHA })
  const resultLine = await screen.findByText('Showing 1–20 of 45 bookings')
  expect(resultLine).toHaveAttribute('aria-live', 'polite')
  const pagination = within(screen.getByRole('navigation', { name: 'Pagination' }))
  expect(pagination.getByText('Page 1 of 3')).toBeInTheDocument()

  await userEvent.click(pagination.getByRole('button', { name: 'Next' }))

  expect(await screen.findByText('Showing 21–40 of 45 bookings')).toBeInTheDocument()
  expect(myBookings).toHaveBeenLastCalledWith(20)
  expect(screen.getByRole('heading', { name: 'Event 21' })).toBeInTheDocument()
  expect(pagination.getByText('Page 2 of 3')).toBeInTheDocument()

  await userEvent.click(pagination.getByRole('button', { name: 'Previous' }))

  expect(await screen.findByText('Showing 1–20 of 45 bookings')).toBeInTheDocument()
  expect(myBookings).toHaveBeenLastCalledWith(0)
})

test('Previous is disabled on the first page of bookings and Next on the last, where focus goes to the result line', async () => {
  vi.mocked(myBookings).mockImplementation(async (offset) =>
    pageOf(manyBookings(offset + 1, Math.min(20, 25 - offset)), 25, offset),
  )
  renderAppAt('/bookings', { user: ASHA })
  await screen.findByText('Showing 1–20 of 25 bookings')
  const pagination = within(screen.getByRole('navigation', { name: 'Pagination' }))
  expect(pagination.getByRole('button', { name: 'Previous' })).toBeDisabled()
  expect(pagination.getByRole('button', { name: 'Next' })).toBeEnabled()

  await userEvent.click(pagination.getByRole('button', { name: 'Next' }))

  expect(await screen.findByText('Showing 21–25 of 25 bookings')).toHaveFocus()
  expect(pagination.getByRole('button', { name: 'Previous' })).toBeEnabled()
  expect(pagination.getByRole('button', { name: 'Next' })).toBeDisabled()
})

test('an older page of bookings that answers after a newer one is ignored: the newer page stays', async () => {
  let answerLast!: (page: Page<Booking>) => void
  vi.mocked(myBookings).mockImplementation((offset) =>
    offset === 40
      ? new Promise((resolve) => (answerLast = resolve))
      : Promise.resolve(pageOf(manyBookings(offset + 1, 20), 45, offset)),
  )
  renderAppAt('/bookings', { user: ASHA })
  await screen.findByText('Showing 1–20 of 45 bookings')
  const pagination = within(screen.getByRole('navigation', { name: 'Pagination' }))
  await userEvent.click(pagination.getByRole('button', { name: 'Next' }))
  await screen.findByText('Showing 21–40 of 45 bookings')

  // Next to the last page, which is slow, then Previous, whose page answers at once.
  await userEvent.click(pagination.getByRole('button', { name: 'Next' }))
  await userEvent.click(pagination.getByRole('button', { name: 'Previous' }))
  await screen.findByText('Showing 1–20 of 45 bookings')
  await act(async () => answerLast(pageOf(manyBookings(41, 5), 45, 40)))

  expect(screen.getByText('Showing 1–20 of 45 bookings')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Event 41' })).not.toBeInTheDocument()
})

test('while a cancel runs, Cancel booking says "Cancelling…", both buttons wait, and Escape does nothing', async () => {
  vi.mocked(myBookings).mockResolvedValue(pageOf([TALK_BOOKING]))
  // A cancel that never answers, so the dialog stays busy.
  vi.mocked(cancelBooking).mockReturnValue(new Promise<never>(() => {}))
  renderAppAt('/bookings', { user: ASHA })
  await screen.findByRole('table', { name: 'My bookings' })
  await userEvent.click(rowOf('Tech Talk').getByRole('button', { name: 'Cancel booking for Tech Talk' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Cancel booking' }))
  const confirm = dialog.getByRole('button', { name: 'Cancel booking' })

  await userEvent.click(confirm)
  await userEvent.click(confirm)
  await userEvent.keyboard('{Escape}')
  await userEvent.click(dialog.getByRole('button', { name: 'Keep booking' }))

  expect(confirm).toHaveTextContent('Cancelling…')
  expect(confirm).toHaveAttribute('aria-disabled', 'true')
  expect(dialog.getByRole('button', { name: 'Keep booking' })).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByRole('dialog', { name: 'Cancel booking' })).toBeInTheDocument()
  expect(cancelBooking).toHaveBeenCalledTimes(1)
})

test.each([
  {
    error: new ApiError(409, 'ALREADY_CANCELLED', 'This booking is already cancelled.'),
    text: 'This booking was already cancelled.',
  },
  {
    error: new ApiError(409, 'EVENT_STARTED', 'This event has already started.'),
    text: 'This event has started, so the booking can no longer be cancelled.',
  },
  { error: new ApiError(404, 'NOT_FOUND', 'Not found.'), text: 'This booking could not be found.' },
])(
  'a cancel that answers $error.code closes the question, says "$text" above the table and reloads',
  async ({ error, text }) => {
    vi.mocked(myBookings).mockResolvedValue(pageOf([TALK_BOOKING]))
    vi.mocked(cancelBooking).mockRejectedValue(error)
    renderAppAt('/bookings', { user: ASHA })
    await screen.findByRole('table', { name: 'My bookings' })
    await userEvent.click(rowOf('Tech Talk').getByRole('button', { name: 'Cancel booking for Tech Talk' }))

    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Cancel booking' })).getByRole('button', { name: 'Cancel booking' }),
    )

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(text)
    // Focus is on the alert's frame, as the row's Cancel may go when the list reloads.
    expect(document.activeElement).toContainElement(alert)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(myBookings).toHaveBeenCalledTimes(2))
  },
)

test('when the bookings cannot be loaded, an alert says why and Try again loads them again', async () => {
  vi.mocked(myBookings)
    .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'The server could not be reached.'))
    .mockResolvedValueOnce(pageOf([TALK_BOOKING]))
  renderAppAt('/bookings', { user: ASHA })

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('We could not reach the server. Check your connection and try again.')
  await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('heading', { name: 'Tech Talk' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(myBookings).toHaveBeenCalledTimes(2)
})

test('with no bookings the page says so, links to the events, and shows no table, result line or pagination', async () => {
  vi.mocked(myBookings).mockResolvedValue(pageOf<Booking>([]))
  vi.mocked(listEvents).mockResolvedValue(pageOf([]))
  renderAppAt('/bookings', { user: ASHA })

  expect(await screen.findByText('You have no bookings yet.')).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('link', { name: 'Browse events' }))

  expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument()
})

test('Cancel goes and "Event started" shows when the event starts while the page is open, within 30 seconds', async () => {
  // Timers as well as Date: the page's clock ticks with setInterval (decision 65).
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime('2026-12-01T08:59:45Z')
  const soon = { ...TALK_BOOKING, event: { ...TALK_BOOKING.event, starts_at: '2026-12-01T09:00:00Z' } }
  vi.mocked(myBookings).mockResolvedValue(pageOf([soon]))
  renderAppAt('/bookings', { user: ASHA })
  await screen.findByRole('table', { name: 'My bookings' })
  expect(rowOf('Tech Talk').getByRole('button', { name: 'Cancel booking for Tech Talk' })).toBeEnabled()

  await act(async () => vi.advanceTimersByTime(30_000))

  expect(rowOf('Tech Talk').getByText('Event started')).toBeInTheDocument()
  expect(rowOf('Tech Talk').queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument()
})
