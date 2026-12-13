import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, parsePath, useLocation, useNavigate } from 'react-router-dom'
import App from '../App'
import type { LoginResponse, User } from '../api/types'
import { SessionProvider } from '../session/SessionProvider'
import { setToken, setUser } from '../session/sessionStore'
import { useSession } from '../session/useSession'
import { ASHA_LOGIN } from './fixtures'

interface Options {
  // The address the app opens at.
  path?: string
  // The router's location.state, as another page would have set it (such as { from }).
  state?: unknown
  // Addresses visited before path, so Back has somewhere to go.
  before?: string[]
  // Start logged in as this person, as if login had already happened.
  user?: User
  // Run the start-up refresh, as the app does after a reload. Off unless a test is about it.
  restore?: boolean
}

// What main.tsx gives the app, with a MemoryRouter at the given address (F-95).
// Only tests load this file, never the dev server, so fast refresh does not apply.
// oxlint-disable-next-line react/only-export-components
export function renderWithProviders(
  ui: ReactNode,
  { path = '/', state, before = [], user, restore = false }: Options = {},
) {
  if (user) {
    setToken('test.token')
    setUser(user)
  }
  return render(
    <MemoryRouter initialEntries={[...before, { ...parsePath(path), state }]}>
      <SessionProvider restore={restore}>{ui}</SessionProvider>
    </MemoryRouter>,
  )
}

// The whole app at an address, with test helpers such as <CurrentAddress /> beside it.
// oxlint-disable-next-line react/only-export-components
export function renderAppAt(path: string, { extras, ...options }: Omit<Options, 'path'> & { extras?: ReactNode } = {}) {
  return renderWithProviders(
    <>
      <App />
      {extras}
    </>,
    { ...options, path },
  )
}

// Logs in with the API's answer straight away, for route and session tests that are not about the
// login form. Its own name, so it never clashes with the form's "Log in" button.
export function LogInButton({ response = ASHA_LOGIN }: { response?: LoginResponse }) {
  const { login } = useSession()
  return <button onClick={() => login(response)}>Test login</button>
}

// Shows where the app is, path and query, so a test can check it.
export function CurrentAddress() {
  const { pathname, search } = useLocation()
  return <output aria-label="Current address">{pathname + search}</output>
}

// The browser's Back button.
export function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Back</button>
}
