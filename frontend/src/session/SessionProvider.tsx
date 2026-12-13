import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { getMe, refresh } from '../api/auth'
import type { User } from '../api/types'
import { SessionContext, type EndReason, type Session } from './sessionContext'
import { getToken, getUser, setOnExpired, setOnForbidden, setToken, setUser } from './sessionStore'

interface Props {
  children: ReactNode
  // Ask the refresh cookie for a session at start, as after a reload (design 5). The app always
  // does; tests turn it off unless they are about it, so each test sets its own session.
  restore?: boolean
}

export function SessionProvider({ children, restore = true }: Props) {
  // The store holds the user; this state copies it so pages re-render when it changes.
  const [user, setUserState] = useState<User | null>(getUser)
  const [endReason, setEndReason] = useState<EndReason | null>(null)
  // Until the start-up refresh is done, the app shows a spinner instead of the routes, so a
  // logged-in person is not sent to /login first (App).
  const [restoring, setRestoring] = useState(() => restore && getUser() === null)

  // Refresh returns only a token, so /auth/me gives the user and role (design 5). If either fails,
  // nobody is logged in, and the routes do as for any visitor.
  useEffect(() => {
    if (!restoring) return
    let current = true
    // Only the current run writes the store: StrictMode runs this effect twice in development,
    // and a late answer from the first run must not undo the second.
    refresh()
      .then(({ access_token }) => {
        if (current) setToken(access_token)
        return getMe()
      })
      .then((me) => {
        if (!current) return
        setUser(me)
        setUserState(me)
      })
      .catch(() => {
        if (!current) return
        setToken(null)
        setUser(null)
      })
      .finally(() => {
        if (current) setRestoring(false)
      })
    return () => {
      current = false
    }
  }, [restoring])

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
      restoring,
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
    [user, endReason, restoring],
  )

  return <SessionContext value={session}>{children}</SessionContext>
}
