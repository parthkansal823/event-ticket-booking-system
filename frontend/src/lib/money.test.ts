import { expect, test } from 'vitest'
import {
  formatEventPrice,
  formatMoney,
  isMinPriceAfterMax,
  isValidPrice,
  multiplyMoney,
} from './money'

test.each([
  { id: 'price with ₹ and two decimals', amount: '4500.00', shown: '₹4,500.00' },
  { id: 'thousands grouped the Indian way', amount: '4500000.00', shown: '₹45,00,000.00' },
  { id: 'largest price', amount: '99999999.99', shown: '₹9,99,99,999.99' },
  { id: 'small price without a comma', amount: '99.99', shown: '₹99.99' },
])('formatMoney shows the $id: $amount -> $shown', ({ amount, shown }) => {
  expect(formatMoney(amount)).toBe(shown)
})

test.each([
  { id: 'no decimals', amount: '500', shown: '₹500.00' },
  { id: 'one decimal', amount: '10.5', shown: '₹10.50' },
  { id: 'no decimals, grouped', amount: '4500', shown: '₹4,500.00' },
])('formatMoney shows a typed price with $id: $amount -> $shown', ({ amount, shown }) => {
  expect(formatMoney(amount)).toBe(shown)
})

test.each([
  { id: 'price by tickets', price: '99.99', tickets: 3, total: '299.97' },
  {
    id: 'largest price by 100000 tickets',
    price: '99999999.99',
    tickets: 100000,
    total: '9999999999000.00',
  },
])('multiplyMoney gives the $id exactly: $price x $tickets -> $total', ({ price, tickets, total }) => {
  expect(multiplyMoney(price, tickets)).toBe(total)
})

test.each([
  { id: 'free event', price: '0.00', shown: 'Free' },
  { id: 'paid event', price: '4500.00', shown: '₹4,500.00' },
])('formatEventPrice shows a $id: $price -> $shown', ({ price, shown }) => {
  expect(formatEventPrice(price)).toBe(shown)
})

test.each([
  { id: 'min after max', min: '500.00', max: '499.99', after: true },
  { id: 'equal min and max', min: '500.00', max: '500.00', after: false },
  { id: 'typed min with no decimals', min: '500', max: '499.99', after: true },
  { id: 'typed min with one decimal', min: '10.5', max: '10.49', after: true },
])('isMinPriceAfterMax says $after for $id: $min vs $max', ({ min, max, after }) => {
  expect(isMinPriceAfterMax(min, max)).toBe(after)
})

test.each([
  { id: 'no decimals', price: '10', valid: true },
  { id: 'one decimal', price: '10.5', valid: true },
  { id: 'two decimals', price: '10.01', valid: true },
  { id: 'three decimals', price: '10.001', valid: false },
  { id: 'a minus sign', price: '-5', valid: false },
  { id: 'an exponent', price: '1e3', valid: false },
  { id: 'a dot and no decimals', price: '10.', valid: false },
  { id: 'nothing typed', price: '', valid: false },
])('isValidPrice says $valid for a price with $id: $price', ({ price, valid }) => {
  expect(isValidPrice(price)).toBe(valid)
})
