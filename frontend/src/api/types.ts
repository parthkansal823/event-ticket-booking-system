// Shapes from api.md. Trusted, not checked at run time (F-62).
export type Role = 'user' | 'admin' | 'root'

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

// POST /auth/refresh: a new access token only; the user comes from /auth/me (api.md).
export interface RefreshResponse {
  access_token: string
}

export interface LoginResponse {
  access_token: string
  user: User
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}

export type Category = 'concert' | 'conference' | 'sports' | 'theatre' | 'other'

// "-" before a field means largest first (api.md, Events).
export type EventSort = 'starts_at' | '-starts_at' | 'price' | '-price'

// Not "Event": that name is the DOM's own type.
export interface TicketEvent {
  id: number
  code: string
  name: string
  venue: string
  category: Category
  // ISO 8601, always ending in Z.
  starts_at: string
  // A decimal string such as "4500.00", never a number (NFR-DATA-04).
  price: string
  seats_available: number
}

// What an admin sends to add an event (api.md POST /events): the event without its id.
export type NewEvent = Omit<TicketEvent, 'id'>

// What an edit sends: never the seats, which change only through bookings and Add seats (FR-EVT-10).
export type EventChanges = Omit<NewEvent, 'seats_available'>

// The page object of the event list, event search and My Bookings (api.md, Response objects).
export interface Page<T> {
  items: T[]
  total: number
  limit: number
  offset: number
}

// Search filters as sent: dates already ISO with a time zone, prices as typed strings.
export interface EventFilters {
  name?: string
  venue?: string
  category?: Category
  date_from?: string
  date_to?: string
  price_min?: string
  price_max?: string
}

export interface PageRequest {
  sort: EventSort
  offset: number
}

export type BookingStatus = 'confirmed' | 'cancelled'

// A booking as the API sends it (api.md, Response objects): the event inside has no price or seats.
export interface Booking {
  id: number
  event: Pick<TicketEvent, 'id' | 'code' | 'name' | 'venue' | 'starts_at'>
  tickets: number
  // The total set by the server at booking time, a decimal string (FR-BOOK-06).
  total_price: string
  status: BookingStatus
  booked_at: string
}
