import { useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { User } from '../api/types'
import { SessionContext, type Session } from './sessionContext'
import { setToken } from './sessionStore'

// Where ProtectedRoute sent the visitor from, path and query (frontend-design.md 2).
interface LoginState {
  from?: unknown
}

// A path on this site only: "/" first, and then neither "/" nor "\", which browsers read
// as the start of another site ("//evil.com", "/\evil.com") (F-97).
function isPlainPath(from: unknown): from is string {
  return typeof from === 'string' && from[0] === '/' && from[1] !== '/' && from[1] !== '\\'
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const navigate = useNavigate()
  const from = (useLocation().state as LoginState | null)?.from

  const session = useMemo<Session>(
    () => ({
      user,
      login: (response) => {
        // The token goes only into the in-memory store (NFR-SEC-07).
        setToken(response.access_token)
        setUser(response.user)
        // Any other return address is ignored, and the person goes home. replace: Back must not
        // lead to /login again (F-97).
        if (from !== undefined) navigate(isPlainPath(from) ? from : '/', { replace: true })
      },
    }),
    [user, from, navigate],
  )

  return <SessionContext value={session}>{children}</SessionContext>
}
