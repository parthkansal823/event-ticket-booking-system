import { useEffect, useState } from 'react'
import type { ApiError } from '../../api/errors'
import { listEvents } from '../../api/events'
import type { Page, TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { ErrorAlert } from '../../components/ErrorAlert'
import { EventCard } from './EventCard'

// frontend-design.md 4.3: the upcoming events, for users and admins.
export function DashboardPage() {
  const [page, setPage] = useState<Page<TicketEvent> | null>(null)
  const [loadError, setLoadError] = useState<ApiError | null>(null)
  // Try again bumps it, and the effect loads the page once more.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // An answer that arrives after the page has gone, or after a newer request, is dropped (F-72).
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
  }, [attempt])

  function tryAgain() {
    setLoadError(null)
    setAttempt((count) => count + 1)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold md:text-3xl">Upcoming events</h1>
      {loadError && (
        <ErrorAlert error={loadError}>
          <Button variant="secondary" type="button" onClick={tryAgain} className="mt-2">
            Try again
          </Button>
        </ErrorAlert>
      )}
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
