import { useLocation } from 'react-router-dom'
import { errorLines } from '../../api/errorMessages'

// Set by ProtectedRoute when a 401 ended the session there (frontend-design.md 5, F-110).
interface LoginState {
  reason?: unknown
}

// Only the heading and the session-ended note for now: the form comes in the Login page section
// (test plan 8).
export function LoginPage() {
  const reason = (useLocation().state as LoginState | null)?.reason
  return (
    <>
      <h1>Log in</h1>
      {/* Info, not an error, so role="status" (frontend-design.md 4.2 and 7). */}
      {reason === 'INVALID_TOKEN' && <p role="status">{errorLines({ code: reason, message: '' })[0]}</p>}
    </>
  )
}
