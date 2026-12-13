import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/errors'
import { addSeats } from '../../api/events'
import type { TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorAlert } from '../../components/ErrorAlert'
import { TextField } from '../../components/TextField'
import { formatCount } from '../../lib/numbers'
import { validateSeatsToAdd } from '../../lib/validation'

interface Props {
  event: TicketEvent
  onClose: () => void
  // Called with the event as the server now has it, to put on its card.
  onAdded: (event: TicketEvent) => void
}

// Add seats' own words for its errors (frontend-design.md 4.6); any other code gets the usual text.
const ADD_SEATS_MESSAGES = {
  EVENT_STARTED: 'This event has started, so seats can no longer be added.',
}

// frontend-design.md 4.6, Add seats: a small dialog with the seats now and the number to add.
export function AddSeatsDialog({ event, onClose, onAdded }: Props) {
  const [seats, setSeats] = useState('')
  const [error, setError] = useState<string>()
  // The request is running (NFR-UX-05).
  const [busy, setBusy] = useState(false)
  // A failure from the server, in an alert at the top of the form, such as 403.
  const [serverError, setServerError] = useState<ApiError | null>(null)

  // The total once added, while the number is a whole one of at least 1 (frontend-design.md 4.6).
  const adding = /^\d+$/.test(seats) ? Number(seats) : 0
  const newTotal = adding >= 1 ? event.seats_available + adding : null

  async function submit(submitted: FormEvent<HTMLFormElement>) {
    submitted.preventDefault()
    // The button stays focusable while busy, so a second press reaches here and stops (F-247).
    if (busy) return
    // At least 1, and the total at most 100000 (FR-EVT-22). The server also counts booked tickets,
    // which the page cannot see, so it may still refuse (decision 121).
    const found = validateSeatsToAdd(seats, event.seats_available)
    setError(found)
    if (found) {
      document.getElementById('add-seats')?.focus()
      return
    }
    setBusy(true)
    setServerError(null)
    try {
      onAdded(await addSeats(event.id, Number(seats)))
    } catch (failure) {
      setBusy(false)
      if (!(failure instanceof ApiError)) throw failure
      setServerError(failure)
    }
  }

  return (
    <Dialog title="Add seats" onClose={onClose}>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {serverError && <ErrorAlert error={serverError} messages={ADD_SEATS_MESSAGES} />}
        <p>Currently {formatCount(event.seats_available)} seats left.</p>
        <TextField
          id="add-seats"
          label="Seats to add"
          type="number"
          min={1}
          required
          error={error}
          value={seats}
          onChange={(change) => {
            setSeats(change.target.value)
            setError(undefined)
          }}
        />
        {/* Read out as it changes, after the typing settles. */}
        <p aria-live="polite" className="text-sm text-slate-600">
          {newTotal !== null && `New total: ${formatCount(newTotal)} seats.`}
        </p>
        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" aria-disabled={busy || undefined}>
            {busy ? 'Adding…' : 'Add seats'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
