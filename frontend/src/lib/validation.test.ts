import { expect, test } from 'vitest'
import { validateName } from './validation'

test.each([
  { id: 'empty', name: '', error: 'Enter your name.' },
  { id: 'only spaces', name: '   ', error: 'Enter your name.' },
  { id: 'a name with spaces around it', name: '  Asha  ', error: undefined },
])('validateName for $id gives $error', ({ name, error }) => {
  expect(validateName(name)).toBe(error)
})
