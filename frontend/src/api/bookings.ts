import { apiRequest } from './client'
import type { Booking } from './types'

// POST /events/{id}/book (member): tickets go as a JSON number, never a string (api.md).
export function bookEvent(eventId: number, tickets: number): Promise<Booking> {
  return apiRequest<Booking>(`/events/${eventId}/book`, { method: 'POST', body: { tickets } })
}
