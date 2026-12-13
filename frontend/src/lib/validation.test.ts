import { expect, test } from 'vitest'
import {
  validateEmail,
  validateEventCode,
  validateEventName,
  validateEventPrice,
  validateEventSeats,
  validateName,
  validatePassword,
  validateSeatsToAdd,
  validateTickets,
  validateVenue,
} from './validation'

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
  { id: '255 characters', email: `${'a'.repeat(243)}@example.com`, error: 'This email is too long.' },
  // 'é' is 2 bytes: 10 of them make 254 characters into 264 bytes.
  {
    id: '254 characters, 264 bytes',
    email: `${'é'.repeat(10)}${'a'.repeat(232)}@example.com`,
    error: 'This email is too long.',
  },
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

test.each([
  { id: 'code of only spaces', check: validateEventCode, value: '   ', error: 'Enter a code.' },
  { id: 'code of 50 characters', check: validateEventCode, value: 'A'.repeat(50), error: undefined },
  { id: 'code of 51 characters', check: validateEventCode, value: 'A'.repeat(51), error: 'Use at most 50 characters.' },
  { id: 'event name of only spaces', check: validateEventName, value: '   ', error: 'Enter the event name.' },
  { id: 'event name of 200 characters', check: validateEventName, value: `  ${'a'.repeat(200)}  `, error: undefined },
  {
    id: 'event name of 201 characters',
    check: validateEventName,
    value: 'a'.repeat(201),
    error: 'Use at most 200 characters.',
  },
  { id: 'venue of only spaces', check: validateVenue, value: '   ', error: 'Enter the venue.' },
  { id: 'venue of 200 characters', check: validateVenue, value: 'a'.repeat(200), error: undefined },
  { id: 'venue of 201 characters', check: validateVenue, value: 'a'.repeat(201), error: 'Use at most 200 characters.' },
])('event text: $id gives $error', ({ check, value, error }) => {
  expect(check(value)).toBe(error)
})

const PRICE_MESSAGE = 'Enter a price from ₹0 to ₹9,99,99,999.99, with at most two decimals.'

test.each([
  { id: 'zero', price: '0', error: undefined },
  { id: 'the largest price', price: '99999999.99', error: undefined },
  { id: 'one paisa over the largest', price: '100000000.00', error: PRICE_MESSAGE },
  { id: 'three decimals', price: '10.001', error: PRICE_MESSAGE },
])('validateEventPrice for $id gives $error', ({ price, error }) => {
  expect(validateEventPrice(price)).toBe(error)
})

const SEATS_MESSAGE = 'Enter a whole number from 0 to 1,00,000.'

test.each([
  { id: 'zero', seats: '0', error: undefined },
  { id: 'the most seats', seats: '100000', error: undefined },
  { id: 'one over the most', seats: '100001', error: SEATS_MESSAGE },
  { id: 'a negative number', seats: '-1', error: SEATS_MESSAGE },
  { id: 'a fraction', seats: '2.5', error: SEATS_MESSAGE },
  { id: 'nothing typed', seats: '', error: SEATS_MESSAGE },
])('validateEventSeats for $id gives $error', ({ seats, error }) => {
  expect(validateEventSeats(seats)).toBe(error)
})

const TICKETS_MESSAGE = 'Enter a whole number of tickets, at least 1.'

test.each([
  { id: 'one ticket', tickets: '1', seatsLeft: 5, error: undefined },
  { id: 'every seat left', tickets: '5', seatsLeft: 5, error: undefined },
  { id: 'one more than the seats left', tickets: '6', seatsLeft: 5, error: 'Only 5 seats are left.' },
  { id: 'two when one seat is left', tickets: '2', seatsLeft: 1, error: 'Only 1 seat is left.' },
  { id: 'over 100000', tickets: '100001', seatsLeft: 100000, error: 'Only 1,00,000 seats are left.' },
  {
    id: 'over 100000 with more seats left',
    tickets: '100001',
    seatsLeft: 150000,
    error: 'Book at most 1,00,000 tickets.',
  },
  { id: 'zero', tickets: '0', seatsLeft: 5, error: TICKETS_MESSAGE },
  { id: 'a fraction', tickets: '2.5', seatsLeft: 5, error: TICKETS_MESSAGE },
  { id: 'nothing typed', tickets: '', seatsLeft: 5, error: TICKETS_MESSAGE },
])('validateTickets for $id gives $error', ({ tickets, seatsLeft, error }) => {
  expect(validateTickets(tickets, seatsLeft)).toBe(error)
})

const TOTAL_MESSAGE = 'An event can have at most 1,00,000 seats, including booked ones.'
const ADD_MESSAGE = 'Enter a whole number of seats, at least 1.'

test.each([
  { id: 'one seat', seats: '1', seatsNow: 120, error: undefined },
  { id: 'a total of exactly 100000', seats: '99880', seatsNow: 120, error: undefined },
  { id: 'a total of 100001', seats: '99881', seatsNow: 120, error: TOTAL_MESSAGE },
  { id: 'over 100000 on an empty event', seats: '100001', seatsNow: 0, error: TOTAL_MESSAGE },
  { id: 'zero', seats: '0', seatsNow: 120, error: ADD_MESSAGE },
  { id: 'a fraction', seats: '2.5', seatsNow: 120, error: ADD_MESSAGE },
  { id: 'nothing typed', seats: '', seatsNow: 120, error: ADD_MESSAGE },
])('validateSeatsToAdd for $id gives $error', ({ seats, seatsNow, error }) => {
  expect(validateSeatsToAdd(seats, seatsNow)).toBe(error)
})
