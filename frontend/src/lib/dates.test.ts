import { expect, test } from 'vitest'
import { formatDateTime } from './dates'

test('formatDateTime shows an API time in local time', () => {
  // Commas and spaces differ between ICU versions, so only the parts and their order are checked.
  expect(formatDateTime('2027-01-15T13:30:00Z', 'en-IN')).toMatch(/Fri.*15 Jan.*2027.*7:00\spm/)
})
