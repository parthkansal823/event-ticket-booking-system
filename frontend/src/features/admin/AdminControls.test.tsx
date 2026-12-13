import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createEvent, listEvents } from '../../api/events'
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

// Opens the Add event dialog on a dashboard with Rock Night, as Ravi.
async function openAddForm() {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })
  await userEvent.click(screen.getByRole('button', { name: 'Add event' }))
  return within(screen.getByRole('dialog', { name: 'Add event' }))
}

test('the add form shows a message on each field past its limit, focuses the first, and sends nothing', async () => {
  const form = await openAddForm()

  await userEvent.type(form.getByLabelText('Code'), 'X'.repeat(51))
  await userEvent.type(form.getByLabelText('Name'), 'Jazz Night')
  await userEvent.type(form.getByLabelText('Venue'), 'Blue Room')
  await userEvent.selectOptions(form.getByLabelText('Category'), 'Concert')
  // TEST_NOW is 3:30 pm on 1 December in Kolkata, so 3:00 pm that day has passed.
  await userEvent.type(form.getByLabelText('Starts at (India Standard Time)'), '2026-12-01T15:00')
  await userEvent.type(form.getByLabelText('Price'), '12.345')
  await userEvent.type(form.getByLabelText('Seats available'), '100001')
  await userEvent.click(form.getByRole('button', { name: 'Add event' }))

  expect(form.getByLabelText('Code')).toHaveAccessibleDescription(/Use at most 50 characters\./)
  expect(form.getByLabelText('Code')).toHaveFocus()
  expect(form.getByLabelText('Starts at (India Standard Time)')).toHaveAccessibleDescription(
    'Choose a start time in the future.',
  )
  expect(form.getByLabelText('Price')).toHaveAccessibleDescription(/Enter a price from ₹0/)
  expect(form.getByLabelText('Seats available')).toHaveAccessibleDescription('Enter a whole number from 0 to 1,00,000.')
  expect(form.getByLabelText('Name')).not.toHaveAccessibleDescription()
  expect(createEvent).not.toHaveBeenCalled()
})
