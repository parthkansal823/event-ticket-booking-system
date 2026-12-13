import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useSession } from '../session/useSession'
import { isPlainPath } from './isPlainPath'
import { roleHome } from './roleHome'

// Where ProtectedRoute sent the visitor from, path and query (frontend-design.md 2).
interface LoginState {
  from?: unknown
}

// Pages for people who are not logged in, such as /login. A logged-in person leaves, to the
// return address if it is a plain path, or else home. This is the only navigation after
// login, so it cannot race another one (F-101). replace: Back must not lead here again (F-97).
export function GuestRoute({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const from = (useLocation().state as LoginState | null)?.from
  if (user) return <Navigate to={isPlainPath(from) ? from : roleHome(user.role)} replace />
  return children
}
