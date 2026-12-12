import { NAME_MAX } from './limits'

// Each check returns the message to show under the field, or undefined when the value is fine.
export function validateName(name: string): string | undefined {
  const trimmed = name.trim()
  if (trimmed === '') return 'Enter your name.'
  if (trimmed.length > NAME_MAX) return `Use at most ${NAME_MAX} characters.`
  return undefined
}
