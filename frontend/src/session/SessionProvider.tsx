import type { ReactNode } from 'react'
import { SessionContext, type Session } from './sessionContext'

// Not built yet: login does nothing until its test asks for it.
const session: Session = { login: () => {} }

export function SessionProvider({ children }: { children: ReactNode }) {
  return <SessionContext value={session}>{children}</SessionContext>
}
