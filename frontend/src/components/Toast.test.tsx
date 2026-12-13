import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { Toast } from './Toast'

// Fake timers only where a test needs the clock. user-event goes through Testing Library's
// asyncWrapper, which waits on a real setTimeout(0) and advances only Jest's fake timers, so a
// click under Vitest's fake timers never finishes.
afterEach(() => {
  vi.useRealTimers()
})

test('the toast closes by itself after 5 seconds', () => {
  vi.useFakeTimers()
  const onClose = vi.fn()
  render(<Toast id={1} message="Asha is now an admin." onClose={onClose} />)

  act(() => vi.advanceTimersByTime(4999))
  expect(onClose).not.toHaveBeenCalled()

  act(() => vi.advanceTimersByTime(1))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('the same text shown again as a new toast starts the 5 seconds again', () => {
  vi.useFakeTimers()
  const onClose = vi.fn()
  // Two people called Asha made admins one after the other: same text, new toast.
  const { rerender } = render(<Toast id={1} message="Asha is now an admin." onClose={onClose} />)
  act(() => vi.advanceTimersByTime(4000))

  rerender(<Toast id={2} message="Asha is now an admin." onClose={onClose} />)
  act(() => vi.advanceTimersByTime(4000))
  expect(onClose).not.toHaveBeenCalled()

  act(() => vi.advanceTimersByTime(1000))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('the Close button closes the toast at once', async () => {
  const onClose = vi.fn()
  render(<Toast id={1} message="Asha is now an admin." onClose={onClose} />)

  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  expect(onClose).toHaveBeenCalledTimes(1)
})
