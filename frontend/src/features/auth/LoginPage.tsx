import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { errorLines } from '../../api/errorMessages'

// location.state can hold anything, so each value is checked before use.
interface LoginState {
  // Set by ProtectedRoute when a 401 ended the session there (frontend-design.md 5, F-110).
  reason?: unknown
  // Set by the Register page after a new account (decision 60).
  email?: unknown
  registered?: unknown
}

// The heading, the notes and the email field for now: the rest of the form comes in the Login
// page section (test plan 8).
export function LoginPage() {
  const state = useLocation().state as LoginState | null
  const [email, setEmail] = useState(typeof state?.email === 'string' ? state.email : '')
  return (
    <>
      <h1>Log in</h1>
      {/* Info and success, not errors, so role="status" (frontend-design.md 4.2 and 7). */}
      {state?.reason === 'INVALID_TOKEN' && <p role="status">{errorLines({ code: state.reason, message: '' })[0]}</p>}
      {state?.registered === true && <p role="status">Your account is ready. Please log in.</p>}
      <label htmlFor="login-email">Email</label>
      <input
        id="login-email"
        type="email"
        autoComplete="username"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
    </>
  )
}
