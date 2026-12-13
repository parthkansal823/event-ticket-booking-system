import { useEffect, useRef, useState, type FormEvent } from 'react'
import { bookEvent } from '../../api/bookings'
import { ApiError } from '../../api/errors'
import type { Booking, TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { ErrorAlert } from '../../components/ErrorAlert'
import { ErrorIcon } from '../../components/ErrorIcon'
import { formatDateTime, hasStarted } from '../../lib/dates'
import { TICKETS_MAX } from '../../lib/limits'
import { formatMoney, multiplyMoney } from '../../lib/money'
import { formatCount } from '../../lib/numbers'
import { validateTickets } from '../../lib/validation'

interface Props {
  event: TicketEvent
  // The page's clock (decision 65), so Confirm turns Started while the dialog is open.
  now: Date
  onClose: () => void
  // Called with the booking once the server has made it.
  onBooked: (booking: Booking) => void
  // Called when the seats on the page are out of date, so it loads again behind the dialog.
  onStale: () => void
}

// This dialog's own words for these codes (frontend-design.md 4.4); other codes use errorMessages.
const BOOK_MESSAGES = {
  EVENT_STARTED: 'This event has already started, so it can no longer be booked.',
  NOT_FOUND: 'This event no longer exists.',
}

// The step buttons beside the Tickets field: 44 px squares (frontend-design.md 7, Booking dialog look).
const STEP = 'min-w-11 px-0 text-lg'

// frontend-design.md 4.4: book tickets for one event, in a dialog on the dashboard.
export function BookingDialog({ event, now, onClose, onBooked, onStale }: Props) {
  // Text, so a half-typed number stays as typed; it starts at 1.
  const [tickets, setTickets] = useState('1')
  const count = /^\d+$/.test(tickets) ? Number(tickets) : 0
  const ticketsRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  // The server's answer when booking failed, in an alert in the dialog (frontend-design.md 4.4).
  const [serverError, setServerError] = useState<ApiError | null>(null)
  // The booking is running: both buttons wait and Escape does nothing (NFR-UX-05).
  const [busy, setBusy] = useState(false)
  // While busy, closing is not allowed: the booking may still be made.
  const close = busy ? () => undefined : onClose
  // The event has started, by the page's clock or by the server's answer: booking it can never work
  // now, so Confirm says Started and waits for good (frontend-design.md 4.3, 4.4).
  const started = hasStarted(event.starts_at, now) || serverError?.code === 'EVENT_STARTED'
  const waiting = busy || started
  // No more than the seats left, and never past the API's own cap (FR-BOOK-02, FR-BOOK-03).
  const most = Math.min(event.seats_available, TICKETS_MAX)

  // Focus starts in Tickets (frontend-design.md 7). Not autoFocus: React runs it before Dialog's
  // showModal(), when the field cannot take focus yet; a parent's effect runs after Dialog's.
  useEffect(() => {
    ticketsRef.current?.focus()
  }, [])

  // A step button that becomes disabled would drop focus to the page, so at 1 or at the most
  // focus moves to Tickets, which the buttons change (F-305). A new number clears the message, as
  // typing does (F-330).
  function step(next: number) {
    setTickets(String(next))
    setError(undefined)
    if (next <= 1 || next >= most) ticketsRef.current?.focus()
  }

  async function submit(submitted: FormEvent<HTMLFormElement>) {
    submitted.preventDefault()
    // The button stays focusable while busy, so a second press reaches here and stops (F-247).
    if (waiting) return
    const found = validateTickets(tickets, event.seats_available)
    setError(found)
    if (found) {
      ticketsRef.current?.focus()
      return
    }
    setServerError(null)
    setBusy(true)
    try {
      // A JSON number, never a string (api.md).
      onBooked(await bookEvent(event.id, count))
    } catch (failure) {
      setBusy(false)
      if (!(failure instanceof ApiError)) throw failure
      setServerError(failure)
      // Someone else booked first, or the event was deleted: the page is old (frontend-design.md 4.4).
      if (failure.code === 'NOT_ENOUGH_SEATS' || failure.code === 'NOT_FOUND') onStale()
    }
  }

  return (
    <Dialog title="Book tickets" onClose={close}>
      <div className="mt-2 space-y-1 text-sm text-slate-600">
        <p className="text-base font-medium text-slate-900">{event.name}</p>
        <p>
          <time dateTime={event.starts_at}>{formatDateTime(event.starts_at, navigator.language)}</time>
        </p>
        <p>{event.venue}</p>
      </div>
      <form onSubmit={submit} className="mt-4 space-y-4 border-t border-slate-200 pt-4">
        <div className="space-y-1">
          <label htmlFor="booking-tickets" className="block text-sm font-medium text-slate-900">
            Tickets
          </label>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              type="button"
              aria-label="Fewer tickets"
              className={STEP}
              disabled={count <= 1}
              onClick={() => step(Math.max(1, count - 1))}
            >
              −
            </Button>
            {/* Enter books. */}
            <input
              id="booking-tickets"
              ref={ticketsRef}
              inputMode="numeric"
              value={tickets}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'booking-tickets-error' : undefined}
              onChange={(change) => {
                setTickets(change.target.value)
                setError(undefined)
              }}
              className="block min-h-11 w-24 rounded-lg border border-slate-500 bg-white px-3 py-2 text-center text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-ring"
            />
            <Button
              variant="secondary"
              type="button"
              aria-label="More tickets"
              className={STEP}
              disabled={count >= most}
              onClick={() => step(count + 1)}
            >
              +
            </Button>
          </div>
          <p className="text-sm text-slate-600">
            {formatCount(event.seats_available)} {event.seats_available === 1 ? 'seat' : 'seats'} left
          </p>
          {error && (
            <p id="booking-tickets-error" className="flex gap-1 text-sm text-red-700">
              <ErrorIcon />
              {error}
            </p>
          )}
        </div>
        {count >= 1 && (
          // Worked out in whole cents with BigInt, never floats (NFR-DATA-04). "Estimated", because
          // the server sets the real total when it books (FR-BOOK-06).
          <div className="space-y-1">
            <p className="text-sm text-slate-600">
              {formatMoney(event.price)} × {count}
            </p>
            <p className="flex items-baseline justify-between gap-3">
              <span className="font-medium">Estimated total</span>
              <span className="text-xl font-semibold tabular-nums">
                {formatMoney(multiplyMoney(event.price, count))}
              </span>
            </p>
          </div>
        )}
        {serverError && <ErrorAlert error={serverError} messages={BOOK_MESSAGES} />}
        <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row-reverse sm:justify-start">
          <Button type="submit" aria-disabled={waiting || undefined}>
            {busy ? 'Booking…' : started ? 'Started' : 'Confirm booking'}
          </Button>
          <Button variant="secondary" type="button" aria-disabled={busy || undefined} onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
