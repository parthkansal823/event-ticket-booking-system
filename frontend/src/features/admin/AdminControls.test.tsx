import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../api/errors'
import { addSeats, createEvent, deleteEvent, listEvents, updateEvent } from '../../api/events'
import { ADMIN, ASHA, pageOf, ROCK_NIGHT, TECH_TALK } from '../../test/fixtures'
import { fixDate } from '../../test/clock'
import { renderAppAt } from '../../test/renderWithProviders'
import { typeText } from '../../test/typing'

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

  await typeText(form.getByLabelText('Code'), 'X'.repeat(51))
  await typeText(form.getByLabelText('Name'), 'Jazz Night')
  await typeText(form.getByLabelText('Venue'), 'Blue Room')
  await userEvent.selectOptions(form.getByLabelText('Category'), 'Concert')
  // TEST_NOW is 3:30 pm on 1 December in Kolkata, so 3:00 pm that day has passed.
  await typeText(form.getByLabelText('Starts at (India Standard Time)'), '2026-12-01T15:00')
  await typeText(form.getByLabelText('Price'), '12.345')
  await typeText(form.getByLabelText('Seats available'), '100001')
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

test('a valid add form creates the event, closes, says "Event added." and reloads the page', async () => {
  vi.mocked(createEvent).mockResolvedValue({ ...TECH_TALK, id: 9, code: 'JAZZ-01', name: 'Jazz Night' })
  const form = await openAddForm()
  vi.mocked(listEvents).mockClear()

  await typeText(form.getByLabelText('Code'), ' jazz-01 ')
  await typeText(form.getByLabelText('Name'), '  Jazz Night ')
  await typeText(form.getByLabelText('Venue'), 'Blue Room')
  await userEvent.selectOptions(form.getByLabelText('Category'), 'Concert')
  await typeText(form.getByLabelText('Starts at (India Standard Time)'), '2027-02-01T19:00')
  await typeText(form.getByLabelText('Price'), '799.50')
  await typeText(form.getByLabelText('Seats available'), '120')
  await userEvent.click(form.getByRole('button', { name: 'Add event' }))

  // Trimmed, the start in UTC with its zone, the seats a number (api.md POST /events).
  expect(createEvent).toHaveBeenCalledWith({
    code: 'jazz-01',
    name: 'Jazz Night',
    venue: 'Blue Room',
    category: 'concert',
    starts_at: '2027-02-01T13:30:00.000Z',
    price: '799.50',
    seats_available: 120,
  })
  expect(await screen.findByRole('status')).toHaveTextContent('Event added.')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(listEvents).toHaveBeenCalledTimes(1)
})

// Fills the add form with a valid Jazz Night.
async function fillAddForm(form: ReturnType<typeof within>) {
  await typeText(form.getByLabelText('Code'), 'ROCK-01')
  await typeText(form.getByLabelText('Name'), 'Jazz Night')
  await typeText(form.getByLabelText('Venue'), 'Blue Room')
  await userEvent.selectOptions(form.getByLabelText('Category'), 'Concert')
  await typeText(form.getByLabelText('Starts at (India Standard Time)'), '2027-02-01T19:00')
  await typeText(form.getByLabelText('Price'), '799.50')
  await typeText(form.getByLabelText('Seats available'), '120')
}

test('a code that is taken shows next to Code, which gets focus, and the form stays open', async () => {
  vi.mocked(createEvent).mockRejectedValue(new ApiError(409, 'EVENT_CODE_TAKEN', 'Another event uses this code.'))
  const form = await openAddForm()
  await fillAddForm(form)

  await userEvent.click(form.getByRole('button', { name: 'Add event' }))

  await waitFor(() => expect(form.getByLabelText('Code')).toHaveFocus())
  expect(form.getByLabelText('Code')).toHaveAccessibleDescription(/Another event already uses this code\./)
  expect(screen.getByRole('dialog', { name: 'Add event' })).toBeInTheDocument()
})

test("the edit form opens with the event's details and has no seats field", async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })

  await userEvent.click(screen.getByRole('button', { name: 'Edit Rock Night' }))

  const form = within(screen.getByRole('dialog', { name: 'Edit event' }))
  expect(form.getByLabelText('Code')).toHaveValue('ROCK-01')
  expect(form.getByLabelText('Name')).toHaveValue('Rock Night')
  expect(form.getByLabelText('Venue')).toHaveValue('City Arena')
  expect(form.getByLabelText('Category')).toHaveValue('concert')
  // 13:30 UTC is 7:00 pm in Kolkata.
  expect(form.getByLabelText('Starts at (India Standard Time)')).toHaveValue('2027-01-15T19:00')
  expect(form.getByLabelText('Price')).toHaveValue('4500.00')
  expect(form.queryByLabelText('Seats available')).not.toBeInTheDocument()
  expect(form.getByText('Seats change only through bookings and Add seats.')).toBeInTheDocument()
})

test.each([
  { name: 'Rock Night', code: 'ROCK-NIGHT' },
  { name: '  Rock & Roll: Live!  ', code: 'ROCK-ROLL-LIVE' },
  { name: 'Diwali Mela 2026', code: 'DIWALI-MELA-2026' },
  { name: 'a'.repeat(60), code: 'A'.repeat(50) },
  // Cut at 50 would end in "-", which is dropped.
  { name: `${'a'.repeat(49)} b`, code: 'A'.repeat(49) },
  // No A-Z or 0-9 at all: Code stays empty for the admin to fill.
  { name: 'दिवाली मेला', code: '' },
])('the add form fills Code from the name "$name" as "$code"', async ({ name, code }) => {
  const form = await openAddForm()

  await typeText(form.getByLabelText('Name'), name)

  expect(form.getByLabelText('Code')).toHaveValue(code)
})

test('once the admin has changed the suggested code, a new name does not overwrite it', async () => {
  const form = await openAddForm()
  await typeText(form.getByLabelText('Name'), 'Rock Night')
  await typeText(form.getByLabelText('Code'), '-2')

  await typeText(form.getByLabelText('Name'), ' Live')

  expect(form.getByLabelText('Code')).toHaveValue('ROCK-NIGHT-2')
})

test('saving an edit sends the details without seats, says "Event updated." and reloads the page', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  vi.mocked(updateEvent).mockResolvedValue({ ...ROCK_NIGHT, name: 'Rock Night Live' })
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })
  await userEvent.click(screen.getByRole('button', { name: 'Edit Rock Night' }))
  const form = within(screen.getByRole('dialog', { name: 'Edit event' }))
  vi.mocked(listEvents).mockClear()

  await typeText(form.getByLabelText('Name'), ' Live')
  await userEvent.click(form.getByRole('button', { name: 'Save changes' }))

  // The six fields and no seats (api.md PUT /events/{id}); the code is the event's own.
  expect(updateEvent).toHaveBeenCalledWith(7, {
    code: 'ROCK-01',
    name: 'Rock Night Live',
    venue: 'City Arena',
    category: 'concert',
    starts_at: '2027-01-15T13:30:00.000Z',
    price: '4500.00',
  })
  expect(await screen.findByRole('status')).toHaveTextContent('Event updated.')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(listEvents).toHaveBeenCalledTimes(1)
})

test('Edit, Add seats and Delete are disabled on a started event, and say why', async () => {
  // An hour before TEST_NOW: the list had it as upcoming, but it has started since.
  const started = { ...ROCK_NIGHT, starts_at: '2026-12-01T09:00:00Z' }
  vi.mocked(listEvents).mockResolvedValue(pageOf([started, TECH_TALK]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })

  // The badge, and the Book button that says it too.
  expect(cardOf('Rock Night').getAllByText('Started')).toHaveLength(2)
  for (const name of ['Edit Rock Night', 'Add seats to Rock Night', 'Delete Rock Night']) {
    const button = cardOf('Rock Night').getByRole('button', { name })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('Started')
  }
  expect(cardOf('Tech Talk 2027').getByRole('button', { name: 'Edit Tech Talk 2027' })).toBeEnabled()
  expect(cardOf('Tech Talk 2027').queryByText('Started')).not.toBeInTheDocument()
})

test('Delete asks first, with Keep event focused; keeping it sends nothing', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })

  await userEvent.click(screen.getByRole('button', { name: 'Delete Rock Night' }))

  const dialog = screen.getByRole('dialog', { name: 'Delete event' })
  expect(dialog).toHaveTextContent('Delete Rock Night (ROCK-01)? This cannot be undone.')
  expect(within(dialog).getByRole('button', { name: 'Keep event' })).toHaveFocus()
  expect(within(dialog).getByRole('button', { name: 'Delete event' })).toBeInTheDocument()

  await userEvent.click(within(dialog).getByRole('button', { name: 'Keep event' }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(deleteEvent).not.toHaveBeenCalled()
})

// Opens the delete dialog for Rock Night, as Ravi.
async function openDeleteDialog() {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT, TECH_TALK]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })
  await userEvent.click(screen.getByRole('button', { name: 'Delete Rock Night' }))
  return within(screen.getByRole('dialog', { name: 'Delete event' }))
}

test('while an event is being deleted, Keep event and Escape do nothing', async () => {
  // A delete that never answers, so the dialog stays busy.
  vi.mocked(deleteEvent).mockReturnValue(new Promise<never>(() => {}))
  const dialog = await openDeleteDialog()

  await userEvent.click(dialog.getByRole('button', { name: 'Delete event' }))
  await userEvent.keyboard('{Escape}')
  await userEvent.click(dialog.getByRole('button', { name: 'Keep event' }))

  // The delete may still succeed, so the question stays until it answers.
  expect(screen.getByRole('dialog', { name: 'Delete event' })).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Keep event' })).toHaveAttribute('aria-disabled', 'true')
})

test('Delete event deletes it, says "Event deleted." and reloads the page', async () => {
  vi.mocked(deleteEvent).mockResolvedValue(undefined)
  const dialog = await openDeleteDialog()
  vi.mocked(listEvents).mockClear()
  vi.mocked(listEvents).mockResolvedValue(pageOf([TECH_TALK]))

  await userEvent.click(dialog.getByRole('button', { name: 'Delete event' }))

  expect(deleteEvent).toHaveBeenCalledWith(7)
  expect(await screen.findByRole('status')).toHaveTextContent('Event deleted.')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('article', { name: 'Rock Night' })).not.toBeInTheDocument())
  expect(listEvents).toHaveBeenCalledTimes(1)
})

test('an event with bookings cannot be deleted: the dialog says why and stays open', async () => {
  vi.mocked(deleteEvent).mockRejectedValue(
    new ApiError(409, 'EVENT_HAS_BOOKINGS', 'This event has bookings and cannot be deleted.'),
  )
  const dialog = await openDeleteDialog()

  await userEvent.click(dialog.getByRole('button', { name: 'Delete event' }))

  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'This event has bookings, so it cannot be deleted. Bookings are kept, even cancelled ones.',
  )
  expect(screen.getByRole('dialog', { name: 'Delete event' })).toBeInTheDocument()
  expect(screen.getByRole('article', { name: 'Rock Night' })).toBeInTheDocument()
})

test('Add seats puts the new seats on the card at once, with no reload', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  vi.mocked(addSeats).mockResolvedValue({ ...ROCK_NIGHT, seats_available: 170 })
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })
  expect(cardOf('Rock Night').getByText('120 seats left')).toBeInTheDocument()
  vi.mocked(listEvents).mockClear()

  await userEvent.click(screen.getByRole('button', { name: 'Add seats to Rock Night' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Add seats' }))
  expect(dialog.getByText('Currently 120 seats left.')).toBeInTheDocument()
  await typeText(dialog.getByLabelText('Seats to add'), '50')
  await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }))

  expect(addSeats).toHaveBeenCalledWith(7, 50)
  expect(await cardOf('Rock Night').findByText('170 seats left')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(listEvents).not.toHaveBeenCalled()
})

test('Add seats does not allow a total over 1,00,000: a message on the field, and nothing sent', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, seats_available: 99990 }]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })
  await userEvent.click(screen.getByRole('button', { name: 'Add seats to Rock Night' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Add seats' }))

  await typeText(dialog.getByLabelText('Seats to add'), '11')
  await userEvent.click(dialog.getByRole('button', { name: 'Add seats' }))

  expect(dialog.getByLabelText('Seats to add')).toHaveAccessibleDescription(
    'An event can have at most 1,00,000 seats, including booked ones.',
  )
  expect(addSeats).not.toHaveBeenCalled()
})

// Each admin dialog, opened and ready to send, with the call it makes and its busy text.
const DIALOGS = [
  {
    id: 'Add event',
    call: createEvent,
    open: async () => {
      const form = await openAddForm()
      await fillAddForm(form)
      return form.getByRole('button', { name: 'Add event' })
    },
    busy: 'Adding…',
  },
  {
    id: 'Edit event',
    call: updateEvent,
    open: async () => {
      vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
      renderAppAt('/', { user: ADMIN })
      await userEvent.click(await screen.findByRole('button', { name: 'Edit Rock Night' }))
      return within(screen.getByRole('dialog', { name: 'Edit event' })).getByRole('button', { name: 'Save changes' })
    },
    busy: 'Saving…',
  },
  {
    id: 'Delete event',
    call: deleteEvent,
    open: async () => (await openDeleteDialog()).getByRole('button', { name: 'Delete event' }),
    busy: 'Deleting…',
  },
  {
    id: 'Add seats',
    call: addSeats,
    open: async () => {
      vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
      renderAppAt('/', { user: ADMIN })
      await userEvent.click(await screen.findByRole('button', { name: 'Add seats to Rock Night' }))
      const dialog = within(screen.getByRole('dialog', { name: 'Add seats' }))
      await typeText(dialog.getByLabelText('Seats to add'), '5')
      return dialog.getByRole('button', { name: 'Add seats' })
    },
    busy: 'Adding…',
  },
]

test.each(DIALOGS)(
  '$id: while its request runs, the button keeps focus, is aria-disabled and says "$busy"; a second click sends nothing',
  async ({ call, open, busy }) => {
    // A request that never answers, so the dialog stays busy.
    vi.mocked(call).mockReturnValue(new Promise<never>(() => {}))
    const button = await open()

    await userEvent.click(button)
    await userEvent.click(button)

    expect(button).toHaveTextContent(busy)
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveFocus()
    expect(call).toHaveBeenCalledTimes(1)
  },
)

test.each(DIALOGS)(
  '$id: a 403 shows "You no longer have permission for this action." in the dialog, which stays open',
  async ({ call, open }) => {
    vi.mocked(call).mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'Admins only.'))
    const button = await open()

    await userEvent.click(button)

    const dialog = within(screen.getByRole('dialog'))
    expect(await dialog.findByRole('alert')).toHaveTextContent('You no longer have permission for this action.')
    expect(button).not.toHaveAttribute('aria-disabled')
  },
)

const STARTED_MESSAGES = {
  'Edit event': 'This event has started, so it can no longer be changed.',
  'Delete event': 'This event has started, so it can no longer be deleted.',
  'Add seats': 'This event has started, so seats can no longer be added.',
} as Record<string, string>

test.each(DIALOGS.filter(({ id }) => id in STARTED_MESSAGES))(
  "$id: an event that started meanwhile (409 EVENT_STARTED) gets the dialog's own message",
  async ({ id, call, open }) => {
    vi.mocked(call).mockRejectedValue(new ApiError(409, 'EVENT_STARTED', 'This event has already started.'))
    const button = await open()

    await userEvent.click(button)

    const dialog = within(screen.getByRole('dialog'))
    expect(await dialog.findByRole('alert')).toHaveTextContent(STARTED_MESSAGES[id])
  },
)

const GONE_MESSAGES = {
  'Edit event': 'This event no longer exists.',
  'Delete event': 'This event was already deleted.',
} as Record<string, string>

test.each(DIALOGS.filter(({ id }) => id in GONE_MESSAGES))(
  '$id: an event that is gone (404) is said on the page, the dialog closes, and the page reloads',
  async ({ id, call, open }) => {
    vi.mocked(call).mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Event not found.'))
    const button = await open()
    vi.mocked(listEvents).mockClear()

    await userEvent.click(button)

    expect(await screen.findByRole('alert')).toHaveTextContent(GONE_MESSAGES[id])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(listEvents).toHaveBeenCalledTimes(1)
  },
)

test('the Add seats dialog shows the new total as the number changes', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([ROCK_NIGHT]))
  renderAppAt('/', { user: ADMIN })
  await userEvent.click(await screen.findByRole('button', { name: 'Add seats to Rock Night' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Add seats' }))

  await typeText(dialog.getByLabelText('Seats to add'), '50')
  expect(dialog.getByText('New total: 170 seats.')).toBeInTheDocument()

  await typeText(dialog.getByLabelText('Seats to add'), '0')
  expect(dialog.getByText('New total: 620 seats.')).toBeInTheDocument()
})

test('Add seats is disabled on an event that already has 1,00,000 seats, and says why', async () => {
  vi.mocked(listEvents).mockResolvedValue(pageOf([{ ...ROCK_NIGHT, seats_available: 100000 }]))
  renderAppAt('/', { user: ADMIN })
  await screen.findByRole('article', { name: 'Rock Night' })

  const button = cardOf('Rock Night').getByRole('button', { name: 'Add seats to Rock Night' })
  expect(button).toBeDisabled()
  expect(button).toHaveAccessibleDescription('1,00,000 seats left')
  expect(cardOf('Rock Night').getByRole('button', { name: 'Edit Rock Night' })).toBeEnabled()
})
