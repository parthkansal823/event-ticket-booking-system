import { useId } from 'react'
import type { TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { formatDateTime } from '../../lib/dates'
import { formatEventPrice } from '../../lib/money'
import { CATEGORY_COLOURS, CATEGORY_LABELS } from './categories'

// One event on the dashboard (frontend-design.md 4.3 and 7, Event card look). The card is not a
// link; it is an article named by its heading, so each card can be found by the event's name.
// What an admin can do from a card; left out for everyone else.
export interface AdminActions {
  onEdit: (event: TicketEvent) => void
}

export function EventCard({ event, admin }: { event: TicketEvent; admin?: AdminActions }) {
  const headingId = useId()
  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-1 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium ${CATEGORY_COLOURS[event.category]}`}
        >
          {CATEGORY_LABELS[event.category]}
        </span>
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
      <div className="border-t border-slate-200 pt-3">
        <p className="text-xl font-semibold">{formatEventPrice(event.price)}</p>
        <p className="text-sm text-slate-600">per ticket</p>
      </div>
      {admin && (
        // Admins only (FR-UI-08). Each name says which event, as every card has the same three.
        <div className="-mx-3 flex flex-wrap gap-1">
          <Button variant="ghost" type="button" aria-label={`Edit ${event.name}`} onClick={() => admin.onEdit(event)}>
            Edit
          </Button>
          <Button variant="ghost" type="button" aria-label={`Add seats to ${event.name}`}>
            Add seats
          </Button>
          <Button variant="ghost" type="button" aria-label={`Delete ${event.name}`}>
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
