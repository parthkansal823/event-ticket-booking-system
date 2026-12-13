import type { ReactNode } from 'react'
import { SessionContext, type Session } from './sessionContext'
import { setToken } from './sessionStore'

// The token goes only into the in-memory store (NFR-SEC-07).
const session: Session = {
  login: (response) => setToken(response.access_token),
}

export function SessionProvider({ children }: { children: ReactNode }) {
  return <SessionContext value={session}>{children}</SessionContext>
}
