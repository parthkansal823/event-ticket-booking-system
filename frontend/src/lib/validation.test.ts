import { expect, test } from 'vitest'
import { validateEmail, validateName, validatePassword } from './validation'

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
  { id: '100 emoji, 200 UTF-16 units', name: '😀'.repeat(100), error: undefined },
])('validateName for $id gives $error', ({ name, error }) => {
  expect(validateName(name)).toBe(error)
})

// '@example.com' is 12 characters, so a 242 character local part gives 254 in all.
test.each([
  { id: '254 characters', email: `${'a'.repeat(242)}@example.com`, error: undefined },
  { id: '255 characters', email: `${'a'.repeat(243)}@example.com`, error: 'Use at most 254 characters.' },
])('validateEmail for $id gives $error', ({ email, error }) => {
  expect(validateEmail(email)).toBe(error)
})

test.each([
  { id: '7 characters', password: 'a'.repeat(7), error: 'At least 8 characters.' },
  { id: '8 characters', password: 'a'.repeat(8), error: undefined },
  { id: '4 emoji, 8 UTF-16 units', password: '😀'.repeat(4), error: 'At least 8 characters.' },
])('validatePassword for $id gives $error', ({ password, error }) => {
  expect(validatePassword(password)).toBe(error)
})

// "क" is 3 bytes in UTF-8: 24 of them are 72 bytes, 25 are 75.
test.each([
  { id: '72 bytes', password: 'क'.repeat(24), error: undefined },
  { id: '75 bytes', password: 'क'.repeat(25), error: 'This password is too long.' },
])('validatePassword for $id gives $error', ({ password, error }) => {
  expect(validatePassword(password)).toBe(error)
})
