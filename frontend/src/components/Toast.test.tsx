import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { Toast } from './Toast'

// Fake timers only where a test needs the clock. With user-event they need shouldAdvanceTime:
// Testing Library's asyncWrapper waits on a setTimeout(0) and advances only Jest's fake timers,
// so under plain Vitest fake timers a click never finishes (F-191, F-192).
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

test.each([
  {
    how: 'hovered',
    enter: (user: ReturnType<typeof userEvent.setup>) => user.hover(screen.getByText('Asha is now an admin.')),
    leave: (user: ReturnType<typeof userEvent.setup>) => user.unhover(screen.getByText('Asha is now an admin.')),
  },
  {
    how: 'focused',
    enter: (user: ReturnType<typeof userEvent.setup>) => user.tab(),
    leave: (user: ReturnType<typeof userEvent.setup>) => user.tab(),
  },
])('the toast stays while $how, and closes 5 seconds after that ends', async ({ enter, leave }) => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const onClose = vi.fn()
  render(<Toast id={1} message="Asha is now an admin." onClose={onClose} />)

  await enter(user)
  act(() => vi.advanceTimersByTime(10_000))
  expect(onClose).not.toHaveBeenCalled()

  await leave(user)
  // The real time a test takes also moves this clock, so the check stays clear of the edge.
  act(() => vi.advanceTimersByTime(4000))
  expect(onClose).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(1500))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('a toast closed while hovered does not stop the next one from closing by itself', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const onClose = vi.fn()
  const { rerender } = render(<Toast id={1} message="Asha is now an admin." onClose={onClose} />)

  // The pointer is on the toast when Close removes it, so no mouseleave ever comes.
  await user.hover(screen.getByText('Asha is now an admin.'))
  await user.click(screen.getByRole('button', { name: 'Close' }))
  rerender(<Toast id={1} message={null} onClose={onClose} />)
  rerender(<Toast id={2} message="Ravi is now an admin." onClose={onClose} />)

  act(() => vi.advanceTimersByTime(5500))
  expect(onClose).toHaveBeenCalledTimes(2)
})
