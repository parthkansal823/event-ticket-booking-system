import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/errors'
import { listEvents, searchEvents } from '../../api/events'
import type { Page, TicketEvent } from '../../api/types'
import { ASHA, manyEvents, pageOf, ROCK_NIGHT, TECH_TALK } from '../../test/fixtures'
import { fixDate } from '../../test/clock'
import { renderAppAt } from '../../test/renderWithProviders'

vi.mock('../../api/events')

// The cards check what has started, so "now" is fixed before every fixture event (F-240).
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

test('when the events cannot be loaded, an alert says why and Try again loads them again', async () => {
  vi.mocked(listEvents)
    .mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Boom.'))
    .mockResolvedValueOnce(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Something went wrong on our side. Please try again.')
  await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(listEvents).toHaveBeenCalledTimes(2)
})

test('Search sends the chosen filters, trimmed, with whole local days, and starts from the first page', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })

  await userEvent.type(screen.getByLabelText('Name'), '  rock ')
  await userEvent.type(screen.getByLabelText('Venue'), 'arena')
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Concert')
  await userEvent.type(screen.getByLabelText('From date'), '2027-01-10')
  await userEvent.type(screen.getByLabelText('To date'), '2027-01-20')
  await userEvent.type(screen.getByLabelText('Min price'), '100')
  await userEvent.type(screen.getByLabelText('Max price'), '5000.50')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))

  // Asia/Kolkata is 5:30 ahead of UTC: a local day starts at 18:30 UTC the day before.
  expect(searchEvents).toHaveBeenCalledWith(
    {
      name: 'rock',
      venue: 'arena',
      category: 'concert',
      date_from: '2027-01-09T18:30:00.000Z',
      date_to: '2027-01-20T18:29:59.999Z',
      price_min: '100',
      price_max: '5000.50',
    },
    { sort: 'starts_at', offset: 0 },
  )
  // The search's answer replaces the list.
  await waitFor(() => expect(screen.queryByRole('article', { name: 'Tech Talk 2027' })).not.toBeInTheDocument())
})

test('"No upcoming events yet." with no events at all, "No events match your search." after a search', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([]))
  renderAppAt('/', { user: ASHA })

  expect(await screen.findByText('No upcoming events yet.')).toBeInTheDocument()

  await userEvent.type(screen.getByLabelText('Name'), 'zzz')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))

  expect(await screen.findByText('No events match your search.')).toBeInTheDocument()
  expect(screen.queryByText('No upcoming events yet.')).not.toBeInTheDocument()
})

test.each([
  {
    what: 'a reversed date range',
    fill: { 'From date': '2027-01-20', 'To date': '2027-01-10' },
    field: 'To date',
    message: 'The start must not be after the end.',
  },
  {
    what: 'a reversed price range',
    fill: { 'Min price': '500', 'Max price': '100' },
    field: 'Max price',
    message: 'The start must not be after the end.',
  },
  {
    // Checked before the range: comparing "abc" as money would throw (F-60).
    what: 'a price that is not a price',
    fill: { 'Min price': 'abc', 'Max price': '100' },
    field: 'Min price',
    message: 'Enter a price from ₹0 to ₹9,99,99,999.99, with at most two decimals.',
  },
])('$what shows a message on its field and sends nothing', async ({ fill, field, message }) => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })

  for (const [label, value] of Object.entries(fill)) await userEvent.type(screen.getByLabelText(label), value)
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))

  expect(screen.getByLabelText(field)).toHaveAccessibleDescription(message)
  expect(searchEvents).not.toHaveBeenCalled()
  expect(listEvents).toHaveBeenCalledTimes(1)
})

test('pressing Enter in a filter field searches, like the Search button', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })

  await userEvent.type(screen.getByLabelText('Name'), 'rock{Enter}')

  expect(searchEvents).toHaveBeenCalledWith({ name: 'rock' }, { sort: 'starts_at', offset: 0 })
})

test('Clear filters empties the fields and shows all upcoming events again', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Tech Talk 2027' })
  await userEvent.type(screen.getByLabelText('Name'), 'rock')
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Concert')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() => expect(screen.queryByRole('article', { name: 'Tech Talk 2027' })).not.toBeInTheDocument())

  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))

  expect(await screen.findByRole('article', { name: 'Tech Talk 2027' })).toBeInTheDocument()
  expect(listEvents).toHaveBeenLastCalledWith({ sort: 'starts_at', offset: 0 })
  expect(screen.getByLabelText('Name')).toHaveValue('')
  expect(screen.getByLabelText('Category')).toHaveValue('')
})

test('each card shows its category and its event code', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })

  expect(cardOf('Rock Night').getByText('Concert')).toBeInTheDocument()
  expect(cardOf('Rock Night').getByText('ROCK-01')).toBeInTheDocument()
  expect(cardOf('Tech Talk 2027').getByText('Conference')).toBeInTheDocument()
  expect(cardOf('Tech Talk 2027').getByText('TECH-02')).toBeInTheDocument()
})

test('while a search loads, the old cards stay, the list is busy, and a spinner says Loading', async () => {
  let answer!: (page: Page<TicketEvent>) => void
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  vi.mocked(searchEvents).mockReturnValue(new Promise((resolve) => (answer = resolve)))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Tech Talk 2027' })

  await userEvent.type(screen.getByLabelText('Name'), 'rock{Enter}')

  expect(screen.getByRole('list', { name: 'Events' })).toHaveAttribute('aria-busy', 'true')
  expect(screen.getByRole('article', { name: 'Tech Talk 2027' })).toBeInTheDocument()
  expect(screen.getByText('Loading')).toBeInTheDocument()

  await act(async () => answer(pageOf([ROCK_NIGHT])))
  expect(screen.getByRole('list', { name: 'Events' })).not.toHaveAttribute('aria-busy')
  expect(screen.queryByText('Loading')).not.toBeInTheDocument()
})

test('the Filters button opens and closes the other fields, and counts the filters in use among them', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })
  const filters = screen.getByRole('button', { name: 'Filters' })
  expect(filters).toHaveAttribute('aria-expanded', 'false')

  await userEvent.click(filters)
  expect(filters).toHaveAttribute('aria-expanded', 'true')

  // Name is always shown, so it is not counted.
  await userEvent.type(screen.getByLabelText('Name'), 'rock')
  await userEvent.type(screen.getByLabelText('Venue'), 'arena')
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Concert')
  await userEvent.click(screen.getByRole('button', { name: 'Search' }))
  expect(filters).toHaveAccessibleName('Filters (2)')

  await userEvent.click(filters)
  expect(filters).toHaveAttribute('aria-expanded', 'false')
})

test('choosing a category searches at once, with no Search press', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([TECH_TALK]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })

  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Conference')

  expect(searchEvents).toHaveBeenCalledWith({ category: 'conference' }, { sort: 'starts_at', offset: 0 })
})

test('Next and Previous load the right page, and the result line says which events are shown', async () => {
  vi.mocked(listEvents).mockImplementation(async ({ offset }) => pageOf(manyEvents(offset + 1, 20), 45, offset))
  renderAppAt('/', { user: ASHA })
  const resultLine = await screen.findByText('Showing 1–20 of 45 events')
  // Read out when it changes, such as after Next (frontend-design.md 6).
  expect(resultLine).toHaveAttribute('aria-live', 'polite')
  const pagination = within(screen.getByRole('navigation', { name: 'Pagination' }))
  expect(pagination.getByText('Page 1 of 3')).toBeInTheDocument()

  await userEvent.click(pagination.getByRole('button', { name: 'Next' }))

  expect(await screen.findByText('Showing 21–40 of 45 events')).toBeInTheDocument()
  expect(listEvents).toHaveBeenLastCalledWith({ sort: 'starts_at', offset: 20 })
  expect(screen.getByRole('article', { name: 'Event 21' })).toBeInTheDocument()
  expect(pagination.getByText('Page 2 of 3')).toBeInTheDocument()

  await userEvent.click(pagination.getByRole('button', { name: 'Previous' }))

  expect(await screen.findByText('Showing 1–20 of 45 events')).toBeInTheDocument()
  expect(listEvents).toHaveBeenLastCalledWith({ sort: 'starts_at', offset: 0 })
})

test('Previous is disabled on the first page and Next on the last', async () => {
  vi.mocked(listEvents).mockImplementation(async ({ offset }) =>
    pageOf(manyEvents(offset + 1, Math.min(20, 25 - offset)), 25, offset),
  )
  renderAppAt('/', { user: ASHA })
  await screen.findByText('Showing 1–20 of 25 events')
  const pagination = within(screen.getByRole('navigation', { name: 'Pagination' }))
  expect(pagination.getByRole('button', { name: 'Previous' })).toBeDisabled()
  expect(pagination.getByRole('button', { name: 'Next' })).toBeEnabled()

  await userEvent.click(pagination.getByRole('button', { name: 'Next' }))

  expect(await screen.findByText('Showing 21–25 of 25 events')).toBeInTheDocument()
  expect(pagination.getByRole('button', { name: 'Previous' })).toBeEnabled()
  expect(pagination.getByRole('button', { name: 'Next' })).toBeDisabled()
})

test('a new search goes back to the first page', async () => {
  vi.mocked(listEvents).mockImplementation(async ({ offset }) => pageOf(manyEvents(offset + 1, 20), 45, offset))
  vi.mocked(searchEvents).mockImplementation(async (_, { offset }) => pageOf(manyEvents(offset + 1, 20), 45, offset))
  renderAppAt('/', { user: ASHA })
  await screen.findByText('Showing 1–20 of 45 events')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await screen.findByText('Showing 21–40 of 45 events')

  await userEvent.type(screen.getByLabelText('Name'), 'event{Enter}')

  expect(searchEvents).toHaveBeenCalledWith({ name: 'event' }, { sort: 'starts_at', offset: 0 })
  expect(await screen.findByText('Showing 1–20 of 45 events')).toBeInTheDocument()
})

test('choosing a sort order sends it at once and goes back to the first page', async () => {
  vi.mocked(listEvents).mockImplementation(async ({ offset }) => pageOf(manyEvents(offset + 1, 20), 45, offset))
  renderAppAt('/', { user: ASHA })
  await screen.findByText('Showing 1–20 of 45 events')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await screen.findByText('Showing 21–40 of 45 events')

  await userEvent.selectOptions(screen.getByLabelText('Sort'), 'Price: low to high')

  expect(listEvents).toHaveBeenLastCalledWith({ sort: 'price', offset: 0 })
  expect(await screen.findByText('Showing 1–20 of 45 events')).toBeInTheDocument()
})

test('Next keeps the filters and the sort order', async () => {
  vi.mocked(listEvents).mockImplementation(async ({ offset }) => pageOf(manyEvents(offset + 1, 20), 45, offset))
  vi.mocked(searchEvents).mockImplementation(async (_, { offset }) => pageOf(manyEvents(offset + 1, 20), 45, offset))
  renderAppAt('/', { user: ASHA })
  await screen.findByText('Showing 1–20 of 45 events')
  await userEvent.type(screen.getByLabelText('Name'), 'event{Enter}')
  await userEvent.selectOptions(screen.getByLabelText('Sort'), 'Price: high to low')

  await userEvent.click(screen.getByRole('button', { name: 'Next' }))

  expect(await screen.findByText('Showing 21–40 of 45 events')).toBeInTheDocument()
  expect(searchEvents).toHaveBeenLastCalledWith({ name: 'event' }, { sort: '-price', offset: 20 })
})

test('a page past the end, after events went away, loads the last page that has events', async () => {
  // 45 events while Asha reads page 2; five are deleted before she presses Next.
  let total = 45
  vi.mocked(listEvents).mockImplementation(async ({ offset }) => {
    if (offset === 40) total = 40
    return pageOf(manyEvents(offset + 1, Math.max(0, Math.min(20, total - offset))), total, offset)
  })
  renderAppAt('/', { user: ASHA })
  await screen.findByText('Showing 1–20 of 45 events')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await screen.findByText('Showing 21–40 of 45 events')

  await userEvent.click(screen.getByRole('button', { name: 'Next' }))

  // Offset 40 came back empty with 40 in total, so the app asks for the last page, at 20.
  expect(await screen.findByText('Showing 21–40 of 40 events')).toBeInTheDocument()
  expect(listEvents).toHaveBeenLastCalledWith({ sort: 'starts_at', offset: 20 })
})

test('an older answer that comes after a newer one is ignored: the newer one stays on screen', async () => {
  let answerRock!: (page: Page<TicketEvent>) => void
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  vi.mocked(searchEvents).mockReturnValueOnce(new Promise((resolve) => (answerRock = resolve)))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Tech Talk 2027' })

  // A slow search, then Clear filters, whose list answers at once.
  await userEvent.type(screen.getByLabelText('Name'), 'rock{Enter}')
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  await waitFor(() => expect(screen.getByRole('list', { name: 'Events' })).not.toHaveAttribute('aria-busy'))

  await act(async () => answerRock(pageOf([ROCK_NIGHT])))

  expect(screen.getByRole('article', { name: 'Tech Talk 2027' })).toBeInTheDocument()
  expect(screen.getByText('Showing 1–2 of 2 events')).toBeInTheDocument()
})

test('a load error goes away when a later load succeeds, such as a new search', async () => {
  vi.mocked(listEvents).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Boom.'))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('alert')

  await userEvent.type(screen.getByLabelText('Name'), 'rock{Enter}')

  expect(await screen.findByRole('article', { name: 'Rock Night' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('on phones, a message on a field inside the closed Filters panel opens the panel', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })
  const filters = screen.getByRole('button', { name: 'Filters' })
  // Opened to type, then closed again before searching.
  await userEvent.click(filters)
  await userEvent.type(screen.getByLabelText('Min price'), 'abc')
  await userEvent.click(filters)
  expect(filters).toHaveAttribute('aria-expanded', 'false')

  await userEvent.click(screen.getByRole('button', { name: 'Search' }))

  expect(filters).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByLabelText('Min price')).toHaveAccessibleDescription(/Enter a price/)
})

test('when the pressed Previous or Next becomes disabled, focus moves to the result line', async () => {
  vi.mocked(listEvents).mockImplementation(async ({ offset }) =>
    pageOf(manyEvents(offset + 1, Math.min(20, 25 - offset)), 25, offset),
  )
  renderAppAt('/', { user: ASHA })
  await screen.findByText('Showing 1–20 of 25 events')

  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByText('Showing 21–25 of 25 events')).toHaveFocus()

  await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
  expect(await screen.findByText('Showing 1–20 of 25 events')).toHaveFocus()
})

test('"No events match your search." has a Clear filters that empties the fields and shows all upcoming events', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  vi.mocked(searchEvents).mockResolvedValue(pageOf([]))
  renderAppAt('/', { user: ASHA })
  await screen.findByRole('article', { name: 'Rock Night' })
  await userEvent.type(screen.getByLabelText('Name'), 'zzz{Enter}')
  const empty = (await screen.findByText('No events match your search.')).parentElement!

  await userEvent.click(within(empty).getByRole('button', { name: 'Clear filters' }))

  expect(await screen.findByRole('article', { name: 'Tech Talk 2027' })).toBeInTheDocument()
  expect(screen.getByLabelText('Name')).toHaveValue('')
  expect(listEvents).toHaveBeenLastCalledWith({ sort: 'starts_at', offset: 0 })
})

test('a page that fails while drawing shows a reload message, and the header stays', async () => {
  // React reports the caught error on the console; it is expected here.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  // A start that is not a date: Intl refuses to format it, so the card throws.
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, starts_at: 'not a date' }]))
  renderAppAt('/', { user: ASHA })

  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Reload the page.')
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
})
