import { useEffect, useState } from 'react'
import type { ApiError } from '../../api/errors'
import { listEvents } from '../../api/events'
import type { Page, TicketEvent } from '../../api/types'
import { EventCard } from './EventCard'

// frontend-design.md 4.3: the upcoming events, for users and admins.
export function DashboardPage() {
  const [page, setPage] = useState<Page<TicketEvent> | null>(null)
  const [loadError, setLoadError] = useState<ApiError | null>(null)

  useEffect(() => {
    // An answer that arrives after the page has gone is dropped.
    let current = true
    listEvents({ sort: 'starts_at', offset: 0 })
      .then((answer) => {
        if (current) setPage(answer)
      })
      .catch((error: ApiError) => {
        if (current) setLoadError(error)
      })
    return () => {
      current = false
    }
  }, [])

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold md:text-3xl">Upcoming events</h1>
      {page === null && !loadError && (
        // Six grey cards in the cards' shape; screen readers hear the hidden text instead
        // (frontend-design.md 4.3 and 7, Skeleton).
        <div aria-busy="true" className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <span className="sr-only">Loading events</span>
          {[1, 2, 3, 4, 5, 6].map((card) => (
            <div
              key={card}
              aria-hidden="true"
              className="h-56 animate-pulse rounded-xl border border-slate-200 bg-slate-100 motion-reduce:animate-none"
            />
          ))}
        </div>
      )}
      {page && (
        // 1 column on phones, 2 from 768 px, 3 from 1280 px (frontend-design.md 4.3).
        <ul aria-label="Events" className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {page.items.map((event) => (
            <li key={event.id} className="flex">
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
