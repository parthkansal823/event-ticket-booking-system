import { useEffect, useState } from 'react'
import type { ApiError } from '../../api/errors'
import { listEvents, searchEvents } from '../../api/events'
import type { EventFilters, Page, TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { ErrorAlert } from '../../components/ErrorAlert'
import { Spinner } from '../../components/Spinner'
import { EventCard } from './EventCard'
import { FilterPanel } from './FilterPanel'

// One text per request the page can make, to tell whether the answer on screen is the current one.
function requestKey(filters: EventFilters, attempt: number): string {
  return `${JSON.stringify(filters)} ${attempt}`
}

// frontend-design.md 4.3: the upcoming events, for users and admins.
export function DashboardPage() {
  // The last answer, with whether it came from a search: an empty answer says which it was, even
  // while a newer request is still on its way.
  const [result, setResult] = useState<{ page: Page<TicketEvent>; searched: boolean; key: string } | null>(null)
  const [loadError, setLoadError] = useState<ApiError | null>(null)
  // Try again bumps it, and the effect loads the page once more.
  const [attempt, setAttempt] = useState(0)
  // The filters of the last Search; none means the plain list.
  const [filters, setFilters] = useState<EventFilters>({})

  // What the page asks for now. While the answer on screen is for an older key, a request is on
  // its way, so the old cards stay, faded and busy (frontend-design.md 4.3).
  const loading = result !== null && result.key !== requestKey(filters, attempt) && !loadError

  useEffect(() => {
    // An answer that arrives after the page has gone, or after a newer request, is dropped (F-72).
    let current = true
    const page = { sort: 'starts_at', offset: 0 } as const
    // No filter: the list endpoint; any filter: search (decision 57).
    const searched = Object.keys(filters).length > 0
    const request = searched ? searchEvents(filters, page) : listEvents(page)
    request
      .then((answer) => {
        if (current) setResult({ page: answer, searched, key: requestKey(filters, attempt) })
      })
      .catch((error: ApiError) => {
        if (current) setLoadError(error)
      })
    return () => {
      current = false
    }
  }, [filters, attempt])

  function tryAgain() {
    setLoadError(null)
    setAttempt((count) => count + 1)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold md:text-3xl">Upcoming events</h1>
      <FilterPanel onSearch={setFilters} />
      {loadError && (
        <ErrorAlert error={loadError}>
          <Button variant="secondary" type="button" onClick={tryAgain} className="mt-2">
            Try again
          </Button>
        </ErrorAlert>
      )}
      {result === null && !loadError && (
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
      {loading && <Spinner />}
      {result?.page.total === 0 && (
        <EmptyState message={result.searched ? 'No events match your search.' : 'No upcoming events yet.'} />
      )}
      {result && result.page.items.length > 0 && (
        // 1 column on phones, 2 from 768 px, 3 from 1280 px (frontend-design.md 4.3).
        <ul
          aria-label="Events"
          aria-busy={loading || undefined}
          className={`grid gap-6 transition-opacity md:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`}
        >
          {result.page.items.map((event) => (
            <li key={event.id} className="flex">
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
