import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/errors'
import { errorLines } from '../../api/errorMessages'
import { createEvent, updateEvent } from '../../api/events'
import type { Category, EventChanges, TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorAlert } from '../../components/ErrorAlert'
import { ErrorIcon } from '../../components/ErrorIcon'
import { Select } from '../../components/Select'
import { TextField } from '../../components/TextField'
import { hasStarted, isoToLocalInput, localInputToIso } from '../../lib/dates'
import {
  validateEventCode,
  validateEventName,
  validateEventPrice,
  validateEventSeats,
  validateVenue,
} from '../../lib/validation'
import { EVENT_CODE_MAX } from '../../lib/limits'
import { CATEGORY_LABELS } from '../events/categories'

interface Fields {
  code: string
  name: string
  venue: string
  category: Category | ''
  startsAt: string
  price: string
  seats: string
}

type Errors = Partial<Record<keyof Fields, string>>

const EMPTY: Fields = { code: '', name: '', venue: '', category: '', startsAt: '', price: '', seats: '' }

// An event's details as the form shows them; seats are not in the Edit form (FR-EVT-10).
function fieldsOf(event: TicketEvent): Fields {
  const { code, name, venue, category, starts_at, price } = event
  return { code, name, venue, category, startsAt: isoToLocalInput(starts_at), price, seats: '' }
}

// A code suggested from the name, such as "ROCK-NIGHT" from "Rock Night" (F-249): capitals, each
// run of anything but A-Z and 0-9 as one "-", none at either end, at most 50. Only a suggestion: the
// server still refuses a code that is taken.
function codeFromName(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, EVENT_CODE_MAX)
    .replace(/-+$/, '')
}

// Edit's own words for its errors (frontend-design.md 4.6); any other code gets the usual text.
const EDIT_MESSAGES = {
  EVENT_STARTED: 'This event has started, so it can no longer be changed.',
}

// In form order, so focus goes to the first field with a message (NFR-UX-04).
const ORDER: (keyof Fields)[] = ['code', 'name', 'venue', 'category', 'startsAt', 'price', 'seats']

// The user's own zone by its everyday name, such as "India Standard Time", for the Starts at label
// (frontend-design.md 4.6). Not the IANA id: browsers and Node still call Kolkata "Asia/Calcutta" (F-244).
function timeZoneName(now: Date): string {
  const parts = new Intl.DateTimeFormat(navigator.language, { timeZoneName: 'long' }).formatToParts(now)
  return parts.find((part) => part.type === 'timeZoneName')?.value ?? 'local time'
}

// The API's limits (api.md), checked before sending. The browser's required check runs first.
// The Edit form has no seats, so they are checked only for a new event.
function check(fields: Fields, now: Date, withSeats: boolean): Errors {
  let startsAt: string | undefined
  if (fields.startsAt === '') startsAt = 'Choose when the event starts.'
  else if (hasStarted(localInputToIso(fields.startsAt), now)) startsAt = 'Choose a start time in the future.'
  return {
    code: validateEventCode(fields.code),
    name: validateEventName(fields.name),
    venue: validateVenue(fields.venue),
    category: fields.category === '' ? 'Choose a category.' : undefined,
    startsAt,
    price: validateEventPrice(fields.price),
    seats: withSeats ? validateEventSeats(fields.seats) : undefined,
  }
}

// frontend-design.md 4.6: the Add and Edit event form, in a dialog on the dashboard.
interface Props {
  // The event to edit; none means a new one.
  event?: TicketEvent
  onClose: () => void
  // Called with the toast's text once the server has saved the event.
  onSaved: (message: string) => void
  // Called with the page's message when the event being edited is gone (404).
  onGone: (message: string) => void
}

export function EventFormDialog({ event, onClose, onSaved, onGone }: Props) {
  const [fields, setFields] = useState<Fields>(() => (event ? fieldsOf(event) : EMPTY))
  const [errors, setErrors] = useState<Errors>({})
  // Once the admin types in Code, it is theirs: a new name no longer changes it (F-249).
  const [codeTyped, setCodeTyped] = useState(false)
  // The request is running (NFR-UX-05).
  const [busy, setBusy] = useState(false)
  // Any other failure, in an alert at the top of the form, such as 403 or 422 (frontend-design.md 4.6).
  const [serverError, setServerError] = useState<ApiError | null>(null)
  // Read once, when the dialog opens.
  const [zoneName] = useState(() => timeZoneName(new Date()))

  // A field's message goes once it changes; nothing is checked while typing, only on submit.
  function change(field: keyof Fields, value: string) {
    setFields((current) => ({
      ...current,
      [field]: value,
      // A new event's code follows its name (F-249).
      ...(field === 'name' && !event && !codeTyped ? { code: codeFromName(value) } : {}),
    }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    if (field === 'code') setCodeTyped(true)
  }

  async function submit(submitted: FormEvent<HTMLFormElement>) {
    submitted.preventDefault()
    // The button stays focusable while busy, so a second press reaches here and stops (F-247).
    if (busy) return
    const found = check(fields, new Date(), !event)
    setErrors(found)
    const firstWrong = ORDER.find((field) => found[field])
    if (firstWrong) {
      document.getElementById(`event-${firstWrong}`)?.focus()
      return
    }
    // Exactly the API's fields: it refuses any other with 422. Text is trimmed as the API checks
    // it; the code is sent as typed, since the server saves it in capitals.
    const changes: EventChanges = {
      code: fields.code.trim(),
      name: fields.name.trim(),
      venue: fields.venue.trim(),
      category: fields.category as Category,
      starts_at: localInputToIso(fields.startsAt),
      price: fields.price,
    }
    setBusy(true)
    // The last answer's alert is about the last send, not this one.
    setServerError(null)
    try {
      // An edit never sends seats (FR-EVT-10); a new event adds them.
      if (event) await updateEvent(event.id, changes)
      else await createEvent({ ...changes, seats_available: Number(fields.seats) })
    } catch (error) {
      setBusy(false)
      if (!(error instanceof ApiError)) throw error
      // Deleted by another admin meanwhile: nothing here to fix, so the page says so (frontend-design.md 4.6).
      if (event && error.code === 'NOT_FOUND') {
        onGone('This event no longer exists.')
        return
      }
      // The field's own problem goes on the field, which gets focus to fix it (frontend-design.md 4.6).
      if (error.code === 'EVENT_CODE_TAKEN') {
        setErrors({ code: errorLines(error)[0] })
        document.getElementById('event-code')?.focus()
      } else {
        setServerError(error)
      }
      return
    }
    onSaved(event ? 'Event updated.' : 'Event added.')
  }

  return (
    <Dialog title={event ? 'Edit event' : 'Add event'} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {serverError && <ErrorAlert error={serverError} messages={event ? EDIT_MESSAGES : undefined} />}
        <p className="text-sm text-slate-600">All fields are required.</p>
        <TextField
          id="event-code"
          label="Code"
          required
          hint="Saved in capitals. Must be unique."
          error={errors.code}
          className="uppercase"
          value={fields.code}
          onChange={(event) => change('code', event.target.value)}
        />
        <TextField
          id="event-name"
          label="Name"
          required
          error={errors.name}
          value={fields.name}
          onChange={(event) => change('name', event.target.value)}
        />
        <TextField
          id="event-venue"
          label="Venue"
          required
          error={errors.venue}
          value={fields.venue}
          onChange={(event) => change('venue', event.target.value)}
        />
        <div className="space-y-1">
          <label htmlFor="event-category" className="block text-sm font-medium text-slate-900">
            Category
          </label>
          {/* No default, so the admin must choose (frontend-design.md 4.6). */}
          <Select
            id="event-category"
            required
            aria-invalid={errors.category ? true : undefined}
            aria-describedby={errors.category ? 'event-category-error' : undefined}
            value={fields.category}
            onChange={(event) => change('category', event.target.value)}
          >
            <option value="">Choose a category</option>
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          {errors.category && (
            <p id="event-category-error" className="flex gap-1 text-sm text-red-700">
              <ErrorIcon />
              {errors.category}
            </p>
          )}
        </div>
        <TextField
          id="event-startsAt"
          label={`Starts at (${zoneName})`}
          type="datetime-local"
          required
          error={errors.startsAt}
          value={fields.startsAt}
          onChange={(event) => change('startsAt', event.target.value)}
        />
        <TextField
          id="event-price"
          label="Price"
          inputMode="decimal"
          prefix="₹"
          required
          error={errors.price}
          value={fields.price}
          onChange={(event) => change('price', event.target.value)}
        />
        {event ? (
          // Seats are never edited here (FR-EVT-10, decision 10).
          <p className="text-sm text-slate-600">Seats change only through bookings and Add seats.</p>
        ) : (
          <TextField
            id="event-seats"
            label="Seats available"
            type="number"
            min={0}
            required
            error={errors.seats}
            value={fields.seats}
            onChange={(event) => change('seats', event.target.value)}
          />
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" aria-disabled={busy || undefined}>
            {busy ? (event ? 'Saving…' : 'Adding…') : event ? 'Save changes' : 'Add event'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
