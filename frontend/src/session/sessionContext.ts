import { createContext } from 'react'
import type { LoginResponse, User } from '../api/types'

export interface Session {
  user: User | null
  login: (response: LoginResponse) => void
}

// null outside a SessionProvider, so useSession can say what is missing.
export const SessionContext = createContext<Session | null>(null)
