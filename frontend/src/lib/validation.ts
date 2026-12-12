// Each check returns the message to show under the field, or undefined when the value is fine.
export function validateName(name: string): string | undefined {
  if (name.trim() === '') return 'Enter your name.'
  return undefined
}
