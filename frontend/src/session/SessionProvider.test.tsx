import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test } from 'vitest'
import { ASHA_LOGIN } from '../test/fixtures'
import { SessionProvider } from './SessionProvider'
import { getToken, setToken } from './sessionStore'
import { useSession } from './useSession'

// Stands in for the login page (section 8), which will pass the API's answer to login.
function LogInButton() {
  const { login } = useSession()
  return <button onClick={() => login(ASHA_LOGIN)}>Log in</button>
}

function renderSession() {
  render(
    <MemoryRouter>
      <SessionProvider>
        <LogInButton />
      </SessionProvider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  setToken(null)
  localStorage.clear()
  sessionStorage.clear()
})

test('after login the token is only in memory: localStorage, sessionStorage and cookies stay empty', async () => {
  renderSession()

  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

  // First that login really happened, so the empty storage below means something.
  expect(getToken()).toBe('abc.def.ghi')
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage).toHaveLength(0)
  expect(document.cookie).toBe('')
})
