// @vitest-environment node
// Node, not jsdom: these tests need no DOM, and under jsdom import.meta.url is not a file: URL,
// so api.md could not be read.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { errorLines } from './errorMessages'

// The text people see first for each code in api.md (frontend-design.md section 5).
const API_CODE_TEXTS: Record<string, string> = {
  INVALID_CREDENTIALS: 'The email or password is wrong.',
  INVALID_TOKEN: 'Your session has ended. Please log in again.',
  INVALID_REFRESH_TOKEN: 'Your session has ended. Please log in again.',
  FORBIDDEN: 'You no longer have permission for this action.',
  NOT_FOUND: 'We could not find this. It may have been deleted.',
  METHOD_NOT_ALLOWED: 'Something went wrong. Please try again.',
  EMAIL_ALREADY_REGISTERED: 'An account with this email already exists.',
  EVENT_CODE_TAKEN: 'Another event already uses this code.',
  NOT_ENOUGH_SEATS: 'There are not enough seats left for that many tickets.',
  EVENT_STARTED: 'This event has already started, so this is no longer possible.',
  SEATS_LIMIT_EXCEEDED: 'An event can have at most 1,00,000 seats, including booked ones.',
  ALREADY_CANCELLED: 'This booking was already cancelled.',
  EVENT_HAS_BOOKINGS: 'This event has bookings, so it cannot be deleted.',
  ROOT_ROLE_LOCKED: "The root account's role cannot be changed.",
  VALIDATION_ERROR: 'Some details are not valid:',
  HTTP_ERROR: 'Something went wrong. Please try again.',
  INTERNAL_ERROR: 'Something went wrong on our side. Please try again.',
}

// Reads the code column of the error table in docs/api.md. A cell that is not one `CODE` is kept
// as it is, so a changed table format fails the set check below instead of being skipped.
function apiErrorCodes(): string[] {
  const apiMd = readFileSync(new URL('../../../docs/api.md', import.meta.url), 'utf8')
  const lines = apiMd.split('\n')
  const header = lines.findIndex((line) => line.startsWith('| Status | Code | When |'))
  if (header === -1) return []
  const codes: string[] = []
  // header + 2 skips the |---| line. The table ends at the first line that is not a row.
  for (const line of lines.slice(header + 2)) {
    if (!line.startsWith('|')) break
    const cell = line.split('|')[2].trim()
    codes.push(/^`([A-Z_]+)`$/.exec(cell)?.[1] ?? cell)
  }
  return codes
}

test('every error code in api.md maps to its message', () => {
  const codes = apiErrorCodes()

  // Exactly the same codes: a new code in api.md, or a parse that finds nothing, fails here.
  // Sorted lists, not Sets, so the failure's diff names the code that differs.
  expect([...new Set(codes)].sort()).toEqual(Object.keys(API_CODE_TEXTS).sort())
  for (const code of codes) {
    expect(errorLines({ code, message: 'Server text.' })[0], code).toBe(API_CODE_TEXTS[code])
  }
})

// toString and __proto__ are names that a plain object already has.
test.each(['SOMETHING_NEW', 'UNKNOWN_ERROR', 'toString', '__proto__'])('%s gets only the general message', (code) => {
  expect(errorLines({ code, message: 'Server text.' })).toEqual(['Something went wrong. Please try again.'])
})

test('NETWORK_ERROR tells people the server could not be reached', () => {
  expect(errorLines({ code: 'NETWORK_ERROR', message: 'The server could not be reached.' })).toEqual([
    'We could not reach the server. Check your connection and try again.',
  ])
})

test.each(['METHOD_NOT_ALLOWED', 'HTTP_ERROR'])('%s gets only the general message, without the server text', (code) => {
  expect(errorLines({ code, message: 'Method Not Allowed' })).toEqual(['Something went wrong. Please try again.'])
})

test('INTERNAL_ERROR says the problem is on our side', () => {
  expect(errorLines({ code: 'INTERNAL_ERROR', message: 'Internal Server Error' })).toEqual([
    'Something went wrong on our side. Please try again.',
  ])
})

test('VALIDATION_ERROR shows the default text, then each server problem on its own line', () => {
  // The joined message from api.md: the API joins several problems with "; ".
  const message = 'name: String should have at least 1 character; password: String should have at least 8 characters'

  expect(errorLines({ code: 'VALIDATION_ERROR', message })).toEqual([
    'Some details are not valid:',
    'name: String should have at least 1 character',
    'password: String should have at least 8 characters',
  ])
})

test("NOT_ENOUGH_SEATS adds the server's message as a second line", () => {
  expect(errorLines({ code: 'NOT_ENOUGH_SEATS', message: 'Only 3 seats are available.' })).toEqual([
    'There are not enough seats left for that many tickets.',
    'Only 3 seats are available.',
  ])
})
