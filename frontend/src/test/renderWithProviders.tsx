import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { LoginResponse } from '../api/types'
import { SessionProvider } from '../session/SessionProvider'
import { useSession } from '../session/useSession'
import { ASHA_LOGIN } from './fixtures'

// What main.tsx gives the app, with a MemoryRouter at the given address (F-95).
// Only tests load this file, never the dev server, so fast refresh does not apply.
// oxlint-disable-next-line react/only-export-components
export function renderWithProviders(ui: ReactNode, { path = '/' }: { path?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SessionProvider>{ui}</SessionProvider>
    </MemoryRouter>,
  )
}

// Stands in for the login form until the Login page section: logs in with the API's answer.
export function LogInButton({ response = ASHA_LOGIN }: { response?: LoginResponse }) {
  const { login } = useSession()
  return <button onClick={() => login(response)}>Log in</button>
}

// Shows where the app is, path and query, so a test can check it.
export function CurrentAddress() {
  const { pathname, search } = useLocation()
  return <output aria-label="Current address">{pathname + search}</output>
}
