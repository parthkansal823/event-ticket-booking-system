import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import type { Role } from '../api/types'
import { useSession } from '../session/useSession'
import { roleHome } from './roleHome'

interface Props {
  // The roles let in, named like the backend's require_member, so a role not listed,
  // or a new one, gets no access by default (F-103).
  roles: readonly Role[]
  children: ReactNode
}

// A visitor goes to /login, which keeps the address (path and query) to come back to and, if a
// 401 ended the session here, why (F-110). A person whose role is not let in goes to their own
// home page.
export function ProtectedRoute({ roles, children }: Props) {
  const { user, endReason } = useSession()
  const { pathname, search } = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search, reason: endReason }} />
  if (!roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />
  return children
}
