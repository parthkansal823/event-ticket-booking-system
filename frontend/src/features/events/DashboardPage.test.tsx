import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { listEvents } from '../../api/events'
import { ASHA, pageOf, ROCK_NIGHT, TECH_TALK } from '../../test/fixtures'
import { renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/events')

afterEach(() => {
  vi.resetAllMocks()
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
