import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cancelBooking, myBookings } from '../../api/bookings'
import { ApiError } from '../../api/errors'
import type { Booking, Page } from '../../api/types'
import { Button } from '../../components/Button'
import { buttonClass } from '../../components/buttonClass'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EmptyState } from '../../components/EmptyState'
import { ErrorAlert } from '../../components/ErrorAlert'
import { Pagination } from '../../components/Pagination'
import { formatDateTime, hasStarted } from '../../lib/dates'
import { formatMoney } from '../../lib/money'
import { formatCount } from '../../lib/numbers'
import { usePageLoad } from '../../lib/usePageLoad'
import { useNow } from '../../lib/useNow'

// This page's own words for a cancel that failed (frontend-design.md 4.5).
const CANCEL_MESSAGES = {
  ALREADY_CANCELLED: 'This booking was already cancelled.',
  EVENT_STARTED: 'This event has started, so the booking can no longer be cancelled.',
  NOT_FOUND: 'This booking could not be found.',
}

// After these the row is out of date, so the list loads again.
const STALE_CODES = Object.keys(CANCEL_MESSAGES)

// frontend-design.md 4.5: the person's own bookings, newest first, as the API orders them.
export function MyBookingsPage() {
  const titleId = useId()
  // The dashboard's clock: Cancel goes when an event starts while the page is open (design 4.5).
  const now = useNow()
  // The booking whose Cancel was pressed, while the question is open (decision 61).
  const [confirming, setConfirming] = useState<Booking | null>(null)
  // The booking just cancelled: its heading takes focus, as its Cancel button is gone (design 4.5).
  const [cancelledId, setCancelledId] = useState<number | null>(null)
  // The cancel request is running (design 4.5: Cancel running).
  const [cancelling, setCancelling] = useState(false)

  // Why the last cancel failed, above the table (F-305). It takes focus, as the row's Cancel, where
  // focus would go back, may be gone after the reload.
  const [cancelError, setCancelError] = useState<ApiError | null>(null)
  const cancelErrorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (cancelError) cancelErrorRef.current?.focus()
  }, [cancelError])

  // A fresh try also clears an old cancel error, so only the new answer shows (F-305).
  function loadAgain() {
    setCancelError(null)
    tryAgain()
  }

  async function cancel(booking: Booking) {
    setCancelling(true)
    setCancelError(null)
    try {
      const changed = await cancelBooking(booking.id)
      // The answer replaces the row, so the page shows what the server saved.
      update((current) => ({
        ...current,
        items: current.items.map((each) => (each.id === changed.id ? changed : each)),
      }))
      setConfirming(null)
      setCancelledId(changed.id)
    } catch (failure) {
      if (!(failure instanceof ApiError)) throw failure
      setConfirming(null)
      setCancelError(failure)
      // The booking cannot be cancelled now, and the row is out of date (frontend-design.md 4.5).
      if (STALE_CODES.includes(failure.code)) tryAgain()
    } finally {
      setCancelling(false)
    }
  }

  // Where the shown page starts; Next and Previous change it (FR-UI-12).
  const [offset, setOffset] = useState(0)
  const { data: page, error: loadError, update, tryAgain } = usePageLoad(() => myBookings(offset), `bookings ${offset}`)
  const resultLineRef = useRef<HTMLParagraphElement>(null)
  // A disabled Previous or Next drops focus, so it goes to the result line (frontend-design.md 6).
  const focusResultLine = useCallback(() => resultLineRef.current?.focus(), [])

  return (
    <div className="space-y-6">
      <h1 id={titleId} className="text-2xl font-semibold md:text-3xl">
        My bookings
      </h1>
      {/* Only before the first answer; usePageLoad's loading is for a newer request. */}
      {!page && !loadError && (
        // Four grey rows in the bookings' shape; screen readers hear the hidden text instead
        // (frontend-design.md 4.5 and 7, Skeleton; F-255).
        <div aria-busy="true" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <span className="sr-only">Loading bookings</span>
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              aria-hidden="true"
              className="h-24 animate-pulse rounded bg-slate-100 motion-reduce:animate-none xl:h-16"
            />
          ))}
        </div>
      )}
      {loadError && (
        <ErrorAlert error={loadError}>
          <Button variant="secondary" type="button" onClick={loadAgain} className="mt-2">
            Try again
          </Button>
        </ErrorAlert>
      )}
      {cancelError && (
        <div ref={cancelErrorRef} tabIndex={-1}>
          <ErrorAlert error={cancelError} messages={CANCEL_MESSAGES} />
        </div>
      )}
      {page && page.items.length === 0 && (
        <EmptyState message="You have no bookings yet.">
          <Link to="/" className={buttonClass('secondary')}>
            Browse events
          </Link>
        </EmptyState>
      )}
      {page && page.items.length > 0 && (
        // Read out when it changes, such as after Next (frontend-design.md 6).
        <p ref={resultLineRef} tabIndex={-1} aria-live="polite" className="text-sm text-slate-600">
          {resultLine(page)}
        </p>
      )}
      {page && page.items.length > 0 && (
        // One table at every width: below 1280 px CSS shows each row as a card. The explicit roles
        // keep it a table for screen readers when the display changes (F-178, F-293).
        <table
          role="table"
          aria-labelledby={titleId}
          className="block w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-left xl:table xl:table-fixed"
        >
          <thead className="hidden bg-brand-soft xl:table-header-group">
            <tr role="row">
              <ColumnHeader className="w-[40%]">Event</ColumnHeader>
              <ColumnHeader>Tickets</ColumnHeader>
              <ColumnHeader>Total</ColumnHeader>
              <ColumnHeader className="w-[20%]">Booked on</ColumnHeader>
              <ColumnHeader>Status</ColumnHeader>
              <ColumnHeader className="text-right">Action</ColumnHeader>
            </tr>
          </thead>
          <tbody className="block divide-y divide-slate-200 xl:table-row-group">
            {page.items.map((booking) => (
              <BookingRow
                key={booking.id}
                booking={booking}
                now={now}
                focusHeading={booking.id === cancelledId}
                onCancel={setConfirming}
              />
            ))}
          </tbody>
        </table>
      )}
      {page && page.items.length > 0 && (
        <Pagination
          offset={page.offset}
          count={page.items.length}
          limit={page.limit}
          total={page.total}
          onPage={setOffset}
          onEdge={focusResultLine}
        />
      )}
      {confirming && (
        // Focus starts on Keep booking and goes back to the row's Cancel when it closes.
        <ConfirmDialog
          title="Cancel booking"
          message={`Cancel ${confirming.tickets} ${confirming.tickets === 1 ? 'ticket' : 'tickets'} for ${confirming.event.name}? The seats go back on sale.`}
          confirmLabel="Cancel booking"
          cancelLabel="Keep booking"
          busy={cancelling}
          busyLabel="Cancelling…"
          waitWhileBusy
          onConfirm={() => void cancel(confirming)}
          onCancel={() => setConfirming(null)}
        />
      )}
    </div>
  )
}

// "Showing 21–40 of 45 bookings": which bookings are on screen (frontend-design.md 4.5 and 6).
function resultLine({ items, total, offset }: Page<Booking>): string {
  const noun = total === 1 ? 'booking' : 'bookings'
  return `Showing ${formatCount(offset + 1)}–${formatCount(offset + items.length)} of ${formatCount(total)} ${noun}`
}

function ColumnHeader({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <th role="columnheader" scope="col" className={`px-4 py-3 text-sm font-medium ${className}`}>
      {children}
    </th>
  )
}

interface RowProps {
  booking: Booking
  now: Date
  // Moves focus to the heading, once, such as after this booking was cancelled.
  focusHeading: boolean
  onCancel: (booking: Booking) => void
}

function BookingRow({ booking, now, focusHeading, onCancel }: RowProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Runs after the dialog's cleanup, which tries to give focus back to the Cancel that is now gone.
  useEffect(() => {
    if (focusHeading) headingRef.current?.focus()
  }, [focusHeading])
  const { event } = booking
  const confirmed = booking.status === 'confirmed'
  const started = hasStarted(event.starts_at, now)
  const language = navigator.language
  return (
    <tr role="row" className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 xl:table-row xl:p-0">
      <td role="cell" className="col-span-2 space-y-1 xl:table-cell xl:px-4 xl:py-4 xl:align-top">
        <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
          {event.name}
        </h2>
        <p className="text-sm break-all text-slate-600">{event.code}</p>
        <p className="text-sm text-slate-600">{event.venue}</p>
        <p className="text-sm text-slate-600">
          <time dateTime={event.starts_at}>{formatDateTime(event.starts_at, language)}</time>
        </p>
      </td>
      <Cell label="Tickets">{booking.tickets}</Cell>
      <Cell label="Total">
        <span className="tabular-nums">{formatMoney(booking.total_price)}</span>
      </Cell>
      <Cell label="Booked on">
        <time dateTime={booking.booked_at}>{formatDateTime(booking.booked_at, language)}</time>
      </Cell>
      <Cell label="Status">
        <span className="flex flex-wrap gap-2">
          <StatusBadge status={booking.status} />
          {/* Only on a confirmed booking: a cancelled one needs no reason why it cannot be cancelled. */}
          {confirmed && started && (
            <span className="inline-flex rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-700">
              Event started
            </span>
          )}
        </span>
      </Cell>
      {/* The cell stays, empty, so the table's columns line up; on a card an empty one takes no room. */}
      <td
        role="cell"
        className="col-span-2 empty:hidden xl:table-cell xl:px-4 xl:py-4 xl:text-right xl:align-top xl:empty:table-cell"
      >
        {/* Only a confirmed booking of an event that has not started can be cancelled
            (frontend-design.md 4.5, FR-CANC-01, FR-CANC-03, FR-CANC-04). The event's
            name follows the visible word, hidden, so each row's button has its own name that starts
            with what it shows (WCAG 2.5.3). The space stays outside the span. */}
        {confirmed && !started && (
          <Button variant="secondary" type="button" className="w-full xl:w-auto" onClick={() => onCancel(booking)}>
            Cancel <span className="sr-only">booking for {event.name}</span>
          </Button>
        )}
      </td>
    </tr>
  )
}

// A cell with its column's name above it on phone cards. Hidden from screen readers, which hear
// the column header instead.
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td role="cell" className="text-sm xl:table-cell xl:px-4 xl:py-4 xl:align-top">
      <span aria-hidden="true" className="block text-xs font-medium text-slate-500 xl:hidden">
        {label}
      </span>
      {children}
    </td>
  )
}

// Words first; the colour only adds to them (frontend-design.md 4.5).
function StatusBadge({ status }: { status: Booking['status'] }) {
  const confirmed = status === 'confirmed'
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-sm font-medium ${confirmed ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}
    >
      {confirmed ? 'Confirmed' : 'Cancelled'}
    </span>
  )
}
