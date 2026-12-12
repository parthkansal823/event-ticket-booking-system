import { expect, test } from 'vitest'
import { validateName } from './validation'

test.each([
  { id: 'empty', name: '', error: 'Enter your name.' },
  { id: 'only spaces', name: '   ', error: 'Enter your name.' },
  { id: 'a name with spaces around it', name: '  Asha  ', error: undefined },
])('validateName for $id gives $error', ({ name, error }) => {
  expect(validateName(name)).toBe(error)
})

test.each([
  { id: '100 characters', name: 'a'.repeat(100), error: undefined },
  { id: '100 characters with spaces around them', name: `  ${'a'.repeat(100)}  `, error: undefined },
  { id: '101 characters', name: 'a'.repeat(101), error: 'Use at most 100 characters.' },
])('validateName for $id gives $error', ({ name, error }) => {
  expect(validateName(name)).toBe(error)
})
