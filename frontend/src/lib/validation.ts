import {
  EMAIL_MAX_BYTES,
  EVENT_CODE_MAX,
  EVENT_TEXT_MAX,
  NAME_MAX,
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN,
  PRICE_MAX,
  SEATS_MAX,
  TICKETS_MAX,
} from './limits'
import { formatMoney, isMinPriceAfterMax, isValidPrice } from './money'
import { formatCount } from './numbers'

// Counts characters (code points), as the API's Python len() does; .length would count an emoji twice.
function charCount(text: string): number {
  return [...text].length
}

// Counts UTF-8 bytes, as bcrypt and the API's email-validator do.
function byteCount(text: string): number {
  return new TextEncoder().encode(text).length
}

// Each check returns the message to show under the field, or undefined when the value is fine.
export function validateName(name: string): string | undefined {
  return checkTrimmedText(name, NAME_MAX, 'Enter your name.')
}

// The browser's type="email" checks the format; this checks only the length.
// The API's email-validator counts UTF-8 bytes, so an "é" counts twice.
export function validateEmail(email: string): string | undefined {
  if (byteCount(email) > EMAIL_MAX_BYTES) return 'This email is too long.'
  return undefined
}

// Shown under the register password at all times, and the message for one that is too short
// (frontend-design.md 4.1), so the two can never differ.
export const PASSWORD_HINT = `At least ${PASSWORD_MIN} characters.`

// Not trimmed: a space can be part of a password.
export function validatePassword(password: string): string | undefined {
  if (charCount(password) < PASSWORD_MIN) return PASSWORD_HINT
  // bcrypt on the server uses only 72 bytes, and one character can take several.
  if (byteCount(password) > PASSWORD_MAX_BYTES) return 'This password is too long.'
  return undefined
}

// Only digits: no sign, fraction, exponent or empty text. After that, Number is safe for counts,
// which are never money.
function wholeNumber(text: string): number | undefined {
  return /^\d+$/.test(text) ? Number(text) : undefined
}

// Required text that the API trims before checking its length.
function checkTrimmedText(value: string, max: number, emptyMessage: string): string | undefined {
  const trimmed = value.trim()
  if (trimmed === '') return emptyMessage
  if (charCount(trimmed) > max) return `Use at most ${max} characters.`
  return undefined
}

export function validateEventCode(code: string): string | undefined {
  return checkTrimmedText(code, EVENT_CODE_MAX, 'Enter a code.')
}

export function validateEventName(name: string): string | undefined {
  return checkTrimmedText(name, EVENT_TEXT_MAX, 'Enter the event name.')
}

export function validateVenue(venue: string): string | undefined {
  return checkTrimmedText(venue, EVENT_TEXT_MAX, 'Enter the venue.')
}

// The format check also refuses a minus sign, so the price cannot be below 0.
export function validateEventPrice(price: string): string | undefined {
  if (!isValidPrice(price) || isMinPriceAfterMax(price, PRICE_MAX)) {
    return `Enter a price from ₹0 to ${formatMoney(PRICE_MAX)}, with at most two decimals.`
  }
  return undefined
}

export function validateEventSeats(seats: string): string | undefined {
  const count = wholeNumber(seats)
  if (count === undefined || count > SEATS_MAX) return `Enter a whole number from 0 to ${formatCount(SEATS_MAX)}.`
  return undefined
}

export function validateTickets(tickets: string, seatsLeft: number): string | undefined {
  const count = wholeNumber(tickets)
  if (count === undefined || count < 1) return 'Enter a whole number of tickets, at least 1.'
  if (count > seatsLeft)
    return seatsLeft === 1 ? 'Only 1 seat is left.' : `Only ${formatCount(seatsLeft)} seats are left.`
  // Seats left never pass 100000 today, but the API also caps tickets on their own.
  if (count > TICKETS_MAX) return `Book at most ${formatCount(TICKETS_MAX)} tickets.`
  return undefined
}

export function validateSeatsToAdd(seats: string, seatsNow: number): string | undefined {
  const count = wholeNumber(seats)
  if (count === undefined || count < 1) return 'Enter a whole number of seats, at least 1.'
  // "including booked ones": the server also counts booked tickets, which the page cannot see (F-76).
  if (seatsNow + count > SEATS_MAX) {
    return `An event can have at most ${formatCount(SEATS_MAX)} seats, including booked ones.`
  }
  return undefined
}
