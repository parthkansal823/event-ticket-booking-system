import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { errorLines } from '../../api/errorMessages'
import { Alert } from '../../components/Alert'
import { Card } from '../../components/Card'
import { TextField } from '../../components/TextField'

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
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="text-2xl font-semibold md:text-3xl">Log in</h1>
        <div className="mt-4 space-y-4">
          {/* Info and success, not errors, so role="status" (frontend-design.md 4.2 and 7). */}
          {state?.reason === 'INVALID_TOKEN' && (
            <Alert kind="info">{errorLines({ code: state.reason, message: '' })[0]}</Alert>
          )}
          {state?.registered === true && <Alert kind="success">Your account is ready. Please log in.</Alert>}
          <TextField
            id="login-email"
            label="Email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
      </Card>
    </div>
  )
}
