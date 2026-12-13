import { useEffect, useState } from 'react'
import type { ApiError } from '../../api/errors'
import { listEvents, searchEvents } from '../../api/events'
import type { EventFilters, EventSort, Page, TicketEvent } from '../../api/types'
import { Button } from '../../components/Button'
import { Select } from '../../components/Select'
import { EmptyState } from '../../components/EmptyState'
import { ErrorAlert } from '../../components/ErrorAlert'
import { Pagination } from '../../components/Pagination'
import { Spinner } from '../../components/Spinner'
import { formatCount } from '../../lib/numbers'
import { EventCard } from './EventCard'
import { FilterPanel } from './FilterPanel'

// One text per request the page can make, to tell whether the answer on screen is the current one.
function requestKey(filters: EventFilters, sort: EventSort, offset: number, attempt: number): string {
  return `${JSON.stringify(filters)} ${sort} ${offset} ${attempt}`
}

// frontend-design.md 4.3, Sort select. The first is the API's default.
const SORTS: { value: EventSort; label: string }[] = [
  { value: 'starts_at', label: 'Date: soonest first' },
  { value: '-starts_at', label: 'Date: latest first' },
  { value: 'price', label: 'Price: low to high' },
  { value: '-price', label: 'Price: high to low' },
]

// Where the last page with items starts, such as 40 for 45 events in pages of 20.
function lastPageOffset({ total, limit }: Page<TicketEvent>): number {
  return Math.floor((total - 1) / limit) * limit
}

// "Showing 21–40 of 45 events": which events are on screen (frontend-design.md 4.3).
function resultLine({ items, total, offset }: Page<TicketEvent>): string {
  const noun = total === 1 ? 'event' : 'events'
  return `Showing ${formatCount(offset + 1)}–${formatCount(offset + items.length)} of ${formatCount(total)} ${noun}`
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
  // Where the page starts; Previous and Next move it by 20 (frontend-design.md 6).
  const [offset, setOffset] = useState(0)
  const [sort, setSort] = useState<EventSort>('starts_at')

  // What the page asks for now. While the answer on screen is for an older key, a request is on
  // its way, so the old cards stay, faded and busy (frontend-design.md 4.3).
  const loading = result !== null && result.key !== requestKey(filters, sort, offset, attempt) && !loadError

  useEffect(() => {
    // An answer that arrives after the page has gone, or after a newer request, is dropped (F-72).
    let current = true
    const page = { sort, offset }
    // No filter: the list endpoint; any filter: search (decision 57).
    const searched = Object.keys(filters).length > 0
    const request = searched ? searchEvents(filters, page) : listEvents(page)
    request
      .then((answer) => {
        if (!current) return
        // Past the end, such as after events were deleted: load the last page that has events
        // (FR-EVT-18). Only ever a smaller offset, so it cannot loop.
        const last = lastPageOffset(answer)
        if (answer.items.length === 0 && answer.total > 0 && offset > last) {
          setOffset(last)
          return
        }
        setResult({ page: answer, searched, key: requestKey(filters, sort, offset, attempt) })
      })
      .catch((error: ApiError) => {
        if (current) setLoadError(error)
      })
    return () => {
      current = false
    }
  }, [filters, sort, offset, attempt])

  // New filters start from the first page (frontend-design.md 6).
  function search(next: EventFilters) {
    setFilters(next)
    setOffset(0)
  }

  // A new order sends at once and starts from the first page (FR-UI-13, frontend-design.md 6).
  function changeSort(next: EventSort) {
    setSort(next)
    setOffset(0)
  }

  function tryAgain() {
    setLoadError(null)
    setAttempt((count) => count + 1)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold md:text-3xl">Upcoming events</h1>
      <FilterPanel onSearch={search} />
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
      {result && result.page.items.length > 0 && (
        // Stacked on phones, one row from 640 px (design reference).
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            {/* Read out when it changes, such as after Next (frontend-design.md 6). */}
            <p aria-live="polite" className="text-sm text-slate-600">
              {resultLine(result.page)}
            </p>
            {loading && <Spinner />}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="event-sort" className="text-sm font-medium text-slate-900">
              Sort
            </label>
            <Select id="event-sort" value={sort} onChange={(event) => changeSort(event.target.value as EventSort)}>
              {SORTS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      )}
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
      {result && result.page.items.length > 0 && (
        <Pagination
          offset={result.page.offset}
          count={result.page.items.length}
          limit={result.page.limit}
          total={result.page.total}
          onPage={setOffset}
        />
      )}
    </div>
  )
}
