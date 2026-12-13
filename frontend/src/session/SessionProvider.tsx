import { useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { User } from '../api/types'
import { SessionContext, type Session } from './sessionContext'
import { setToken } from './sessionStore'

// Where ProtectedRoute sent the visitor from, path and query (frontend-design.md 2).
interface LoginState {
  from?: string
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
        if (from) navigate(from)
      },
    }),
    [user, from, navigate],
  )

  return <SessionContext value={session}>{children}</SessionContext>
}
