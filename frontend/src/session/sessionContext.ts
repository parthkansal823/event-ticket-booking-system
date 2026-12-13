import { createContext } from 'react'
import type { LoginResponse } from '../api/types'

export interface Session {
  login: (response: LoginResponse) => void
}

// null outside a SessionProvider, so useSession can say what is missing.
export const SessionContext = createContext<Session | null>(null)
