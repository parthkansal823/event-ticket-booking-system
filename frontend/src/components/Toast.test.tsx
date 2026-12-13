import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Toast } from './Toast'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

test('the toast closes by itself after 5 seconds', () => {
  const onClose = vi.fn()
  render(<Toast message="Asha is now an admin." onClose={onClose} />)

  act(() => vi.advanceTimersByTime(4999))
  expect(onClose).not.toHaveBeenCalled()

  act(() => vi.advanceTimersByTime(1))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('the Close button closes the toast at once', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const onClose = vi.fn()
  render(<Toast message="Asha is now an admin." onClose={onClose} />)

  await user.click(screen.getByRole('button', { name: 'Close' }))

  expect(onClose).toHaveBeenCalledTimes(1)
})
