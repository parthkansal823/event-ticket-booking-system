import {
  EMAIL_MAX,
  EVENT_CODE_MAX,
  EVENT_TEXT_MAX,
  NAME_MAX,
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN,
} from './limits'

// Counts characters (code points), as the API's Python len() does; .length would count an emoji twice.
function charCount(text: string): number {
  return [...text].length
}

// Each check returns the message to show under the field, or undefined when the value is fine.
export function validateName(name: string): string | undefined {
  const trimmed = name.trim()
  if (trimmed === '') return 'Enter your name.'
  if (charCount(trimmed) > NAME_MAX) return `Use at most ${NAME_MAX} characters.`
  return undefined
}

// The browser's type="email" checks the format; this checks only the length.
export function validateEmail(email: string): string | undefined {
  if (email.length > EMAIL_MAX) return `Use at most ${EMAIL_MAX} characters.`
  return undefined
}

// Not trimmed: a space can be part of a password.
export function validatePassword(password: string): string | undefined {
  if (charCount(password) < PASSWORD_MIN) return `At least ${PASSWORD_MIN} characters.`
  // bcrypt on the server uses only 72 bytes, and one character can take several.
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return 'This password is too long.'
  return undefined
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
