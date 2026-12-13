import { Navigate } from 'react-router-dom'

// Only visitors so far: the logged-in path comes with its own test (return after login).
export function ProtectedRoute() {
  return <Navigate to="/login" replace />
}
