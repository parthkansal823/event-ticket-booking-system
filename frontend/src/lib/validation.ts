import { EMAIL_MAX, NAME_MAX } from './limits'

// Each check returns the message to show under the field, or undefined when the value is fine.
export function validateName(name: string): string | undefined {
  const trimmed = name.trim()
  if (trimmed === '') return 'Enter your name.'
  if (trimmed.length > NAME_MAX) return `Use at most ${NAME_MAX} characters.`
  return undefined
}

// The browser's type="email" checks the format; this checks only the length.
export function validateEmail(email: string): string | undefined {
  if (email.length > EMAIL_MAX) return `Use at most ${EMAIL_MAX} characters.`
  return undefined
}
