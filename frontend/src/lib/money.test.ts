import { expect, test } from 'vitest'
import { formatMoney, multiplyMoney } from './money'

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
