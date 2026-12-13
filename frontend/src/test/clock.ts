import { vi } from 'vitest'

// "Now" in the dashboard and admin tests: before every fixture event, so none has started, and
// the same on any day the tests run (F-240).
export const TEST_NOW = '2026-12-01T10:00:00Z'

// Fixes Date alone. Timers stay real, so user-event and waitFor run as usual (F-191, F-240).
// Undo with vi.useRealTimers().
export function fixDate(iso: string = TEST_NOW) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(iso)
}
