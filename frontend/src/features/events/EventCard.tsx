import { useId } from 'react'
import type { TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { formatDateTime, hasStarted } from '../../lib/dates'
import { formatEventPrice } from '../../lib/money'
import { SEATS_MAX } from '../../lib/limits'
import { formatCount } from '../../lib/numbers'
import { CATEGORY_COLOURS, CATEGORY_LABELS } from './categories'

// One event on the dashboard (frontend-design.md 4.3 and 7, Event card look). The card is not a
// link; it is an article named by its heading, so each card can be found by the event's name.
// What an admin can do from a card; left out for everyone else.
export interface AdminActions {
  onEdit: (event: TicketEvent) => void
  onDelete: (event: TicketEvent) => void
  onAddSeats: (event: TicketEvent) => void
}

interface Props {
  event: TicketEvent
  // Opens the booking dialog, for any member (FR-UI-05).
  onBook: (event: TicketEvent) => void
  // The page's clock, so every card agrees on what has started (decision 65).
  now: Date
  admin?: AdminActions
}

export function EventCard({ event, now, onBook, admin }: Props) {
  const headingId = useId()
  const startedId = useId()
  const seatsId = useId()
  // At the cap no seat can be added, and the seats badge says why (frontend-design.md 4.6).
  const full = event.seats_available >= SEATS_MAX
  const soldOut = event.seats_available === 0
  const seats = seatsBadge(event.seats_available)
  const started = hasStarted(event.starts_at, now)
  // On a started card, a disabled button's reason is the Started badge, read out with it
  // (frontend-design.md 7, Event card look). slate-100 on slate-50 needs the border (F-204).
  const adminButton = {
    variant: 'ghost' as const,
    type: 'button' as const,
    disabled: started,
    'aria-describedby': started ? startedId : undefined,
    className: started ? 'border border-slate-300' : '',
  }
  return (
    <article
      aria-labelledby={headingId}
      className={`flex flex-1 flex-col gap-3 rounded-xl border border-slate-200 p-5 shadow-sm ${started ? 'bg-slate-50' : 'bg-white'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium ${CATEGORY_COLOURS[event.category]}`}
        >
          {CATEGORY_LABELS[event.category]}
        </span>
        {started && (
          <span
            id={startedId}
            className="inline-flex shrink-0 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-700"
          >
            Started
          </span>
        )}
        {/* Codes can be 50 characters, such as the demo's "DEMO-CONFERENCE-01": cut, in full in the title. */}
        <span title={event.code} className="min-w-0 truncate text-xs text-slate-600">
          {event.code}
        </span>
      </div>
      <h2 id={headingId} title={event.name} className="line-clamp-2 text-lg font-semibold">
        {event.name}
      </h2>
      {/* The browser's language, named here so a test can set it; Intl's own default in Node is
          the machine's, which differs between machines (F-208). */}
      <div className="space-y-1.5 text-sm text-slate-600">
        <p className="flex items-start gap-2">
          <CardIcon path="M4 6.5h12M6.5 3v2.5M13.5 3v2.5M4.5 5h11a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-10a.5.5 0 0 1 .5-.5Z" />
          <time dateTime={event.starts_at}>{formatDateTime(event.starts_at, navigator.language)}</time>
        </p>
        <p title={event.venue} className="flex items-start gap-2">
          <CardIcon path="M10 17s5-4.6 5-8.5a5 5 0 0 0-10 0C5 12.4 10 17 10 17Zm0-6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
          <span className="line-clamp-2">{event.venue}</span>
        </p>
      </div>
      <div className="flex items-start justify-between gap-2 border-t border-slate-200 pt-3">
        <div>
          <p className="text-xl font-semibold">{formatEventPrice(event.price)}</p>
          <p className="text-sm text-slate-600">per ticket</p>
        </div>
        {/* Seats left, beside the price (frontend-design.md 7, Event card look). */}
        <span
          id={seatsId}
          className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium ${seats.colours}`}
        >
          {seats.text}
        </span>
      </div>
      {/* The card's main action, at full width (frontend-design.md 7, Event card look). Its word says
          why when it cannot be used, and the event's name follows it, hidden, so the name starts
          with the visible word (WCAG 2.5.3). */}
      <Button
        type="button"
        disabled={started || soldOut}
        className={`w-full ${started ? 'border border-slate-300' : ''}`}
        onClick={() => onBook(event)}
      >
        {/* The space stays outside the span: a name is built from trimmed parts. */}
        {started ? 'Started' : soldOut ? 'Sold out' : 'Book'} <span className="sr-only">{event.name}</span>
      </Button>
      {admin && (
        // Admins only (FR-UI-08). Each name says which event, as every card has the same three.
        <div className="-mx-3 flex flex-wrap gap-1">
          <Button {...adminButton} aria-label={`Edit ${event.name}`} onClick={() => admin.onEdit(event)}>
            Edit
          </Button>
          <Button
            {...adminButton}
            disabled={started || full}
            aria-describedby={started ? startedId : full ? seatsId : undefined}
            aria-label={`Add seats to ${event.name}`}
            onClick={() => admin.onAddSeats(event)}
          >
            Add seats
          </Button>
          <Button {...adminButton} aria-label={`Delete ${event.name}`} onClick={() => admin.onDelete(event)}>
            Delete
          </Button>
        </div>
      )}
    </article>
  )
}

// The calendar and map pin beside the date and venue (design reference). Decorative: the text
// beside each says it all.
function CardIcon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="mt-0.5 size-4 shrink-0"
    >
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// The seats badge: a warning at 10 or fewer, and Sold out at 0 (frontend-design.md 4.3). The words
// carry the meaning; the colour only adds to it.
function seatsBadge(left: number): { text: string; colours: string } {
  if (left === 0) return { text: 'Sold out', colours: 'bg-slate-100 text-slate-700' }
  if (left <= 10) {
    return { text: `Only ${left} ${left === 1 ? 'seat' : 'seats'} left`, colours: 'bg-amber-50 text-amber-800' }
  }
  return { text: `${formatCount(left)} seats left`, colours: 'bg-emerald-50 text-emerald-700' }
}
