import { useId } from 'react'
import type { TicketEvent } from '../../api/types'
import { formatDateTime } from '../../lib/dates'
import { formatEventPrice } from '../../lib/money'
import { CATEGORY_COLOURS, CATEGORY_LABELS } from './categories'

// One event on the dashboard (frontend-design.md 4.3 and 7, Event card look). The card is not a
// link; it is an article named by its heading, so each card can be found by the event's name.
export function EventCard({ event }: { event: TicketEvent }) {
  const headingId = useId()
  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-1 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-sm font-medium ${CATEGORY_COLOURS[event.category]}`}
        >
          {CATEGORY_LABELS[event.category]}
        </span>
        <span className="text-xs tracking-wide text-slate-600">{event.code}</span>
      </div>
      <h2 id={headingId} title={event.name} className="line-clamp-2 text-lg font-semibold">
        {event.name}
      </h2>
      {/* The browser's language, named here so a test can set it; Intl's own default in Node is
          the machine's, which differs between machines (F-208). */}
      <time dateTime={event.starts_at} className="text-sm text-slate-600">
        {formatDateTime(event.starts_at, navigator.language)}
      </time>
      <p title={event.venue} className="line-clamp-2 text-sm text-slate-600">
        {event.venue}
      </p>
      <div className="border-t border-slate-200 pt-3">
        <p className="text-xl font-semibold">{formatEventPrice(event.price)}</p>
        <p className="text-sm text-slate-600">per ticket</p>
      </div>
    </article>
  )
}
