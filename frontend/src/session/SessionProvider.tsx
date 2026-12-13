import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe } from '../api/auth'
import type { User } from '../api/types'
import { SessionContext, type EndReason, type Session } from './sessionContext'
import { getToken, getUser, setOnExpired, setOnForbidden, setToken, setUser } from './sessionStore'

export function SessionProvider({ children }: { children: ReactNode }) {
  // The store holds the user; this state copies it so pages re-render when it changes.
  const [user, setUserState] = useState<User | null>(getUser)
  const [endReason, setEndReason] = useState<EndReason | null>(null)

  // A 401 INVALID_TOKEN has already emptied the store; show that and keep why. No navigation
  // here: ProtectedRoute sends the visitor to /login with the reason, so there is one (F-110).
  useEffect(() => {
    setOnExpired(() => {
      setUserState(getUser())
      setEndReason('INVALID_TOKEN')
    })
    // A 403 for the current session: the server's role wins, so the routes and controls follow it
    // (F-117).
    setOnForbidden(() => {
      const sentWith = getToken()
      getMe()
        .then((me) => {
          // Only for the session that asked: a 401 or a new login may have come meanwhile (F-121).
          if (getToken() !== sentWith) return
          setUser(me)
          setUserState(me)
        })
        // If the reload fails, the role stays as it was; the page already shows its own error, and
        // a 401 here has ended the session through the client (F-119).
        .catch(() => undefined)
    })
    return () => {
      setOnExpired(null)
      setOnForbidden(null)
    }
  }, [])

  const session = useMemo<Session>(
    () => ({
      user,
      endReason,
      // Only the session changes here. Where to go next is GuestRoute's job on /login (F-101).
      login: (response) => {
        // The token and user go only into the in-memory store (NFR-SEC-07).
        setToken(response.access_token)
        setUser(response.user)
        setUserState(response.user)
      },
      // No server call in Step 5 (frontend-design.md 3). With nobody logged in, ProtectedRoute
      // opens /login, so the redirect stays in one place (F-101, F-110).
      logout: () => {
        setToken(null)
        setUser(null)
        setUserState(null)
        // The visitor chose to leave: no "session ended" from an earlier 401 (F-110).
        setEndReason(null)
      },
    }),
    [user, endReason],
  )

  return <SessionContext value={session}>{children}</SessionContext>
}
