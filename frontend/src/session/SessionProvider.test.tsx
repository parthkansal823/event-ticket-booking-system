import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { LogInButton, renderWithProviders } from '../test/renderWithProviders'
import { getToken, setToken } from './sessionStore'

afterEach(() => {
  setToken(null)
  localStorage.clear()
  sessionStorage.clear()
})

test('after login the token is only in memory: localStorage, sessionStorage and cookies stay empty', async () => {
  renderWithProviders(<LogInButton />)

  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  // First that login really happened, so the empty storage below means something.
  expect(getToken()).toBe('abc.def.ghi')
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
  expect(document.cookie).toBe('')
})
