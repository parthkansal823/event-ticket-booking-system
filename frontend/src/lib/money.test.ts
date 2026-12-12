import { expect, test } from 'vitest'
import { compareMoney, formatMoney, multiplyMoney } from './money'

test.each([
  ['99.99', '₹99.99'],
  ['4500.00', '₹4,500.00'],
  ['123456.78', '₹1,23,456.78'],
  ['4500000.00', '₹45,00,000.00'],
  ['999999999.99', '₹99,99,99,999.99'],
])('formatMoney shows %s as %s, with Indian grouping', (amount, shown) => {
  expect(formatMoney(amount)).toBe(shown)
})

test.each([
  ['99.99', 3, '299.97'],
  ['99999999.99', 100000, '9999999999000.00'],
])('multiplyMoney gives %s × %i = %s exactly', (price, tickets, total) => {
  expect(multiplyMoney(price, tickets)).toBe(total)
})

test.each([
  ['9.00', '10.00', -1],
  ['10.00', '10.00', 0],
  ['100', '99.99', 1],
  ['10.5', '10.49', 1],
  ['10.5', '10.50', 0],
])('compareMoney compares %s with %s as cents: %i', (a, b, order) => {
  expect(compareMoney(a, b)).toBe(order)
})
