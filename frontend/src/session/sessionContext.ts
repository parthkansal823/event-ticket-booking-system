import { createContext } from 'react'
import type { LoginResponse, User } from '../api/types'

// Why the last session ended, if a 401 ended it (frontend-design.md 5).
export type EndReason = 'INVALID_TOKEN'

export interface Session {
  user: User | null
  endReason: EndReason | null
  // The start-up refresh is still running: nobody is known to be logged in or out yet (design 5).
  restoring: boolean
  login: (response: LoginResponse) => void
  logout: () => void
}

// null outside a SessionProvider, so useSession can say what is missing.
export const SessionContext = createContext<Session | null>(null)
