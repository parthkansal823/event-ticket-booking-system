import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { listEvents } from '../../api/events'
import { ADMIN, ASHA, pageOf, ROCK_NIGHT, TECH_TALK } from '../../test/fixtures'
import { fixDate } from '../../test/clock'
import { renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/events')

beforeEach(() => fixDate())

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

// The card of the event with this name.
function cardOf(name: string) {
  return within(screen.getByRole('article', { name }))
}

test('an admin sees Add event, and Edit, Add seats and Delete on each card', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })

  expect(screen.getByRole('button', { name: 'Add event' })).toBeInTheDocument()
  for (const name of ['Rock Night', 'Tech Talk 2027']) {
    expect(cardOf(name).getByRole('button', { name: `Edit ${name}` })).toBeInTheDocument()
    expect(cardOf(name).getByRole('button', { name: `Add seats to ${name}` })).toBeInTheDocument()
    expect(cardOf(name).getByRole('button', { name: `Delete ${name}` })).toBeInTheDocument()
  }
})

test('a user sees none of them', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })

  for (const name of ['Add event', 'Edit Rock Night', 'Add seats to Rock Night', 'Delete Rock Night']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  }
})
