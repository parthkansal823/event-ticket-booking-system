import { EVENTS_PAGE_SIZE } from '../lib/limits'
import { apiRequest } from './client'
import type { EventFilters, Page, PageRequest, TicketEvent } from './types'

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
