import { expect, test } from 'vitest'
import { formatMoney } from './money'

test.each([
  ['99.99', '₹99.99'],
  ['4500.00', '₹4,500.00'],
  ['123456.78', '₹1,23,456.78'],
  ['4500000.00', '₹45,00,000.00'],
  ['9999999999.99', '₹99,99,99,999.99'],
])('formatMoney shows %s as %s, with Indian grouping', (amount, shown) => {
  expect(formatMoney(amount)).toBe(shown)
})
