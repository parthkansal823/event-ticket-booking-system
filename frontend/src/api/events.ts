import { EVENTS_PAGE_SIZE } from '../lib/limits'
import { apiRequest } from './client'
import type { EventChanges, EventFilters, NewEvent, Page, PageRequest, TicketEvent } from './types'

// Every list request sends limit, so the answer matches the page the app expects
// (frontend-design.md 6).
function pageQuery({ sort, offset }: PageRequest) {
  return { sort, limit: EVENTS_PAGE_SIZE, offset }
}

// GET /events: upcoming events, used when no filter is set (decision 57).
export function listEvents(page: PageRequest): Promise<Page<TicketEvent>> {
  return apiRequest<Page<TicketEvent>>('/events', { query: pageQuery(page) })
}

// GET /events/search: the same page object, filtered. Filters left out are not sent; the client
// also drops empty ones.
export function searchEvents(filters: EventFilters, page: PageRequest): Promise<Page<TicketEvent>> {
  return apiRequest<Page<TicketEvent>>('/events/search', { query: { ...filters, ...pageQuery(page) } })
}

// POST /events (admin): the new event, with its code in capitals and its start in UTC.
export function createEvent(event: NewEvent): Promise<TicketEvent> {
  return apiRequest<TicketEvent>('/events', { method: 'POST', body: event })
}

// PUT /events/{id} (admin): the six fields, never the seats; the API rejects them with 422.
export function updateEvent(id: number, changes: EventChanges): Promise<TicketEvent> {
  return apiRequest<TicketEvent>(`/events/${id}`, { method: 'PUT', body: changes })
}

// DELETE /events/{id} (admin): 204, with no body.
export function deleteEvent(id: number): Promise<void> {
  return apiRequest<void>(`/events/${id}`, { method: 'DELETE' })
}

// POST /events/{id}/add-seats (admin): the event with its new seats.
export function addSeats(id: number, seats: number): Promise<TicketEvent> {
  return apiRequest<TicketEvent>(`/events/${id}/add-seats`, { method: 'POST', body: { seats } })
}
