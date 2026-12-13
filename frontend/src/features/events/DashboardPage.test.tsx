import { act, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { listEvents } from '../../api/events'
import type { Page, TicketEvent } from '../../api/types'
import { ASHA, pageOf, ROCK_NIGHT, TECH_TALK } from '../../test/fixtures'
import { renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/events')

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

// The card of the event with this name.
function cardOf(name: string) {
  return within(screen.getByRole('article', { name }))
}

test('shows the upcoming events, soonest first from the first page, with their ₹ prices', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  renderAppAt('/', { user: ASHA })

  expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument()
  expect(listEvents).toHaveBeenCalledWith({ sort: 'starts_at', offset: 0 })
  expect(cardOf('Rock Night').getByText('₹4,500.00')).toBeInTheDocument()
  expect(cardOf('Rock Night').getByText('City Arena')).toBeInTheDocument()
  // A price of 0.00 is shown as Free (frontend-design.md 4.3).
  expect(cardOf('Tech Talk 2027').getByText('Free')).toBeInTheDocument()
})

test("shows when each event starts, in the user's own time zone and language", async () => {
  // The test setup's zone is Asia/Kolkata; 13:30 UTC is 7:00 pm there.
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-IN')
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })

  const time = cardOf('Rock Night').getByText('Fri, 15 Jan, 2027, 7:00 pm')
  // The machine-readable time stays the API's own value.
  expect(time.closest('time')).toHaveAttribute('dateTime', '2027-01-15T13:30:00Z')
})

test('while the first page loads, the list is busy and says "Loading events" to screen readers', async () => {
  let answer!: (page: Page<TicketEvent>) => void
  vi.mocked(listEvents).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  renderAppAt('/', { user: ASHA })

  expect(screen.getByText('Loading events').closest('[aria-busy="true"]')).not.toBeNull()

  await act(async () => answer(pageOf([ROCK_NIGHT])))
  expect(screen.queryByText('Loading events')).not.toBeInTheDocument()
  expect(document.querySelector('[aria-busy="true"]')).toBeNull()
})
