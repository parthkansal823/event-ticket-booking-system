import { useMemo, useState, type ReactNode } from 'react'
import type { User } from '../api/types'
import { SessionContext, type Session } from './sessionContext'
import { getUser, setToken, setUser } from './sessionStore'

export function SessionProvider({ children }: { children: ReactNode }) {
  // The store holds the user; this state copies it so pages re-render when it changes.
  const [user, setUserState] = useState<User | null>(getUser)

  const session = useMemo<Session>(
    () => ({
      user,
      // Only the session changes here. Where to go next is GuestRoute's job on /login (F-101).
      login: (response) => {
        // The token and user go only into the in-memory store (NFR-SEC-07).
        setToken(response.access_token)
        setUser(response.user)
        setUserState(response.user)
      },
    }),
    [user],
  )

  return <SessionContext value={session}>{children}</SessionContext>
}
