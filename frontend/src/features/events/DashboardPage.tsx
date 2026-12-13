import { useCallback, useRef, useState } from 'react'
import { listEvents, searchEvents } from '../../api/events'
import type { Booking, EventFilters, EventSort, Page, TicketEvent } from '../../api/types'
import { Alert } from '../../components/Alert'
import { Button } from '../../components/Button'
import { Select } from '../../components/Select'
import { EmptyState } from '../../components/EmptyState'
import { ErrorAlert } from '../../components/ErrorAlert'
import { Pagination } from '../../components/Pagination'
import { Spinner } from '../../components/Spinner'
import { Toast, type ToastLink } from '../../components/Toast'
import { formatCount } from '../../lib/numbers'
import { usePageLoad } from '../../lib/usePageLoad'
import { useNow } from '../../lib/useNow'
import { useSession } from '../../session/useSession'
import { BookingDialog } from './BookingDialog'
import { EventCard } from './EventCard'
import { FilterPanel } from './FilterPanel'
import { AddSeatsDialog } from '../admin/AddSeatsDialog'
import { DeleteEventDialog } from '../admin/DeleteEventDialog'
import { EventFormDialog } from '../admin/EventFormDialog'

// One text per request the page can make, to tell whether the answer on screen is the current one.
function requestKey(filters: EventFilters, sort: EventSort, offset: number): string {
  return `${JSON.stringify(filters)} ${sort} ${offset}`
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
  const { user } = useSession()
  const now = useNow()
  // The filters of the last Search; none means the plain list.
  const [filters, setFilters] = useState<EventFilters>({})
  // Where the page starts; Previous and Next move it by 20 (frontend-design.md 6).
  const [offset, setOffset] = useState(0)
  const [sort, setSort] = useState<EventSort>('starts_at')
  const resultLineRef = useRef<HTMLParagraphElement>(null)
  // The no-match box's Clear filters bumps it: a new key gives the panel empty fields (F-234).
  const [panelKey, setPanelKey] = useState(0)
  // The admin's event form, for a new event or for the one being edited (frontend-design.md 4.6).
  const [form, setForm] = useState<{ event?: TicketEvent } | null>(null)
  // The event the admin is about to delete, while the confirm dialog is open.
  const [deleting, setDeleting] = useState<TicketEvent | null>(null)
  // The event being booked, while its dialog is open (frontend-design.md 4.4).
  const [booking, setBooking] = useState<TicketEvent | null>(null)
  // Why an admin's change could not be made, shown on the page once its dialog has closed (F-178).
  const [notice, setNotice] = useState<string | null>(null)
  // The event getting more seats, while its dialog is open.
  const [addingSeats, setAddingSeats] = useState<TicketEvent | null>(null)
  // A new id for each toast, so the same text twice still restarts its timer.
  const [toast, setToast] = useState<{ id: number; message: string; link?: ToastLink } | null>(null)
  const toastCount = useRef(0)
  const focusResultLine = useCallback(() => resultLineRef.current?.focus(), [])

  // Each answer keeps whether it came from a search: an empty answer says which it was, even
  // while a newer request is still on its way.
  const {
    data: result,
    error: loadError,
    loading,
    tryAgain,
    update,
  } = usePageLoad(
    async () => {
      // No filter: the list endpoint; any filter: search (decision 57).
      const searched = Object.keys(filters).length > 0
      const request = (at: number) =>
        searched ? searchEvents(filters, { sort, offset: at }) : listEvents({ sort, offset: at })
      const page = await request(offset)
      // Past the end, such as after events were deleted: load the last page that has events
      // (FR-EVT-18). Paging moves from the offset on screen, so the asked offset may stay behind.
      const last = lastPageOffset(page)
      if (page.items.length === 0 && page.total > 0 && offset > last) return { page: await request(last), searched }
      return { page, searched }
    },
    requestKey(filters, sort, offset),
  )

  // An admin's change is saved: close its dialog, say so, and load the page again, so the list
  // shows what the server now has (frontend-design.md 4.6).
  function saved(message: string) {
    setForm(null)
    setDeleting(null)
    setNotice(null)
    toastCount.current += 1
    setToast({ id: toastCount.current, message })
    tryAgain()
  }

  // The answer is the event as the server now has it: it replaces the card, with no reload
  // (frontend-design.md 4.6, Add seats).
  function seatsAdded(changed: TicketEvent) {
    setAddingSeats(null)
    update((current) => ({
      ...current,
      page: { ...current.page, items: current.page.items.map((each) => (each.id === changed.id ? changed : each)) },
    }))
  }

  // The event is gone, deleted by another admin: close the dialog, say so on the page, and load
  // the page again without it (frontend-design.md 4.6).
  function gone(message: string) {
    setForm(null)
    setDeleting(null)
    setNotice(message)
    tryAgain()
  }

  // The dialog shows the page's latest copy of the event, so a reload behind it (decision 57) also
  // updates its seats left and its check; the opened copy stays if the event left the page.
  const bookingEvent = booking && (result?.page.items.find(({ id }) => id === booking.id) ?? booking)

  // Booked: close the dialog (focus goes back to Book), say what was booked, and reload
  // (frontend-design.md 4.4).
  function booked({ tickets, event }: Booking) {
    setBooking(null)
    // The answer has no seats, so the page loads again for the real number, other people's
    // bookings included (decision 57).
    tryAgain()
    toastCount.current += 1
    setToast({
      id: toastCount.current,
      message: `Booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for ${event.name}.`,
      link: { to: '/bookings', label: 'View my bookings' },
    })
  }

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold md:text-3xl">Upcoming events</h1>
        {/* Admins only (FR-UI-08); the API refuses everyone else with 403 anyway. */}
        {user?.role === 'admin' && (
          <Button type="button" onClick={() => setForm({})}>
            Add event
          </Button>
        )}
      </div>
      <FilterPanel key={panelKey} onSearch={search} />
      {notice && <Alert kind="error">{notice}</Alert>}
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
            <p ref={resultLineRef} tabIndex={-1} aria-live="polite" className="text-sm text-slate-600">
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
        <EmptyState message={result.searched ? 'No events match your search.' : 'No upcoming events yet.'}>
          {result.searched && (
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setPanelKey((count) => count + 1)
                search({})
              }}
            >
              Clear filters
            </Button>
          )}
        </EmptyState>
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
              <EventCard
                event={event}
                now={now}
                onBook={setBooking}
                admin={
                  user?.role === 'admin'
                    ? {
                        onEdit: (chosen) => setForm({ event: chosen }),
                        onDelete: setDeleting,
                        onAddSeats: setAddingSeats,
                      }
                    : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}
      {result && result.page.items.length > 0 && (
        <Pagination
          offset={result.page.offset}
          count={result.page.items.length}
          onEdge={focusResultLine}
          limit={result.page.limit}
          total={result.page.total}
          onPage={setOffset}
        />
      )}
      {form && <EventFormDialog event={form.event} onGone={gone} onClose={() => setForm(null)} onSaved={saved} />}
      {deleting && (
        <DeleteEventDialog event={deleting} onGone={gone} onClose={() => setDeleting(null)} onDeleted={saved} />
      )}
      {addingSeats && <AddSeatsDialog event={addingSeats} onClose={() => setAddingSeats(null)} onAdded={seatsAdded} />}
      {bookingEvent && (
        <BookingDialog
          event={bookingEvent}
          now={now}
          onStale={tryAgain}
          onClose={() => setBooking(null)}
          onBooked={booked}
        />
      )}
      <Toast id={toast?.id ?? 0} message={toast?.message ?? null} link={toast?.link} onClose={() => setToast(null)} />
    </div>
  )
}
