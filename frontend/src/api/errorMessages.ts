import { SEATS_MAX } from '../lib/limits'
import { formatCount } from '../lib/numbers'
import type { ApiError } from './errors'

const GENERAL = 'Something went wrong. Please try again.'
const SESSION_ENDED = 'Your session has ended. Please log in again.'

// One text per code (F-64), from frontend-design.md section 5. A Map, not a plain object, so a
// code such as "toString" or "__proto__" finds nothing instead of an Object property.
const MESSAGES = new Map<string, string>(
  Object.entries({
    INVALID_CREDENTIALS: 'The email or password is wrong.',
    INVALID_TOKEN: SESSION_ENDED,
    INVALID_REFRESH_TOKEN: SESSION_ENDED,
    FORBIDDEN: 'You no longer have permission for this action.',
    NOT_FOUND: 'We could not find this. It may have been deleted.',
    // The app never sends a wrong method, so this is a bug: people get the general text.
    METHOD_NOT_ALLOWED: GENERAL,
    EMAIL_ALREADY_REGISTERED: 'An account with this email already exists.',
    EVENT_CODE_TAKEN: 'Another event already uses this code.',
    NOT_ENOUGH_SEATS: 'There are not enough seats left for that many tickets.',
    EVENT_STARTED: 'This event has already started, so this is no longer possible.',
    SEATS_LIMIT_EXCEEDED: `An event can have at most ${formatCount(SEATS_MAX)} seats, including booked ones.`,
    ALREADY_CANCELLED: 'This booking was already cancelled.',
    EVENT_HAS_BOOKINGS: 'This event has bookings, so it cannot be deleted.',
    ROOT_ROLE_LOCKED: "The root account's role cannot be changed.",
    VALIDATION_ERROR: 'Some details are not valid:',
    HTTP_ERROR: GENERAL,
    INTERNAL_ERROR: 'Something went wrong on our side. Please try again.',
    // Client only (api/client.ts): no answer came back.
    NETWORK_ERROR: 'We could not reach the server. Check your connection and try again.',
  }),
)

// The lines people see for an error, one per element. Decided by code, never by message (F-80).
export function errorLines(error: Pick<ApiError, 'code' | 'message'>): string[] {
  // A code the app does not know, such as a new one from the API, still gets a message.
  const text = MESSAGES.get(error.code) ?? GENERAL
  // Only the server says which field failed. The API joins several problems with "; " (api.md).
  if (error.code === 'VALIDATION_ERROR') return [text, ...error.message.split('; ')]
  // Only the server knows how many seats are left, such as "Only 3 seats are available."
  if (error.code === 'NOT_ENOUGH_SEATS') return [text, error.message]
  return [text]
}
