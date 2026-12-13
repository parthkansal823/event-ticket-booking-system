import type { EventFilters, Page, PageRequest, TicketEvent } from './types'

// Not built yet: the Dashboard section adds them.
export function listEvents(page: PageRequest): Promise<Page<TicketEvent>> {
  void page
  return Promise.reject(new Error('listEvents is not built yet.'))
}

export function searchEvents(filters: EventFilters, page: PageRequest): Promise<Page<TicketEvent>> {
  void filters
  void page
  return Promise.reject(new Error('searchEvents is not built yet.'))
}
