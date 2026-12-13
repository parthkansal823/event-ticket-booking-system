import { apiRequest } from './client'
import { BOOKINGS_PAGE_SIZE } from '../lib/limits'
import type { Booking, Page } from './types'

// POST /events/{id}/book (member): tickets go as a JSON number, never a string (api.md).
export function bookEvent(eventId: number, tickets: number): Promise<Booking> {
  return apiRequest<Booking>(`/events/${eventId}/book`, { method: 'POST', body: { tickets } })
}

// GET /bookings/me (member): the person's own bookings, newest first, one page at a time.
export function myBookings(offset: number): Promise<Page<Booking>> {
  return apiRequest<Page<Booking>>('/bookings/me', { query: { limit: BOOKINGS_PAGE_SIZE, offset } })
}

// POST /bookings/{id}/cancel (member, own booking only): no body; the answer is the cancelled booking.
export function cancelBooking(bookingId: number): Promise<Booking> {
  return apiRequest<Booking>(`/bookings/${bookingId}/cancel`, { method: 'POST' })
}
