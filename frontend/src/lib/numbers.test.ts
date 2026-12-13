import { expect, test } from 'vitest'
import { formatCount } from './numbers'

test.each([
  { id: 'a small count', count: 254, shown: '254' },
  { id: 'a thousand', count: 1000, shown: '1,000' },
  { id: 'the most seats', count: 100000, shown: '1,00,000' },
])('formatCount shows $id the Indian way: $count -> $shown', ({ count, shown }) => {
  expect(formatCount(count)).toBe(shown)
})
