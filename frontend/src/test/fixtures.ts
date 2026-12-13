import type { Booking, LoginResponse, Page, TicketEvent, User } from '../api/types'

// The user from api.md's login example.
export const ASHA: User = { id: 2, name: 'Asha', email: 'asha@example.com', role: 'user' }

export const ADMIN: User = { id: 3, name: 'Ravi', email: 'ravi@example.com', role: 'admin' }

export const ROOT: User = { id: 1, name: 'Root', email: 'root@example.com', role: 'root' }

export const ASHA_LOGIN: LoginResponse = { access_token: 'abc.def.ghi', user: ASHA }

export const ROOT_LOGIN: LoginResponse = { access_token: 'root.token.value', user: ROOT }

// Events from api.md's examples. A test that asks whether one has started passes its own clock.
export const ROCK_NIGHT: TicketEvent = {
  id: 7,
  code: 'ROCK-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  starts_at: '2027-01-15T13:30:00Z',
  price: '4500.00',
  seats_available: 120,
}

export const TECH_TALK: TicketEvent = {
  id: 8,
  code: 'TECH-02',
  name: 'Tech Talk 2027',
  venue: 'Town Hall',
  category: 'conference',
  starts_at: '2027-01-23T04:30:00Z',
  price: '0.00',
  seats_available: 45,
}

// One page of events as the API sends it.
export function pageOf<T>(items: T[], total = items.length, offset = 0): Page<T> {
  return { items, total, limit: 20, offset }
}

// count events named "Event <id>", from firstId on, for paging tests.
export function manyEvents(firstId: number, count: number): TicketEvent[] {
  return Array.from({ length: count }, (_, index) => ({
    ...ROCK_NIGHT,
    id: firstId + index,
    code: `EV-${firstId + index}`,
    name: `Event ${firstId + index}`,
  }))
}

// The two bookings in api.md's My bookings example: the newer one confirmed, the older cancelled.
export const TALK_BOOKING: Booking = {
  id: 43,
  event: { id: 9, code: 'TALK-01', name: 'Tech Talk', venue: 'Town Hall', starts_at: '2027-02-01T04:30:00Z' },
  tickets: 1,
  total_price: '0.00',
  status: 'confirmed',
  booked_at: '2026-12-12T09:15:00Z',
}

export const ROCK_CANCELLED: Booking = {
  id: 42,
  event: { id: 7, code: 'ROCK-01', name: 'Rock Night', venue: 'City Arena', starts_at: '2027-01-15T13:30:00Z' },
  tickets: 2,
  total_price: '9000.00',
  status: 'cancelled',
  booked_at: '2026-12-11T06:30:00Z',
}

// count confirmed bookings for events named "Event <id>", from firstId on, for paging tests.
export function manyBookings(firstId: number, count: number): Booking[] {
  return Array.from({ length: count }, (_, index) => ({
    ...TALK_BOOKING,
    id: firstId + index,
    event: {
      ...TALK_BOOKING.event,
      id: firstId + index,
      code: `EV-${firstId + index}`,
      name: `Event ${firstId + index}`,
    },
  }))
}
